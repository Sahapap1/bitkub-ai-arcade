import Phaser from 'phaser';
import { TICK_MS, WAVE_TRANSITION_TICKS, SKILL_FIRST_CAST, STAGES_PER_RUN, DEATH_WAIT_MS } from '@pwd/shared/constants';
import {
  stepWave, stageInfo, skillCdTicks, getHeroDef, CLASS_INFO, heroHomeX, monsterHomeX, MAPS,
} from '@pwd/game-rules';
import { createBackdrop, preloadBackdrops, BASE_W, BASE_H, GROUND_Y } from '../backgrounds/backdrop.js';
import { sheetFor, monsterSheetFor, monsterAnimId, sheetKey, animKey, preloadHeroSheets, createHeroAnims } from '../sprites/sheets.js';
import { ensureTexture, heroCanvas, heroKey, monsterCanvas, monsterKey } from '../sprites/pixelArt.js';

const FONT = 'Silkscreen, monospace';
const SKILL_COLOR = { cleave: 0xfbbf24, bulwark: 0x60a5fa, volley: 0x84cc16, fireball: 0xf97316, heal: 0x4ade80, backstab: 0xa855f7, stomp: 0xef4444, resurrect: 0xfef08a };
const SKILL_LABEL = { cleave: 'CLEAVE!', bulwark: 'BULWARK!', volley: 'VOLLEY!', fireball: 'FIREBALL!', heal: 'RADIANCE!', backstab: 'BACKSTAB!', stomp: 'STOMP!', resurrect: 'RESURRECTION!' };
// Extra distance the team walks between waves (Art Design v1 6: D ⚙️ 160 px).
const TRAVEL_PX = 160;
const RANGED = new Set(['archer', 'mage', 'healer']);
const LUNGE_MS = 150;

/** x on a movement track [[tick, x], ...] (linear between points, held after the last). */
function trackX(track, tick) {
  if (!track?.length) return null;
  if (tick <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i += 1) {
    const [t1, x1] = track[i];
    if (tick <= t1) {
      const [t0, x0] = track[i - 1];
      return t1 === t0 ? x1 : x0 + (x1 - x0) * ((tick - t0) / (t1 - t0));
    }
  }
  return track.at(-1)[1];
}

/** Is the unit walking at this tick? (its track changes x around it) */
function walkingAt(track, tick) {
  if (!track) return false;
  const a = trackX(track, tick - 1);
  const b = trackX(track, tick + 1);
  return Math.abs(b - a) > 0.5;
}

/**
 * The battle: the home screen of the game (UI v5.0 2). It plays back the server-owned Run (Stage 1 → 10 of
 * one map) by re-simulating each stage with the same deterministic engine and seed, so every hit and every
 * step shown is the real outcome. Speed is locked at 1.5x. With no Run (no team yet) the team idles.
 *
 * Registry inputs: 'run' (run view or null), 'idleTeam' ([heroId]), 'serverNow' (fn), 'quality'.
 * game.events out: 'hud' (state for the React HUD), 'loot' (a stage was cleared),
 *                  'runEnd' (Stage 10 cleared or the team fell: the farm summary shows), 'map' (map changed).
 */
export default class WaveRunScene extends Phaser.Scene {
  constructor() { super('wave-run'); }

  preload() { preloadHeroSheets(this); preloadBackdrops(this); }

