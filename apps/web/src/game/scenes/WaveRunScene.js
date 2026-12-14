import Phaser from 'phaser';
import { TICK_MS, WAVE_TRANSITION_TICKS, SKILL_FIRST_CAST, BUFF_EVERY } from '@pwd/shared/constants';
import { stepWave, waveInputs, waveInfo, skillCdTicks, getHeroDef, CLASS_INFO } from '@pwd/game-rules';
import { createBackdrop, BASE_W } from '../backgrounds/backdrop.js';
import { ensureTexture, heroCanvas, heroKey, monsterCanvas, monsterKey } from '../sprites/pixelArt.js';

const FONT = 'Silkscreen, monospace';
const SKILL_COLOR = { cleave: 0xfbbf24, bulwark: 0x60a5fa, volley: 0x84cc16, fireball: 0xf97316, heal: 0x4ade80, backstab: 0xa855f7, stomp: 0xef4444 };
const SKILL_LABEL = { cleave: 'CLEAVE!', bulwark: 'BULWARK!', volley: 'VOLLEY!', fireball: 'FIREBALL!', heal: 'RADIANCE!', backstab: 'BACKSTAB!', stomp: 'STOMP!' };
const RANGED = new Set(['archer', 'mage', 'healer']);

/**
 * The battle: the home screen of the game (UI 2). It plays back the server-owned Run by
 * re-simulating each wave with the same deterministic engine, seed and buffs, so every hit
 * shown is the real outcome. With no Run (AUTO off, waiting for PLAY) the team idles at Wave 1.
 *
 * Registry inputs: 'run' (run view or null), 'idleTeam' ([heroId]), 'serverNow' (fn), 'quality'.
 * game.events out: 'hud' (state for the React HUD), 'loot' (a wave was cleared),
 *                  'buffWave' (a buff wave started), 'defeat' (the team fell).
 */
export default class WaveRunScene extends Phaser.Scene {
  constructor() { super('wave-run'); }

