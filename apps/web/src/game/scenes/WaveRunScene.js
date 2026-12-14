import Phaser from 'phaser';
import { TICK_MS, WAVE_TRANSITION_TICKS } from '@pwd/shared/constants';
import { simulateWave, applyRegen, waveInfo, waveRewards, emptyLoot, addLoot } from '@pwd/game-rules';
import { createBackdrop, BASE_W, GROUND_Y } from '../backgrounds/backdrop.js';
import { ensureTexture, heroCanvas, heroKey, monsterCanvas, monsterKey } from '../sprites/pixelArt.js';

const FONT = 'Silkscreen, monospace';
const SKILL_COLOR = { cleave: 0xfbbf24, bulwark: 0x60a5fa, volley: 0x84cc16, fireball: 0xf97316, heal: 0x4ade80, backstab: 0xa855f7, stomp: 0xef4444 };
const SKILL_LABEL = { cleave: 'CLEAVE!', bulwark: 'BULWARK!', volley: 'VOLLEY!', fireball: 'FIREBALL!', heal: 'RADIANCE!', backstab: 'BACKSTAB!', stomp: 'STOMP!' };
const RANGED = new Set(['archer', 'mage', 'healer']);

/**
 * Plays back a server-owned Wave Run. The browser re-simulates each wave with the same
 * deterministic engine and seed as the server, so every hit shown is the real outcome.
 * Registry inputs: 'run' (run view from the API), 'serverNow' (fn), 'quality'.
 * Emits 'hud' on game.events for the React HUD.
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

    this.banner = this.add.text(BASE_W / 2, 70, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1000).setAlpha(0);
    this.subBanner = this.add.text(BASE_W / 2, 92, '', { fontFamily: FONT, fontSize: '10px', color: '#fde68a', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(1000).setAlpha(0);

    this.sync(this.game.registry.get('run'));
    const onChange = (_p, key, value) => { if (key === 'run' && value) this.sync(value); };
    this.game.registry.events.on('changedata', onChange);
    const off = () => this.game.registry.events.off('changedata', onChange);
    this.events.once('shutdown', off);
    this.events.once('destroy', off);
  }

  // ---------- Server sync ----------

  /** New data from the server: update the clock; jump if we drifted to another wave. */
  sync(view) {
    const first = !this.view || this.view.id !== view.id;
    this.view = view;
    this.clock = { tick: view.tick, at: this.serverNow(), speed: view.speed };
    this.serverCounted = view.startWave + view.wavesCleared - 1;
    if (first || !this.cur || this.cur.wave !== view.current.wave) {
      // Keep the wave on screen if we are just ahead of the server by one (normal at poll time).
      const aheadOk = this.cur && !first && this.cur.wave === view.current.wave + 1 && this.cur.startTick <= this.estTick() + 5;
      if (!aheadOk) {
        this.clearedLocal = new Map();
        this.loadWave(view.current.wave, view.current.startTick, view.current.startState);
      }
    }
  }

  estTick() {
    if (!this.clock) return 0;
    if (this.view.finished) return this.view.tick;
    return this.clock.tick + ((this.serverNow() - this.clock.at) / TICK_MS) * this.clock.speed;
  }

  // ---------- Waves ----------

  loadWave(wave, startTick, startState) {
    const { team, seed } = this.view;
    const sim = simulateWave({ team, teamState: startState, wave, seed, record: true });
    this.cur = { wave, startTick, startState, sim, idx: 0, done: false, entered: false };
    const info = waveInfo(wave);
    this.setBackdrop(info.mapIndex, info.nightmare);
    this.buildHeroes(startState);
    this.buildMonsters(sim.monsters);
    this.showBanner(`WAVE ${wave}`, info.isMapBoss ? 'MAP BOSS!' : info.isMiniBoss ? 'MINI BOSS!' : info.map.nameEn, info.isMapBoss || info.isMiniBoss ? '#f87171' : '#fde68a');
  }

  setBackdrop(mapIndex, nightmare) {
    const key = `${mapIndex}:${nightmare}`;
    if (key === this.backdropKey) return;
    this.backdrop?.destroy();
    this.backdrop = createBackdrop(this, { mapIndex, nightmare, quality: this.quality });
    this.backdrop.objects.forEach((o) => o.setDepth(-100));
    this.backdropKey = key;
  }

  heroLayout(team) {
    const front = team.map((h, i) => ({ h, i })).filter((x) => x.h.row === 'front');
    const back = team.map((h, i) => ({ h, i })).filter((x) => x.h.row === 'back');
    const pos = [];
    const place = (list, x) => list.forEach(({ i }, k) => {
      const n = list.length;
      const y = n === 1 ? 236 : 222 + (k / (n - 1)) * 34;
      pos[i] = { x: x - (k % 2) * 10 + (n > 4 ? k * 2 : 0), y, scale: n > 3 ? 1.5 : 2 };
    });
    place(front, 196);
    place(back, 118);
    return pos;
  }

  buildHeroes(state) {
    this.heroSprites.forEach((s) => { s.sprite.destroy(); s.bar.destroy(); });
    const pos = this.heroLayout(this.view.team);
    this.heroSprites = this.view.team.map((h, i) => {
      const p = pos[i];
      const sprite = this.add.image(p.x, p.y, ensureTexture(this, heroKey(h.heroId), () => heroCanvas(h.heroId))).setOrigin(0.5, 1).setScale(p.scale).setDepth(p.y);
      const unit = { key: `h${i}`, sprite, home: { x: p.x, y: p.y }, maxHp: h.stats.hp, hp: state[i].hp, cls: h.class, side: 'hero', bar: this.add.graphics().setDepth(900) };
      if (unit.hp <= 0) sprite.setAlpha(0.25).setAngle(-90);
      return unit;
    });
  }

  buildMonsters(monsters) {
    this.monsterSprites.forEach((s) => { s.sprite.destroy(); s.bar.destroy(); });
    this.monsterSprites = monsters.map((m, i) => {
      const scale = m.kind === 'boss' ? 3.2 : m.kind === 'mini' ? 2.5 : 1.7;
      const x = m.kind === 'normal' ? 300 + (i % 3) * 52 + Math.floor(i / 3) * 26 : 380;
      const y = m.kind === 'normal' ? 222 + ((i * 13) % 34) : 244;
      const sprite = this.add.image(x + 220, y, ensureTexture(this, monsterKey(m), () => monsterCanvas(m))).setOrigin(0.5, 1).setScale(scale).setDepth(y);
      this.tweens.add({ targets: sprite, x, duration: 500 / this.speedFactor(), ease: 'Quad.out' });
      return { key: `m${i}`, sprite, home: { x, y }, maxHp: m.hp, hp: m.hp, side: 'monster', kind: m.kind, bar: this.add.graphics().setDepth(900) };
    });
  }

  unit(key) {
    const list = key[0] === 'h' ? this.heroSprites : this.monsterSprites;
    return list[Number(key.slice(1))];
  }

  speedFactor() { return this.clock?.speed ?? 1; }

  // ---------- Frame loop ----------

  update(_time, dt) {
    if (!this.cur) return;
    const now = this.estTick();
    this.catchUp(now);
    const local = now - this.cur.startTick;
    const { sim } = this.cur;

    // Play events whose time has come (skip animation if we fell far behind).
    const behind = sim.events.filter((e, k) => k >= this.cur.idx && e.t <= local).length;
    while (this.cur.idx < sim.events.length && sim.events[this.cur.idx].t <= local) {
      this.playEvent(sim.events[this.cur.idx], behind > 12);
      this.cur.idx += 1;
    }

    if (!this.cur.done && local >= sim.ticks) {
      this.cur.done = true;
      if (sim.cleared) {
        this.clearedLocal.set(this.cur.wave, waveRewards({ wave: this.cur.wave, seed: this.view.seed, team: this.view.team }));
        this.showBanner('CLEAR!', `+${this.clearedLocal.get(this.cur.wave).gold} GOLD`, '#86efac');
        this.monsterSprites.forEach((m) => m.sprite.setAlpha(0));
      } else {
        this.showBanner(sim.timedOut ? 'TIME UP' : 'DEFEATED', `WAVE ${this.cur.wave}`, '#f87171');
      }
    }

    // Walk to the next wave during the transition.
    const walking = this.cur.done && sim.cleared;
    this.walk += walking ? dt : 0;
    this.backdrop?.update(dt, walking ? 70 * Math.min(this.speedFactor(), 2) : 0);
    this.heroSprites.forEach((h, i) => {
      if (h.hp <= 0) return;
      h.sprite.y = h.home.y - (walking ? Math.abs(Math.sin(this.walk / 90 + i)) * 2 : Math.sin(_time / 300 + i) * 0.6);
    });
    this.monsterSprites.forEach((m, i) => { if (m.hp > 0 && m.kind !== 'normal') m.sprite.y = m.home.y + Math.sin(_time / 400 + i) * 1.2; });

    if (walking && local >= sim.ticks + WAVE_TRANSITION_TICKS) {
      const next = this.cur.wave + 1;
      this.loadWave(next, this.cur.startTick + sim.ticks + WAVE_TRANSITION_TICKS, applyRegen(this.view.team, sim.teamState, this.cur.wave));
    }

    this.drawBars();
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 200; this.emitHud(); }
  }

  /** After the tab was hidden we can be many waves behind: simulate forward without drawing. */
  catchUp(now) {
    let guard = 0;
    while (this.cur.sim.cleared && now - this.cur.startTick > this.cur.sim.ticks + WAVE_TRANSITION_TICKS * 2 && guard < 500) {
      const { wave, sim, startTick } = this.cur;
      this.clearedLocal.set(wave, waveRewards({ wave, seed: this.view.seed, team: this.view.team }));
      const state = applyRegen(this.view.team, sim.teamState, wave);
      const nextStart = startTick + sim.ticks + WAVE_TRANSITION_TICKS;
      const nextSim = simulateWave({ team: this.view.team, teamState: state, wave: wave + 1, seed: this.view.seed });
      this.cur = { wave: wave + 1, startTick: nextStart, startState: state, sim: nextSim, idx: 0, done: false };
      guard += 1;
    }
    if (guard) this.loadWave(this.cur.wave, this.cur.startTick, this.cur.startState);
  }

  playEvent(e, fast) {
    const src = this.unit(e.src);
    if (!src) return;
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
      if (tgt.hp <= 0) this.kill(tgt);
    }
  }

  kill(u) {
    if (u.dead) return;
    u.dead = true;
    this.tweens.killTweensOf(u.sprite);
    if (u.side === 'monster') {
      this.tweens.add({ targets: u.sprite, alpha: 0, y: u.home.y + 4, duration: 260, onComplete: () => u.sprite.setVisible(false) });
      if (this.quality === 'high') this.burst(u.sprite.x, u.sprite.y - 10, 0xffffff);
    } else {
      this.tweens.add({ targets: u.sprite, alpha: 0.25, angle: -90, duration: 300 });
    }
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
      u.bar.fillStyle(u.side === 'hero' ? (pct > 0.5 ? 0x4ade80 : pct > 0.25 ? 0xfacc15 : 0xef4444) : 0xef4444).fillRect(x, y, Math.ceil(w * pct), 2);
    }
  }

  emitHud() {
    const loot = addLoot(emptyLoot(), this.view.loot);
    for (const [w, l] of this.clearedLocal) if (w > this.serverCounted) addLoot(loot, l);
    const info = waveInfo(this.cur.wave);
    const defeated = this.cur.done && !this.cur.sim.cleared;
    this.game.events.emit('hud', {
      wave: this.cur.wave,
      mapName: info.map.name,
      mapIndex: info.mapIndex,
      cycle: info.cycle,
      waveInMap: info.waveInMap,
      isMiniBoss: info.isMiniBoss,
      isMapBoss: info.isMapBoss,
      loot,
      heroes: this.heroSprites.map((h, i) => ({ heroId: this.view.team[i].heroId, hp: h.hp, maxHp: h.maxHp })),
      speed: this.speedFactor(),
      defeated,
      // A wipe is shown when playback reaches it; idle-cap ends are shown right away.
      finished: defeated || (this.view.finished && this.view.endReason !== 'wiped'),
    });
  }
}