  create() {
    createHeroAnims(this);
    this.quality = this.game.registry.get('quality') ?? 'high';
    this.serverNow = this.game.registry.get('serverNow') ?? (() => Date.now());
    this.backdrop = null;
    this.backdropKey = '';
    this.heroSprites = [];
    this.monsterSprites = [];
    this.floaters = 0;
    this.hudTimer = 0;
    this.incoming = null;
    this.view = null;
    this.cur = null;

    this.banner = this.add.text(BASE_W / 2, 70, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(1000).setAlpha(0);
    this.subBanner = this.add.text(BASE_W / 2, 92, '', { fontFamily: FONT, fontSize: '10px', color: '#fde68a', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(1000).setAlpha(0);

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
    this.view = view;
    // Paused (the page was closed): the clock stands still until the page sends resume.
    this.clock = { tick: view.tick, at: this.serverNow(), speed: view.paused ? 0 : view.speed };
    if (newRun) {
      this.clearedLocal = new Map();
      this.reported = new Set();
      this.revived = new Map();
      this.cur = null;
      this.incoming = null;
      // A new Run starts at Stage 1: a short fade (map switch = fade to black + the map's name, UI v5.0 2.10).
      if (view.current.wave === 1) this.cameras.main.fadeIn(view.current.startTick === 0 ? 500 : 350, 0, 0, 0);
      this.loadWave(view.current);
      return;
    }
    if (!this.cur || this.cur.cursor.wave !== view.current.wave) {
      // Keep the wave on screen if we are just one ahead of the server (normal at poll time).
      const aheadOk = this.cur && this.cur.cursor.wave === view.current.wave + 1;
      if (!aheadOk) this.loadWave(view.current);
    }
  }

  estTick() {
    if (!this.clock) return 0;
    return this.clock.tick + ((this.serverNow() - this.clock.at) / TICK_MS) * this.clock.speed;
  }

  speedFactor() { return this.clock?.speed || 1.5; }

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
    const cursor = { wave: cursorLike.wave, tick: cursorLike.startTick ?? cursorLike.tick, state: cursorLike.startState ?? cursorLike.state };
    const prev = this.cur;
    const { summary, sim, next } = stepWave(this.view, cursor, true);
    this.cur = { cursor, summary, sim, next, idx: 0, done: false, lastCast: new Map() };
    const info = stageInfo(this.view, cursor.wave);

    const mapChanged = this.setBackdrop(info.mapIndex, info.nightmare);
    this.buildHeroes(this.view.team, cursor.state);
    // The monsters already walked in with the ground during the transition: keep them (same wave + seed = same pack).
    if (this.incoming === cursor.wave && !mapChanged) {
      this.monsterSprites.forEach((u) => { u.sprite.x = u.home.x; u.shadow.x = u.home.x; u.sprite.setAlpha(1); });
    } else {
      this.buildMonsters(sim.monsters);
    }
    this.incoming = null;

    if (mapChanged && prev) {
      // Map switch (UI v5.0 2.10): fade to black, then the map's name. Nightmare: shake + warning.
      this.cameras.main.fadeIn(700, 0, 0, 0);
      if (info.nightmare) {
        this.cameras.main.shake(500, 0.01);
        this.showBanner(info.map.nameEn.toUpperCase(), '💀 NIGHTMARE · STAGE 1', '#f87171');
      } else {
        this.showBanner(info.map.nameEn.toUpperCase(), 'NORMAL · STAGE 1', '#fde68a');
      }
    } else if (info.isMapBoss || info.isMiniBoss) {
      this.cameras.main.shake(250, 0.006);
      this.showBanner(info.isMapBoss ? '💀 BOSS!' : '⚔ MINI-BOSS!', `STAGE ${cursor.wave}/${STAGES_PER_RUN}`, '#f87171');
    } else if (cursor.wave === 1 && prev) {
      this.showBanner(`STAGE 1/${STAGES_PER_RUN}`, info.map.nameEn.toUpperCase(), '#fde68a');
    }
  }

  setBackdrop(mapIndex, nightmare) {
    const key = `${mapIndex}:${nightmare}`;
    if (key === this.backdropKey) return false;
    this.backdrop?.destroy();
    this.backdrop = createBackdrop(this, { mapIndex, nightmare, quality: this.quality });
    this.backdrop.objects.forEach((o) => o.setDepth(-100));
    this.backdropKey = key;
    this.game.events.emit('map', { mapIndex, nightmare });
    return true;
  }

  /** A sprite with an oval shadow under its feet (GDD 8.6). */
  makeUnit({ key, texture, sprite: given, x, y, scale, side, maxHp, hp, extra }) {
    const sprite = given ?? this.add.image(x, y, texture).setOrigin(0.5, 1).setScale(scale).setDepth(y);
    const w = Math.max(10, extra?.bodyHeight ? extra.bodyHeight * 0.6 : sprite.displayWidth * 0.7);
    const shadow = this.add.ellipse(x, y, w, Math.max(3, w / 4), 0x000000, 0.35).setDepth(y - 1);
    return { key, sprite, shadow, home: { x, y }, maxHp, hp, side, lungeAt: -1e9, dir: side === 'hero' ? 1 : -1, bar: this.add.graphics().setDepth(900), ...extra };
  }

  destroyUnits(list) {
    list.forEach((s) => { s.sprite.destroy(); s.shadow.destroy(); s.bar.destroy(); });
  }

  buildHeroes(team, state) {
    this.destroyUnits(this.heroSprites);
    const xs = heroHomeX(team);
    const scale = team.length > 5 ? 1.5 : 2;
    let f = 0;
    let b = 0;
    this.heroSprites = team.map((h, i) => {
      // Front row stands a little lower than the back row; neighbours are staggered in depth.
      const y = h.row === 'front' ? GROUND_Y + 10 + (f++ % 2) * 4 : GROUND_Y + 3 + (b++ % 2) * 4;
      // Hand-drawn sprite sheet when the hero has one (main e3905d5), else the procedural sprite.
      const sheet = sheetFor(h.heroId);
      const sprite = sheet
        ? this.add.sprite(xs[i], y, sheetKey(h.heroId)).setOrigin(0.5, sheet.originY ?? 1).setScale(scale * sheet.scale).setDepth(y).play(animKey(h.heroId, 'idle'))
        : null;
      const unit = this.makeUnit({
        key: `h${i}`, sprite, texture: sheet ? null : ensureTexture(this, heroKey(h.heroId), () => heroCanvas(h.heroId)), x: xs[i], y, scale,
        side: 'hero', maxHp: h.stats.hp, hp: state[i].hp,
        extra: { cls: h.class, idx: i, heroId: h.heroId, animId: h.heroId, animated: Boolean(sheet), bodyHeight: sheet ? (sheet.bodyHeight ?? sheet.frameHeight) * scale * sheet.scale : null },
      });
      if (unit.hp <= 0) { unit.sprite.setVisible(false); unit.shadow.setVisible(false); unit.dead = true; }
      return unit;
    });
  }

  buildMonsters(monsters) {
    this.destroyUnits(this.monsterSprites);
    const xs = monsterHomeX(monsters);
    this.monsterSprites = monsters.map((m, i) => {
      const scale = m.kind === 'boss' ? 3.2 : m.kind === 'mini' ? 2.5 : 1.7;
      const y = m.kind === 'normal' ? GROUND_Y + 4 + ((i * 5) % 12) : GROUND_Y + 8;
      // Hand-drawn sprite sheet when the monster has one, else the procedural sprite.
      const sheet = monsterSheetFor(m.id);
      const animId = sheet ? monsterAnimId(m.id) : null;
      const sprite = sheet
        ? this.add.sprite(xs[i], y, sheetKey(animId)).setOrigin(0.5, sheet.originY ?? 1).setScale(scale * sheet.scale).setDepth(y).play(animKey(animId, 'idle'))
        : null;
      // Nightmare monsters with a sheet are darkened by tint (the procedural ones are drawn dark).
      const tint = sheet && m.nightmare ? 0x9a6b78 : null;
      if (tint) sprite.setTint(tint);
      const unit = this.makeUnit({
        key: `m${i}`, sprite, texture: sheet ? null : ensureTexture(this, monsterKey(m), () => monsterCanvas(m)), x: xs[i], y, scale,
        side: 'monster', maxHp: m.hp, hp: m.hp,
        extra: { kind: m.kind, animId, animated: Boolean(sheet), tint, bodyHeight: sheet ? sheet.bodyHeight * scale * sheet.scale : null },
      });
      unit.sprite.setAlpha(0);
      this.tweens.add({ targets: unit.sprite, alpha: 1, duration: 250 });
      return unit;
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
      this.heroSprites.forEach((h, i) => { if (!h.animated) h.sprite.y = h.home.y - Math.sin(time / 300 + i) * 0.6; });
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

    // After a clear the team walks on and the world scrolls left (GDD v4.0 4.2, Art Design v1 6): the ground moves
    // advance + D, so the heroes drift back to their start line on screen while only ever walking forward.
    // The next pack is part of the world: it slides in from the right with the ground.
    // GDD v5.3 4.2: zero idle gap — the scroll lasts the whole transition, so the heroes never stop walking
    // between the last kill and the next stage's first swing.
    const walking = this.cur.done && sim.cleared;
    const p = walking ? Math.min(1, (local - sim.ticks) / WAVE_TRANSITION_TICKS) : 0;
    const travel = walking ? (this.cur.advance ?? 0) + TRAVEL_PX : 0;
    const scrollTo = travel * p;
    const step = Math.max(0, scrollTo - (this.cur.scrolled ?? 0));
    this.cur.scrolled = Math.max(this.cur.scrolled ?? 0, scrollTo);
    this.backdrop?.update(dt, dt > 0 ? (step * 1000) / dt : 0);
    const tracks = sim.tracks ?? {};
    const lungeDur = LUNGE_MS / this.speedFactor();
    for (const u of [...this.heroSprites, ...this.monsterSprites]) {
      if (u.dead) continue;
      const tr = tracks[u.key];
      let x;
      if (u.side === 'monster' && this.incoming) x = u.home.x + travel - scrollTo;
      else x = trackX(tr, Math.min(local, sim.ticks)) ?? u.home.x;
      if (walking && u.side === 'hero') x += (u.home.x - x) * p;
      const lp = (time - u.lungeAt) / lungeDur;
      if (lp >= 0 && lp < 1) x += u.dir * 7 * Math.sin(lp * Math.PI);
      u.sprite.x = x;
      u.shadow.x = x;
      const moving = (walking && (u.side === 'hero' || this.incoming)) || (!this.cur.done && walkingAt(tr, local));
      const i = Number(u.key.slice(1));
      if (u.animated) { this.setLoop(u, moving ? 'walk' : 'idle'); continue; }
      u.sprite.y = u.home.y - (moving ? Math.abs(Math.sin(time / 90 + i)) * 2 : (u.side === 'monster' && u.kind !== 'normal' ? -Math.sin(time / 400 + i) * 1.2 : Math.sin(time / 300 + i) * 0.6));
    }

    if (walking && this.cur.next && local >= sim.ticks + WAVE_TRANSITION_TICKS) this.loadWave(this.cur.next);

    this.drawBars();
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 150; this.emitHud(); }
  }

  onCleared(cur) {
    const { wave } = cur.cursor;
    const loot = cur.summary.loot;
    this.clearedLocal.set(wave, loot);
    this.monsterSprites.forEach((m) => { m.sprite.setAlpha(0); m.shadow.setVisible(false); });
    // How far the front line walked in from its start (Art Design v1 6.1).
    const alive = this.heroSprites.filter((u) => !u.dead);
    cur.advance = Math.max(0, ...alive.map((u) => (trackX(cur.sim.tracks?.[u.key], cur.sim.ticks) ?? u.home.x) - u.home.x));
    cur.scrolled = 0;
    // Build the next pack now so it walks in with the scrolling ground (not on a map change: that fades to black).
    if (cur.next) {
      const { sim } = stepWave(this.view, cur.next, false);
      this.buildMonsters(sim.monsters);
      this.incoming = cur.next.wave;
    }
    if (!this.reported.has(wave)) {
      this.reported.add(wave);
      this.game.events.emit('loot', { wave, loot });
    }
    // Stage 10 down: the Run is over. Wait for the boss's Death animation, then the banner, the farm summary and
    // Stage 1 again (GDD v5.3 4.1, UI v5.3 2.8).
    if (!cur.next) {
      const runId = this.view.id;
      this.afterDeath(() => {
        this.showBanner('🏆 STAGE 10 CLEARED!', `${MAPS[this.view.mapIndex].nameEn.toUpperCase()} · BOSS DEFEATED`, '#fde047');
        this.game.events.emit('runEnd', { runId, reason: 'cleared', stage: wave });
      });
    }
  }

  onDefeat(cur) {
    // Team wipe: the last hero's Death animation plays out first (GDD v5.3 4.1, UI v5.3 2.8).
    const runId = this.view.id;
    this.afterDeath(() => {
      this.showBanner('💀 TEAM WIPED', `STAGE ${cur.cursor.wave}/${STAGES_PER_RUN} · RESTARTING STAGE 1`, '#f87171');
      this.game.events.emit('runEnd', { runId, reason: 'wiped', stage: cur.cursor.wave });
    });
  }

  /** Runs `fn` once the final Death animation is over (same wait as the server: DEATH_WAIT_MS of real time). */
  afterDeath(fn) {
    this.time.delayedCall(DEATH_WAIT_MS, fn);
  }

  /** After the tab was hidden we can be many waves behind: simulate forward without drawing. */
  catchUp(now) {
    let guard = 0;
    while (this.cur.sim.cleared && this.cur.next && now - this.cur.cursor.tick > this.cur.sim.ticks + WAVE_TRANSITION_TICKS * 2 && guard < 500) {
      const { cursor, summary, next } = this.cur;
      this.clearedLocal.set(cursor.wave, summary.loot);
      if (!this.reported.has(cursor.wave)) {
        this.reported.add(cursor.wave);
        this.game.events.emit('loot', { wave: cursor.wave, loot: summary.loot, quiet: true });
      }
      const step = stepWave(this.view, next, false);
      this.cur = { cursor: next, summary: step.summary, sim: step.sim, next: step.next, idx: 0, done: false, lastCast: new Map() };
      guard += 1;
    }
    if (guard) this.loadWave(this.cur.cursor);
  }

  playEvent(e, fast) {
    const src = this.unit(e.src);
    if (!src) return;
    if (e.type === 'cast') {
      // Resurrection cast (GDD v4.1 4.3): 1.5 s of light on the Healer, then the ally stands up.
      if (!fast) {
        this.floatText(src.sprite.x, this.topY(src) - 4, 'RESURRECTION...', '#fef08a', 8);
        const glow = this.add.ellipse(src.sprite.x, src.sprite.y - 2, 26, 8, 0xfef08a, 0.6).setDepth(src.sprite.depth - 2);
        this.tweens.add({ targets: glow, alpha: 0.1, yoyo: true, repeat: 3, duration: 180 / this.speedFactor(), onComplete: () => glow.destroy() });
      }
      return;
    }
    if (e.skill && src.side === 'hero') this.cur.lastCast.set(src.key, e.t);
    const sf = this.speedFactor();
    if (!fast) {
      const ranged = src.side === 'hero' ? RANGED.has(src.cls) : false;
      if (src.animated) this.playOnce(src, 'attack');
      if (!ranged) {
        src.lungeAt = this.time.now;
      } else if (e.hits.length && !e.hits[0].heal) {
        const tgt = this.unit(e.hits[0].tgt);
        const color = src.cls === 'mage' ? 0xf97316 : src.cls === 'healer' ? 0xfde047 : 0xe5e7eb;
        const bolt = this.add.rectangle(src.sprite.x + 8, src.sprite.y - 22, src.cls === 'archer' ? 6 : 3, src.cls === 'archer' ? 1 : 3, color).setDepth(950);
        this.tweens.add({ targets: bolt, x: tgt.sprite.x, y: tgt.sprite.y - 16, duration: 140 / sf, onComplete: () => bolt.destroy() });
      }
      if (e.skill) {
        const c = SKILL_COLOR[e.skill] ?? 0xffffff;
        this.floatText(src.sprite.x, this.topY(src) - 4, SKILL_LABEL[e.skill], `#${c.toString(16).padStart(6, '0')}`, 9);
        if (e.skill === 'fireball' || e.skill === 'volley' || e.skill === 'stomp') this.cameras.main.shake(120, e.skill === 'stomp' ? 0.008 : 0.004);
        const flash = this.add.rectangle(BASE_W / 2, BASE_H / 2, BASE_W, BASE_H, c, 0.15).setDepth(800);
        this.tweens.add({ targets: flash, alpha: 0, duration: 250 / sf, onComplete: () => flash.destroy() });
      }
    }
    for (const h of e.hits) {
      const tgt = this.unit(h.tgt);
      if (!tgt) continue;
      tgt.hp = h.hp;
      if (!fast) {
        if (h.heal) {
          this.floatText(tgt.sprite.x + 6, this.topY(tgt), `+${h.amount}`, '#4ade80', 8);
        } else if (h.miss) {
          this.floatText(tgt.sprite.x - 4, this.topY(tgt), 'Miss', '#9ca3af', 8); // EVA dodge (v5.0)
        } else {
          this.floatText(tgt.sprite.x - 4, this.topY(tgt), `${h.amount}`, h.crit ? '#fde047' : '#ffffff', h.crit ? 11 : 8);
          tgt.sprite.setTintFill(0xffffff);
          this.time.delayedCall(60 / sf, () => { tgt.sprite.clearTint(); if (tgt.tint) tgt.sprite.setTint(tgt.tint); });
        }
      }
      if (h.revive) {
        if (tgt.dead) this.raise(tgt);
        this.revived.set(Number(tgt.key.slice(1)), this.time.now + 3000);
        this.floatText(tgt.sprite.x, this.topY(tgt) - 10, 'REVIVE!', '#93c5fd', 10);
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
    u.shadow.setVisible(false);
    if (u.side === 'monster') {
      if (u.animated) { u.sprite.anims.timeScale = 1; u.sprite.play(animKey(u.animId, 'die')); }
      this.tweens.add({ targets: u.sprite, alpha: 0, y: u.home.y + (u.animated ? 0 : 4), delay: u.animated ? 500 : 0, duration: 260, onComplete: () => u.sprite.setVisible(false) });
      if (this.quality === 'high') this.burst(u.sprite.x, u.sprite.y - 10, 0xffffff);
      return;
    }
    const spiritUp = () => {
      const spirit = this.add.image(u.sprite.x, u.sprite.y, u.sprite.texture.key, u.sprite.frame.name).setOrigin(u.sprite.originX, u.sprite.originY).setScale(u.sprite.scale)
        .setTintFill(0x93c5fd).setAlpha(0.7).setDepth(970);
      this.tweens.add({ targets: spirit, y: spirit.y - 40, alpha: 0, duration: 1100, ease: 'Sine.out', onComplete: () => spirit.destroy() });
      this.tweens.add({ targets: u.sprite, alpha: 0, duration: 500, onComplete: () => u.sprite.setVisible(false) });
    };
    if (u.animated) {
      // Death row of the sheet, then the spirit (GDD 8.3).
      u.sprite.anims.timeScale = 1;
      u.sprite.play(animKey(u.animId, 'die'));
      u.sprite.once('animationcomplete', spiritUp);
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

  /** A fallen hero stands up again (Resurrection). */
  raise(u) {
    u.dead = false;
    this.tweens.killTweensOf(u.sprite);
    u.sprite.setVisible(true).setAlpha(1).setAngle(0);
    u.shadow.setVisible(true);
    if (u.animated) u.sprite.play(animKey(u.animId, 'idle'));
    if (this.quality === 'high') this.burst(u.sprite.x, u.sprite.y - 12, 0xfef08a);
  }

  /** Looping animation (idle / walk) unless a one-shot attack is still playing. */
  setLoop(u, name) {
    // Sheets without a walk row (monsters) idle while they move.
    if (!this.anims.exists(animKey(u.animId, name))) name = 'idle';
    const key = animKey(u.animId, name);
    const cur = u.sprite.anims.currentAnim?.key;
    if (cur === key) return;
    if (cur === animKey(u.animId, 'attack') && u.sprite.anims.isPlaying) return;
    u.sprite.anims.timeScale = name === 'walk' ? Math.min(this.speedFactor(), 2) : 1;
    u.sprite.play(key);
  }

  playOnce(u, name) {
    if (u.dead) return;
    u.sprite.play(animKey(u.animId, name));
    u.sprite.anims.timeScale = Math.min(this.speedFactor(), 3);
  }

  /** Top of the visible body (sheets with padding/effects report their body height). */
  topY(u) {
    return u.sprite.y - (u.bodyHeight ?? u.sprite.displayHeight);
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
      const y = this.topY(u) - 4;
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
    const { cursor, sim, done } = this.cur;
    const local = this.estTick() - cursor.tick;
    let unsyncedGold = 0;
    let unsyncedExp = 0;
    let unsyncedItems = 0;
    let lastCleared = this.view.credited;
    for (const [w, l] of this.clearedLocal) {
      if (w > this.view.credited) {
        unsyncedGold += l.gold;
        unsyncedExp += l.exp;
        unsyncedItems += l.items.length;
      }
      if (w > lastCleared) lastCleared = w;
    }
    const info = stageInfo(this.view, cursor.wave);
    const nowMs = this.time.now;
    this.game.events.emit('hud', {
      idle: false,
      runId: this.view.id,
      wave: cursor.wave,
      mapName: info.map.name,
      mapIndex: info.mapIndex,
      nightmare: info.nightmare,
      isMiniBoss: info.isMiniBoss,
      isMapBoss: info.isMapBoss,
      lastCleared,
      unsyncedGold,
      unsyncedExp,
      unsyncedItems,
      heroes: this.heroSprites.map((h, i) => {
        const member = this.view.team[i];
        const cd = skillCdTicks(member.class);
        const last = this.cur.lastCast.get(h.key) ?? -cd * (1 - SKILL_FIRST_CAST);
        const s = member.stats;
        return {
          uid: member.uid,
          heroId: member.heroId,
          plus: member.plus,
          level: member.level,
          cls: member.class,
          hp: h.hp,
          maxHp: h.maxHp,
          stats: { atk: s.atk, def: s.def, spd: s.spd, crit: s.crit, critDmg: s.critDmg, critRes: s.critRes ?? 0, eva: s.eva ?? 0 },
          skill: Math.max(0, Math.min(1, (local - last) / cd)),
          revived: (this.revived.get(i) ?? 0) > nowMs,
        };
      }),
      speed: this.speedFactor(),
      paused: Boolean(this.view.paused),
      defeated: done && !sim.cleared,
      ended: done && (!sim.cleared || !this.cur.next),
    });
  }
}