  create() {
    this.quality = this.game.registry.get('quality') ?? 'high';
    this.serverNow = this.game.registry.get('serverNow') ?? (() => Date.now());
    this.backdrop = null;
    this.backdropKey = '';
    this.heroSprites = [];
    this.monsterSprites = [];
    this.floaters = 0;
    this.hudTimer = 0;
    this.walk = 0;
    this.view = null;
    this.cur = null;

    this.banner = this.add.text(BASE_W / 2, 92, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1000).setAlpha(0);
    this.subBanner = this.add.text(BASE_W / 2, 114, '', { fontFamily: FONT, fontSize: '10px', color: '#fde68a', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(1000).setAlpha(0);

    this.sync(this.game.registry.get('run'));
    const onChange = (_p, key, value) => {
      if (key === 'run') this.sync(value);
      if (key === 'idleTeam' && !this.view) this.showIdle();
    };
    this.game.registry.events.on('changedata', onChange);
    const off = () => this.game.registry.events.off('changedata', onChange);
    this.events.once('shutdown', off);
    this.events.once('destroy', off);
  }

  // ---------- Server sync ----------

  /** New data from the server: update the clock; jump if we drifted to another wave or Run. */
  sync(view) {
    if (!view) {
      this.view = null;
      this.cur = null;
      this.showIdle();
      return;
    }
    const newRun = !this.view || this.view.id !== view.id;
    const buffsChanged = !newRun && JSON.stringify(this.view.buffs) !== JSON.stringify(view.buffs);
    this.view = view;
    this.clock = { tick: view.tick, at: this.serverNow(), speed: view.speed };
    if (newRun) {
      this.clearedLocal = new Map();
      this.reported = new Set();
      this.revived = new Map();
      this.cur = null;
      if (view.startWave === 1 && view.current.wave === 1) this.cameras.main.fadeIn(350, 0, 0, 0);
      this.loadWave(view.current);
      return;
    }
    if (!this.cur || this.cur.cursor.wave !== view.current.wave) {
      // Keep the wave on screen if we are just one ahead of the server (normal at poll time).
      const aheadOk = this.cur && this.cur.cursor.wave === view.current.wave + 1 && !buffsChanged;
      if (!aheadOk) this.loadWave(view.current);
    }
    // A newly picked buff counts from the next wave: the wave on screen stays as it is.
  }

  estTick() {
    if (!this.clock) return 0;
    return this.clock.tick + ((this.serverNow() - this.clock.at) / TICK_MS) * this.clock.speed;
  }

  speedFactor() { return this.clock?.speed ?? 1; }

  // ---------- Idle (no Run) ----------

  showIdle() {
    this.setBackdrop(0, false);
    const team = (this.game.registry.get('idleTeam') ?? []).map((heroId) => {
      const def = getHeroDef(heroId);
      return { heroId, class: def.class, row: CLASS_INFO[def.class].row, stats: { hp: 1 } };
    });
    this.buildHeroes(team, team.map(() => ({ hp: 1 })));
    this.buildMonsters([]);
    this.emitHud();
  }

  // ---------- Waves ----------

  loadWave(cursorLike) {
    const cursor = { wave: cursorLike.wave, tick: cursorLike.startTick ?? cursorLike.tick, state: cursorLike.startState ?? cursorLike.state, reviveUsed: cursorLike.reviveUsed };
    const prev = this.cur;
    const { summary, sim, next } = stepWave(this.view, cursor, true);
    const { mods } = waveInputs(this.view, cursor);
    this.cur = { cursor, summary, sim, next, mods, idx: 0, done: false, lastCast: new Map() };
    const info = waveInfo(cursor.wave);

    // Heroes that were down and stand again (Map Boss revive) get a label on their card.
    if (prev && prev.sim && prev.cursor.wave + 1 === cursor.wave && waveInfo(prev.cursor.wave).isMapBoss) {
      cursor.state.forEach((s, i) => { if (s.hp > 0 && prev.sim.teamState[i]?.hp <= 0) this.revived.set(i, this.time.now + 3000); });
    }
    const mapChanged = this.setBackdrop(info.mapIndex, info.nightmare);
    this.buildHeroes(this.view.team, cursor.state);
    this.buildMonsters(sim.monsters);

    if (mapChanged && prev) {
      // New map: fade to black and show its name (UI 2.8). Nightmare: shake + warning.
      this.cameras.main.fadeIn(500, 0, 0, 0);
      if (info.nightmare && info.waveInMap === 1 && info.mapIndex === 0) {
        this.cameras.main.shake(500, 0.01);
        this.showBanner('NIGHTMARE', `💀 ${info.map.nameEn} · CORRUPTED`, '#f87171');
      } else {
        this.showBanner(info.map.nameEn.toUpperCase(), `WAVE ${cursor.wave}`, '#fde68a');
      }
    } else if (info.isMapBoss || info.isMiniBoss) {
      this.cameras.main.shake(250, 0.006);
      this.showBanner('BOSS!', info.isMapBoss ? 'MAP BOSS' : 'MINI BOSS', '#f87171');
    }
    if (cursor.wave % BUFF_EVERY === 0) this.game.events.emit('buffWave', cursor.wave);
  }

  setBackdrop(mapIndex, nightmare) {
    const key = `${mapIndex}:${nightmare}`;
    if (key === this.backdropKey) return false;
    this.backdrop?.destroy();
    this.backdrop = createBackdrop(this, { mapIndex, nightmare, quality: this.quality });
    this.backdrop.objects.forEach((o) => o.setDepth(-100));
    this.backdropKey = key;
    return true;
  }

  heroLayout(team) {
    const front = team.map((h, i) => ({ h, i })).filter((x) => x.h.row === 'front');
    const back = team.map((h, i) => ({ h, i })).filter((x) => x.h.row === 'back');
    const pos = [];
    const place = (list, x) => list.forEach(({ i }, k) => {
      const n = list.length;
      const y = n === 1 ? 214 : 200 + (k / (n - 1)) * 30;
      pos[i] = { x: x - (k % 2) * 10 + (n > 4 ? k * 2 : 0), y, scale: n > 3 ? 1.5 : 2 };
    });
    place(front, 196);
    place(back, 118);
    return pos;
  }

  buildHeroes(team, state) {
    this.heroSprites.forEach((s) => { s.sprite.destroy(); s.bar.destroy(); });
    const pos = this.heroLayout(team);
    this.heroSprites = team.map((h, i) => {
      const p = pos[i];
      const sprite = this.add.image(p.x, p.y, ensureTexture(this, heroKey(h.heroId), () => heroCanvas(h.heroId))).setOrigin(0.5, 1).setScale(p.scale).setDepth(p.y);
      const unit = { key: `h${i}`, sprite, home: { x: p.x, y: p.y }, maxHp: h.stats.hp, hp: state[i].hp, cls: h.class, side: 'hero', bar: this.add.graphics().setDepth(900) };
      if (unit.hp <= 0) { sprite.setVisible(false); unit.dead = true; }
      return unit;
    });
  }

  buildMonsters(monsters) {
    this.monsterSprites.forEach((s) => { s.sprite.destroy(); s.bar.destroy(); });
    this.monsterSprites = monsters.map((m, i) => {
      const scale = m.kind === 'boss' ? 3.2 : m.kind === 'mini' ? 2.5 : 1.7;
      const x = m.kind === 'normal' ? 300 + (i % 3) * 52 + Math.floor(i / 3) * 26 : 380;
      const y = m.kind === 'normal' ? 200 + ((i * 13) % 30) : 222;
      const sprite = this.add.image(x + 220, y, ensureTexture(this, monsterKey(m), () => monsterCanvas(m))).setOrigin(0.5, 1).setScale(scale).setDepth(y);
      this.tweens.add({ targets: sprite, x, duration: 500 / this.speedFactor(), ease: 'Quad.out' });
      return { key: `m${i}`, sprite, home: { x, y }, maxHp: m.hp, hp: m.hp, side: 'monster', kind: m.kind, bar: this.add.graphics().setDepth(900) };
    });
  }

  unit(key) {
    const list = key[0] === 'h' ? this.heroSprites : this.monsterSprites;
    return list[Number(key.slice(1))];
  }

  // ---------- Frame loop ----------

  update(time, dt) {
    if (!this.cur) {
      this.backdrop?.update(dt, 0);
      this.heroSprites.forEach((h, i) => { h.sprite.y = h.home.y - Math.sin(time / 300 + i) * 0.6; });
      this.hudTimer -= dt;
      if (this.hudTimer <= 0) { this.hudTimer = 400; this.emitHud(); }
      return;
    }
    const now = this.estTick();
    this.catchUp(now);
    const local = now - this.cur.cursor.tick;
    const { sim } = this.cur;

    // Play events whose time has come (skip animation if we fell far behind).
    let behind = 0;
    for (let k = this.cur.idx; k < sim.events.length && sim.events[k].t <= local; k += 1) behind += 1;
    while (this.cur.idx < sim.events.length && sim.events[this.cur.idx].t <= local) {
      this.playEvent(sim.events[this.cur.idx], behind > 12);
      this.cur.idx += 1;
    }

    if (!this.cur.done && local >= sim.ticks) {
      this.cur.done = true;
      if (sim.cleared) this.onCleared(this.cur);
      else this.onDefeat(this.cur);
    }

    // Walk to the next wave during the transition.
    const walking = this.cur.done && sim.cleared;
    this.walk += walking ? dt : 0;
    this.backdrop?.update(dt, walking ? 70 * Math.min(this.speedFactor(), 2) : 0);
    this.heroSprites.forEach((h, i) => {
      if (h.hp <= 0) return;
      h.sprite.y = h.home.y - (walking ? Math.abs(Math.sin(this.walk / 90 + i)) * 2 : Math.sin(time / 300 + i) * 0.6);
    });
    this.monsterSprites.forEach((m, i) => { if (m.hp > 0 && m.kind !== 'normal') m.sprite.y = m.home.y + Math.sin(time / 400 + i) * 1.2; });

    if (walking && local >= sim.ticks + WAVE_TRANSITION_TICKS) this.loadWave(this.cur.next);

    this.drawBars();
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 150; this.emitHud(); }
  }

  onCleared(cur) {
    const { wave } = cur.cursor;
    const loot = cur.summary.loot;
    this.clearedLocal.set(wave, loot);
    this.monsterSprites.forEach((m) => m.sprite.setAlpha(0));
    if (!this.reported.has(wave)) {
      this.reported.add(wave);
      this.game.events.emit('loot', { wave, loot });
    }
  }

  onDefeat(cur) {
    this.showBanner('DEFEATED', `WAVE ${cur.cursor.wave}`, '#f87171');
    this.game.events.emit('defeat', { runId: this.view.id, wave: cur.cursor.wave });
  }

  /** After the tab was hidden we can be many waves behind: simulate forward without drawing. */
  catchUp(now) {
    let guard = 0;
    while (this.cur.sim.cleared && now - this.cur.cursor.tick > this.cur.sim.ticks + WAVE_TRANSITION_TICKS * 2 && guard < 500) {
      const { cursor, summary, next } = this.cur;
      this.clearedLocal.set(cursor.wave, summary.loot);
      this.reported.add(cursor.wave);
      const step = stepWave(this.view, next, false);
      this.cur = { cursor: next, summary: step.summary, sim: step.sim, next: step.next, mods: waveInputs(this.view, next).mods, idx: 0, done: false, lastCast: new Map() };
      guard += 1;
    }
    if (guard) this.loadWave(this.cur.cursor);
  }

  playEvent(e, fast) {
    const src = this.unit(e.src);
    if (!src) return;
    if (e.skill && src.side === 'hero') this.cur.lastCast.set(src.key, e.t);
    const sf = this.speedFactor();
    const dir = src.side === 'hero' ? 1 : -1;
    if (!fast) {
      const ranged = src.side === 'hero' && RANGED.has(src.cls);
      if (!ranged) {
        this.tweens.add({ targets: src.sprite, x: src.home.x + dir * 10, duration: 70 / sf, yoyo: true, ease: 'Quad.out', onComplete: () => { src.sprite.x = src.home.x; } });
      } else if (e.hits.length && !e.hits[0].heal) {
        const tgt = this.unit(e.hits[0].tgt);
        const color = src.cls === 'mage' ? 0xf97316 : src.cls === 'healer' ? 0xfde047 : 0xe5e7eb;
        const bolt = this.add.rectangle(src.sprite.x + 8, src.sprite.y - 22, src.cls === 'archer' ? 6 : 3, src.cls === 'archer' ? 1 : 3, color).setDepth(950);
        this.tweens.add({ targets: bolt, x: tgt.sprite.x, y: tgt.sprite.y - 16, duration: 140 / sf, onComplete: () => bolt.destroy() });
      }
      if (e.skill) {
        const c = SKILL_COLOR[e.skill] ?? 0xffffff;
        this.floatText(src.sprite.x, src.sprite.y - src.sprite.displayHeight - 4, SKILL_LABEL[e.skill], `#${c.toString(16).padStart(6, '0')}`, 9);
        if (e.skill === 'fireball' || e.skill === 'volley' || e.skill === 'stomp') this.cameras.main.shake(120, e.skill === 'stomp' ? 0.008 : 0.004);
        const flash = this.add.rectangle(BASE_W / 2, 135, BASE_W, 270, c, 0.15).setDepth(800);
        this.tweens.add({ targets: flash, alpha: 0, duration: 250 / sf, onComplete: () => flash.destroy() });
      }
    }
    for (const h of e.hits) {
      const tgt = this.unit(h.tgt);
      if (!tgt) continue;
      tgt.hp = h.hp;
      if (!fast) {
        if (h.heal) {
          this.floatText(tgt.sprite.x + 6, tgt.sprite.y - tgt.sprite.displayHeight, `+${h.amount}`, '#4ade80', 8);
        } else {
          this.floatText(tgt.sprite.x - 4, tgt.sprite.y - tgt.sprite.displayHeight, `${h.amount}`, h.crit ? '#fde047' : '#ffffff', h.crit ? 11 : 8);
          tgt.sprite.setTintFill(0xffffff);
          this.time.delayedCall(60 / sf, () => tgt.sprite.clearTint());
        }
      }
      if (h.revive) {
        this.revived.set(tgt.idx ?? Number(tgt.key.slice(1)), this.time.now + 3000);
        this.floatText(tgt.sprite.x, tgt.sprite.y - tgt.sprite.displayHeight - 10, 'REVIVE!', '#93c5fd', 10);
      } else if (tgt.hp <= 0) {
        this.kill(tgt);
      }
    }
  }

  /** Monsters fade out. Heroes fall, then a pale-blue spirit floats up and fades (GDD 8.3). */
  kill(u) {
    if (u.dead) return;
    u.dead = true;
    this.tweens.killTweensOf(u.sprite);
    if (u.side === 'monster') {
      this.tweens.add({ targets: u.sprite, alpha: 0, y: u.home.y + 4, duration: 260, onComplete: () => u.sprite.setVisible(false) });
      if (this.quality === 'high') this.burst(u.sprite.x, u.sprite.y - 10, 0xffffff);
      return;
    }
    this.tweens.add({
      targets: u.sprite, angle: -90, alpha: 0.6, duration: 300,
      onComplete: () => {
        const spirit = this.add.image(u.sprite.x, u.sprite.y, u.sprite.texture.key).setOrigin(0.5, 1).setScale(u.sprite.scale)
          .setTintFill(0x93c5fd).setAlpha(0.7).setDepth(970);
        this.tweens.add({ targets: spirit, y: spirit.y - 40, alpha: 0, duration: 1100, ease: 'Sine.out', onComplete: () => spirit.destroy() });
        this.tweens.add({ targets: u.sprite, alpha: 0, duration: 500, onComplete: () => u.sprite.setVisible(false) });
      },
    });
  }

  burst(x, y, color) {
    for (let i = 0; i < 8; i += 1) {
      const p = this.add.rectangle(x, y, 2, 2, color).setDepth(960);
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

  drawBars() {
    for (const u of [...this.heroSprites, ...this.monsterSprites]) {
      u.bar.clear();
      if (u.hp <= 0 || !u.sprite.visible || u.sprite.alpha < 0.5) continue;
      const w = u.kind === 'boss' ? 40 : u.kind === 'mini' ? 30 : 18;
      const x = u.sprite.x - w / 2;
      const y = u.sprite.y - u.sprite.displayHeight - 4;
      const pct = Math.max(0, Math.min(1, u.hp / u.maxHp));
      u.bar.fillStyle(0x000000, 0.8).fillRect(x - 1, y - 1, w + 2, 4);
      u.bar.fillStyle(u.side === 'hero' ? 0x4ade80 : 0xef4444).fillRect(x, y, Math.ceil(w * pct), 2);
    }
  }

  emitHud() {
    if (!this.view || !this.cur) {
      this.game.events.emit('hud', { idle: true, wave: 1, heroes: [], unsyncedGold: 0 });
      return;
    }
    const { cursor, sim, done, mods } = this.cur;
    const local = this.estTick() - cursor.tick;
    let unsyncedGold = 0;
    let lastCleared = this.view.credited;
    for (const [w, l] of this.clearedLocal) {
      if (w > this.view.credited) unsyncedGold += l.gold;
      if (w > lastCleared) lastCleared = w;
    }
    const info = waveInfo(cursor.wave);
    const nowMs = this.time.now;
    this.game.events.emit('hud', {
      idle: false,
      runId: this.view.id,
      wave: cursor.wave,
      mapName: info.map.name,
      mapIndex: info.mapIndex,
      cycle: info.cycle,
      waveInMap: info.waveInMap,
      isMiniBoss: info.isMiniBoss,
      isMapBoss: info.isMapBoss,
      lastCleared,
      unsyncedGold,
      heroes: this.heroSprites.map((h, i) => {
        const member = this.view.team[i];
        const cd = skillCdTicks(member.class, mods.cdReduce);
        const last = this.cur.lastCast.get(h.key) ?? -cd * (1 - SKILL_FIRST_CAST);
        return {
          uid: member.uid,
          heroId: member.heroId,
          plus: member.plus,
          hp: h.hp,
          maxHp: h.maxHp,
          skill: Math.max(0, Math.min(1, (local - last) / cd)),
          revived: (this.revived.get(i) ?? 0) > nowMs,
        };
      }),
      speed: this.speedFactor(),
      defeated: done && !sim.cleared,
    });
  }
}
