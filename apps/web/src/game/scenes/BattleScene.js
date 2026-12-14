import Phaser from 'phaser';
import { PROTOTYPE } from '@pwd/shared/constants';
import { playBattle, afterBattle, stageInfo } from '@pwd/game-rules';
import { createBackdrop, preloadBackdrops, BASE_W } from '../backgrounds/backdrop.js';
import { ensureTexture, heroCanvas, heroKey, monsterCanvas, monsterKey } from '../sprites/pixelArt.js';
import { sheetFor, sheetKey, animKey, preloadHeroSheets, createHeroAnims } from '../sprites/sheets.js';

const FONT = 'Silkscreen, monospace';
const RANGED = new Set(['archer', 'mage', 'healer']);
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

/**
 * Battle view (GDD 5.2): replays the server's run Stage by Stage. The browser runs the same
 * deterministic battles (same seed, same team snapshot), so what you see is the real result.
 * Registry: 'run' (run view from the API), 'serverNow', 'quality'. Emits 'hud' on game.events.
 */
export default class BattleScene extends Phaser.Scene {
  constructor() { super('battle'); }

  preload() { preloadHeroSheets(this); preloadBackdrops(this); }

  create() {
    this.quality = this.game.registry.get('quality') ?? 'high';
    createHeroAnims(this);
    this.serverNow = this.game.registry.get('serverNow') ?? (() => Date.now());
    this.backdrop = null;
    this.backdropKey = '';
    this.heroSprites = [];
    this.monsterSprites = new Map();
    this.floaters = 0;
    this.hudTimer = 0;
    this.walk = 0;
    this.localLoot = new Map(); // battle index -> loot, for battles finished on screen before the server credited them

    this.banner = this.add.text(BASE_W / 2, 64, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1000).setAlpha(0);
    this.subBanner = this.add.text(BASE_W / 2, 86, '', { fontFamily: FONT, fontSize: '10px', color: '#fde68a', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(1000).setAlpha(0);

    this.sync(this.game.registry.get('run'));
    const onChange = (_p, key, value) => { if (key === 'run' && value) this.sync(value); };
    this.game.registry.events.on('changedata', onChange);
    const off = () => this.game.registry.events.off('changedata', onChange);
    this.events.once('shutdown', off);
    this.events.once('destroy', off);
  }

  // ---------- Server sync ----------

  sync(view) {
    const first = !this.view || this.view.id !== view.id;
    this.view = view;
    this.runLike = { team: view.team, seed: view.seed };
    this.clock = { tick: view.tick, at: this.serverNow(), speed: view.speed };
    for (const i of this.localLoot.keys()) if (i < view.creditedIndex) this.localLoot.delete(i);
    const c = view.current;
    // Re-load only when the server is on a different battle than the one on screen
    // (being one battle ahead of the last poll is normal).
    if (first || !this.cur || (this.cur.params.index !== c.index && this.cur.params.index !== c.index + 1)) {
      this.loadBattle({ index: c.index, stage: c.stage, attempt: c.attempt, startTick: c.startTick, levels: c.levels });
    }
  }

  estTick() {
    const raw = this.clock.tick + ((this.serverNow() - this.clock.at) / PROTOTYPE.TICK_MS) * this.clock.speed;
    return this.view.stopAt !== null ? Math.min(raw, this.view.stopAt) : raw;
  }

  speedFactor() { return this.clock?.speed ?? 1; }

  // ---------- Battles ----------

  loadBattle(params) {
    const { result, loot, units } = playBattle(this.runLike, params, true);
    this.cur = { params, result, loot, units, idx: 0, done: false };
    const info = stageInfo(params.stage);
    this.setBackdrop(info.areaIndex);
    this.buildHeroes(units);
    this.clearMonsters();
    const label = info.boss === 'area' ? 'AREA BOSS!' : info.boss === 'mid' ? 'BOSS STAGE!' : info.area.nameEn;
    this.showBanner(`STAGE ${params.stage}`, params.attempt ? `RETRY #${params.attempt}` : label, info.boss ? '#f87171' : '#fde68a');
  }

  setBackdrop(areaIndex) {
    const key = String(areaIndex);
    if (key === this.backdropKey) return;
    this.backdrop?.destroy();
    this.backdrop = createBackdrop(this, { mapIndex: areaIndex, quality: this.quality });
    this.backdrop.objects.forEach((o) => o.setDepth(-100));
    this.backdropKey = key;
  }

  /** 2×6 grid (GDD 4.2): order in the team = column-major position, presentation only. */
  buildHeroes(units) {
    this.heroSprites.forEach((h) => { h.sprite.destroy(); h.bar.destroy(); });
    const scale = units.length > 4 ? 1.6 : 2;
    this.heroSprites = units.map((u, i) => {
      const col = Math.floor(i / 2);
      const row = i % 2;
      const x = 205 - col * (units.length > 6 ? 27 : 36) - row * 8;
      const y = 228 + row * 26;
      const sheet = sheetFor(u.heroId);
      const sprite = sheet
        ? this.add.sprite(x, y + 2, sheetKey(u.heroId)).setOrigin(0.5, sheet.originY ?? 1).setScale(scale * sheet.scale).setDepth(y)
        : this.add.image(x, y, ensureTexture(this, heroKey(u.heroId), () => heroCanvas(u.heroId))).setOrigin(0.5, 1).setScale(scale).setDepth(y);
      if (sheet) sprite.play(animKey(u.heroId, 'idle'));
      return { key: `h${i}`, sprite, home: { x, y: sheet ? y + 2 : y }, hp: u.stats.hp, maxHp: u.stats.hp, cls: u.class, heroId: u.heroId, animated: Boolean(sheet), bodyHeight: sheet?.bodyHeight ? sheet.bodyHeight * scale * sheet.scale : null, side: 'hero', bar: this.add.graphics().setDepth(900), dead: false };
    });
  }

  clearMonsters() {
    this.monsterSprites.forEach((m) => { m.sprite.destroy(); m.bar.destroy(); });
    this.monsterSprites.clear();
  }

  spawnWave(w) {
    this.clearMonsters();
    const list = this.cur.result.waves[w];
    let n = 0;
    list.forEach((m, i) => {
      const boss = m.kind === 'boss';
      const x = boss ? 392 : 300 + (n % 3) * 50 + Math.floor(n / 3) * 24;
      const y = boss ? 250 : 224 + ((n * 13) % 34);
      if (!boss) n += 1;
      const sprite = this.add.image(x + 200, y, ensureTexture(this, monsterKey(m), () => monsterCanvas(m))).setOrigin(0.5, 1).setScale(boss ? 3 : 1.7).setDepth(y);
      this.tweens.add({ targets: sprite, x, duration: 350 / this.speedFactor(), ease: 'Quad.out' });
      this.monsterSprites.set(`w${w}m${i}`, { key: `w${w}m${i}`, sprite, home: { x, y }, hp: m.hp, maxHp: m.hp, side: 'monster', kind: m.kind, bar: this.add.graphics().setDepth(900), dead: false });
    });
  }

  unit(key) {
    return key[0] === 'h' ? this.heroSprites[Number(key.slice(1))] : this.monsterSprites.get(key);
  }

  gapAfter(result) {
    return result.victory ? PROTOTYPE.STAGE_TRANSITION_TICKS : PROTOTYPE.RETRY_DELAY_TICKS;
  }

  // ---------- Frame loop ----------

  update(time, dt) {
    if (!this.cur) return;
    const now = this.estTick();
    this.catchUp(now);
    const { params, result } = this.cur;
    const local = now - params.startTick;

    const evs = result.events;
    let pending = 0;
    for (let k = this.cur.idx; k < evs.length && evs[k].t <= local; k += 1) pending += 1;
    while (this.cur.idx < evs.length && evs[this.cur.idx].t <= local) {
      this.playEvent(evs[this.cur.idx], pending > 15);
      this.cur.idx += 1;
    }

    if (!this.cur.done && local >= result.ticks) {
      this.cur.done = true;
      if (result.victory) {
        this.localLoot.set(params.index, this.cur.loot);
        this.showBanner('VICTORY!', `+${this.cur.loot.gold} GOLD${this.cur.loot.items.length ? ` · ${this.cur.loot.items.length} ITEM` : ''}`, '#86efac');
      } else {
        this.showBanner(result.timedOut ? 'TIME UP' : 'DEFEAT', 'ไม่มีรางวัล · ลองใหม่อัตโนมัติ', '#f87171');
      }
    }

    // The run stops once the battle in progress (or the pause after it) reaches stopAt.
    const stopped = this.view.stopAt !== null && params.startTick + result.ticks + this.gapAfter(result) >= this.view.stopAt;
    const walking = this.cur.done && result.victory && !stopped;
    this.walk += walking ? dt : 0;
    this.backdrop?.update(dt, walking ? 60 * Math.min(this.speedFactor(), 2) : 0);
    this.heroSprites.forEach((h, i) => {
      if (h.dead) return;
      if (h.animated) { this.setLoop(h, walking ? 'walk' : 'idle'); return; }
      h.sprite.y = h.home.y - (walking ? Math.abs(Math.sin(this.walk / 90 + i)) * 2 : Math.sin(time / 300 + i) * 0.6);
    });
    this.monsterSprites.forEach((m) => { if (!m.dead && m.kind === 'boss') m.sprite.y = m.home.y + Math.sin(time / 400) * 1.2; });

    if (this.cur.done && !stopped && local >= result.ticks + this.gapAfter(result)) {
      this.loadBattle(afterBattle(params, result, this.cur.loot));
    }

    this.drawBars();
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 200; this.emitHud(local, stopped && now >= this.view.stopAt); }
  }

  /** After the tab was hidden we can be many battles behind: compute forward without drawing. */
  catchUp(now) {
    let guard = 0;
    let { params, result, loot } = this.cur;
    while (now - params.startTick > result.ticks + this.gapAfter(result) * 2 && guard < 300) {
      if (this.view.stopAt !== null && params.startTick + result.ticks + this.gapAfter(result) >= this.view.stopAt) break;
      if (result.victory) this.localLoot.set(params.index, loot);
      params = afterBattle(params, result, loot);
      ({ result, loot } = playBattle(this.runLike, params, false));
      guard += 1;
    }
    if (guard) this.loadBattle(params);
  }

  playEvent(e, fast) {
    if (e.type === 'wave') { this.spawnWave(e.wave); if (e.wave > 0 && !fast) this.showBanner(`WAVE ${e.wave + 1}`, '', '#ffffff'); return; }
    if (e.type === 'end') return;
    const src = this.unit(e.src);
    if (!src) return;
    const sf = this.speedFactor();
    if (!fast && e.type !== 'regen') {
      const dir = src.side === 'hero' ? 1 : -1;
      const ranged = src.side === 'hero' && RANGED.has(src.cls);
      if (src.animated) this.playOnce(src, 'attack');
      if (!ranged) {
        this.tweens.add({ targets: src.sprite, x: src.home.x + dir * 10, duration: 70 / sf, yoyo: true, ease: 'Quad.out', onComplete: () => { src.sprite.x = src.home.x; } });
      } else if (e.hits.length && !e.hits[0].heal) {
        const tgt = this.unit(e.hits[0].tgt);
        if (tgt) {
          const color = e.hits[0].type === 'magic' ? 0xc084fc : 0xe5e7eb;
          const bolt = this.add.rectangle(src.sprite.x + 8, src.sprite.y - 22, src.cls === 'archer' ? 6 : 3, src.cls === 'archer' ? 1 : 3, color).setDepth(950);
          this.tweens.add({ targets: bolt, x: tgt.sprite.x, y: tgt.sprite.y - 16, duration: 140 / sf, onComplete: () => bolt.destroy() });
        }
      }
      if (e.type === 'skill') {
        const c = src.side === 'hero' ? 0xfde047 : 0xef4444;
        this.floatText(src.sprite.x, this.topY(src) - 6, `${e.name}!`, hex(c), 8);
        if (e.hits.length > 2 && !e.hits[0].heal) this.cameras.main.shake(100, src.side === 'hero' ? 0.003 : 0.007);
      }
    }
    for (const h of e.hits) {
      const tgt = this.unit(h.tgt);
      if (!tgt) continue;
      tgt.hp = h.hp;
      if (!fast) {
        if (h.heal) this.floatText(tgt.sprite.x + 6, this.topY(tgt), `+${h.amount}`, '#4ade80', 8);
        else {
          // purple numbers = magic, white = physical (GDD 5.4)
          this.floatText(tgt.sprite.x - 4, this.topY(tgt), `${h.amount}`, h.type === 'magic' ? '#d8b4fe' : '#ffffff', 8);
          tgt.sprite.setTintFill(0xffffff);
          this.time.delayedCall(60 / sf, () => tgt.sprite.clearTint());
        }
      }
      if (tgt.hp <= 0) this.knockOut(tgt);
    }
  }

  /** Knocked Out: leaves the battle, no revive (GDD 5.7). */
  knockOut(u) {
    if (u.dead) return;
    u.dead = true;
    this.tweens.killTweensOf(u.sprite);
    if (u.side === 'monster') {
      this.tweens.add({ targets: u.sprite, alpha: 0, y: u.home.y + 4, duration: 240, onComplete: () => u.sprite.setVisible(false) });
      if (this.quality === 'high') this.burst(u.sprite.x, u.sprite.y - 10);
    } else {
      if (u.animated) { u.sprite.play(animKey(u.heroId, 'die')); this.tweens.add({ targets: u.sprite, alpha: 0.6, delay: 600, duration: 300 }); }
      else this.tweens.add({ targets: u.sprite, alpha: 0.3, angle: -90, duration: 300 });
    }
  }

  /** Looping animation (idle/walk) unless a one-shot (attack) is still playing. */
  setLoop(u, name) {
    const key = animKey(u.heroId, name);
    const cur = u.sprite.anims.currentAnim?.key;
    if (cur === key) return;
    if (cur === animKey(u.heroId, 'attack') && u.sprite.anims.isPlaying) return;
    u.sprite.play(key);
  }

  playOnce(u, name) {
    u.sprite.play(animKey(u.heroId, name));
    u.sprite.anims.timeScale = Math.min(this.speedFactor(), 3);
    u.sprite.once('animationcomplete', () => { if (!u.dead) { u.sprite.anims.timeScale = 1; u.sprite.play(animKey(u.heroId, 'idle')); } });
  }

  burst(x, y) {
    for (let i = 0; i < 8; i += 1) {
      const p = this.add.rectangle(x, y, 2, 2, 0xffffff).setDepth(960);
      const a = (i / 8) * Math.PI * 2;
      this.tweens.add({ targets: p, x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 10, alpha: 0, duration: 380, onComplete: () => p.destroy() });
    }
  }

  floatText(x, y, text, color, size) {
    if (this.floaters > 40) return;
    this.floaters += 1;
    const t = this.add.text(x + Phaser.Math.Between(-4, 4), y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: 2 }).setOrigin(0.5).setDepth(990);
    this.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 700 / Math.min(this.speedFactor(), 2), ease: 'Quad.out', onComplete: () => { t.destroy(); this.floaters -= 1; } });
  }

  showBanner(title, sub, color) {
    this.tweens.killTweensOf([this.banner, this.subBanner]);
    this.banner.setText(title).setColor(color ?? '#ffffff').setAlpha(1).setScale(1.4);
    this.subBanner.setText(sub ?? '').setAlpha(1);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 200, ease: 'Back.out' });
    this.tweens.add({ targets: [this.banner, this.subBanner], alpha: 0, delay: 1100 / Math.min(this.speedFactor(), 2), duration: 400 });
  }

  /** Top of the visible body (sheets with padding/effects report their body height). */
  topY(u) {
    return u.sprite.y - (u.bodyHeight ?? u.sprite.displayHeight);
  }

  drawBars() {
    for (const u of [...this.heroSprites, ...this.monsterSprites.values()]) {
      u.bar.clear();
      if (u.dead || !u.sprite.visible) continue;
      const w = u.kind === 'boss' ? 40 : 18;
      const x = u.sprite.x - w / 2;
      const y = this.topY(u) - 4;
      const pct = Math.max(0, Math.min(1, u.hp / u.maxHp));
      u.bar.fillStyle(0x000000, 0.8).fillRect(x - 1, y - 1, w + 2, 4);
      u.bar.fillStyle(u.side === 'hero' ? (pct > 0.5 ? 0x4ade80 : pct > 0.25 ? 0xfacc15 : 0xef4444) : 0xef4444).fillRect(x, y, Math.ceil(w * pct), 2);
    }
  }

  emitHud(local, finished) {
    const { params, result } = this.cur;
    const info = stageInfo(params.stage);
    // Pending rewards = server's uncollected + battles already won on screen but not yet credited.
    const pending = { ...this.view.pending, items: this.view.pending.items.length };
    for (const [i, l] of this.localLoot) {
      if (i < this.view.creditedIndex) continue;
      pending.gold += l.gold; pending.exp += l.exp; pending.items += l.items.length; pending.victories += 1;
    }
    let wave = 0;
    for (const e of result.events) { if (e.t > local) break; if (e.type === 'wave') wave = e.wave; }
    this.game.events.emit('hud', {
      stage: params.stage,
      attempt: params.attempt,
      areaName: info.area.name,
      stageInArea: info.stageInArea,
      boss: info.boss,
      wave: wave + 1,
      waves: info.waves,
      pending,
      heroes: this.heroSprites.map((h, i) => ({ heroId: this.view.team[i].heroId, hp: h.hp, maxHp: h.maxHp })),
      speed: this.speedFactor(),
      stopping: this.view.stopAt !== null,
      finished,
    });
  }
}
