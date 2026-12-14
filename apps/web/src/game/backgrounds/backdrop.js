// Procedural parallax backdrop per Area (GDD 6.2: visual only, no combat effect).
// Layers are drawn once into canvases that tile horizontally, then scrolled as TileSprites.
import Phaser from 'phaser';
import { AREAS as MAPS } from '@pwd/game-rules';
import { createRng } from '@pwd/shared/utils';
import { shade, hex } from '../sprites/pixelArt.js';

export const BASE_W = 480;
export const BASE_H = 270;
export const GROUND_Y = 214;

const tone = (c, nightmare) => (nightmare ? shade(c, 0.42) : c);

function layerCanvas(draw, h = BASE_H) {
  const canvas = document.createElement('canvas');
  canvas.width = BASE_W;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // Draw twice, offset by the width, so the layer tiles without a seam.
  [-BASE_W, 0, BASE_W].forEach((off) => { ctx.save(); ctx.translate(off, 0); draw(ctx); ctx.restore(); });
  return canvas;
}

const fill = (ctx, c) => { ctx.fillStyle = typeof c === 'number' ? hex(c) : c; };

function ridge(ctx, rng, { base, amp, step, color, jag = false }) {
  fill(ctx, color);
  let y = base;
  for (let x = 0; x < BASE_W; x += step) {
    y = jag ? base - rng() * amp : Math.max(base - amp, Math.min(base, y + (rng() - 0.5) * amp * 0.6));
    ctx.fillRect(x, Math.round(y), step, BASE_H);
  }
}

const SCENERY = {
  shadow_forest(ctx, rng, m, n, layer) {
    if (layer === 'far') { ridge(ctx, rng, { base: 150, amp: 40, step: 6, color: tone(m.far, n) }); return; }
    for (let i = 0; i < 14; i += 1) {
      const x = Math.floor(rng() * BASE_W);
      const h = 50 + rng() * 50;
      fill(ctx, tone(shade(m.mid, 0.7), n)); ctx.fillRect(x + 6, GROUND_Y - 16, 4, 16);
      fill(ctx, tone(m.mid, n));
      for (let k = 0; k < 5; k += 1) { const w = 6 + k * 4; ctx.fillRect(x + 8 - w / 2, GROUND_Y - h + k * (h / 6), w, h / 5); }
    }
  },
  crystal_cave(ctx, rng, m, n, layer) {
    if (layer === 'far') {
      fill(ctx, tone(m.far, n));
      for (let x = 0; x < BASE_W; x += 8) ctx.fillRect(x, 0, 8, 10 + rng() * 50);
      ridge(ctx, rng, { base: 170, amp: 30, step: 8, color: tone(m.far, n) });
      return;
    }
    for (let i = 0; i < 10; i += 1) {
      const x = Math.floor(rng() * BASE_W);
      const h = 20 + rng() * 40;
      fill(ctx, tone(m.accent, n)); ctx.fillRect(x, GROUND_Y - h, 6, h);
      fill(ctx, tone(shade(m.accent, 1.4), n)); ctx.fillRect(x + 1, GROUND_Y - h + 2, 2, h - 4);
      fill(ctx, tone(m.mid, n)); ctx.fillRect(x + 7, GROUND_Y - h * 0.6, 5, h * 0.6);
    }
  },
  lost_desert(ctx, rng, m, n, layer) {
    if (layer === 'far') {
      ridge(ctx, rng, { base: 170, amp: 20, step: 10, color: tone(m.far, n) });
      fill(ctx, tone(shade(m.far, 0.8), n));
      for (let p = 0; p < 2; p += 1) { const x = 80 + p * 220; for (let k = 0; k < 30; k += 1) ctx.fillRect(x - k * 1.6, 110 + k * 2, k * 3.2 + 2, 2); }
      return;
    }
    for (let i = 0; i < 6; i += 1) {
      const x = Math.floor(rng() * BASE_W);
      fill(ctx, tone(0x4d7c0f, n)); ctx.fillRect(x, GROUND_Y - 26, 5, 26); ctx.fillRect(x - 5, GROUND_Y - 18, 5, 3); ctx.fillRect(x - 5, GROUND_Y - 24, 3, 6); ctx.fillRect(x + 5, GROUND_Y - 14, 5, 3); ctx.fillRect(x + 8, GROUND_Y - 20, 3, 6);
    }
    ridge(ctx, rng, { base: GROUND_Y + 2, amp: 10, step: 12, color: tone(m.mid, n) });
  },
  ice_castle(ctx, rng, m, n, layer) {
    if (layer === 'far') {
      ridge(ctx, rng, { base: 160, amp: 50, step: 8, color: tone(m.far, n), jag: true });
      fill(ctx, tone(shade(m.mid, 0.8), n));
      const cx = 300;
      [[0, 60], [24, 90], [48, 70], [72, 50]].forEach(([dx, h]) => { ctx.fillRect(cx + dx, 170 - h, 18, h); ctx.fillRect(cx + dx + 4, 160 - h, 10, 10); });
      return;
    }
    for (let i = 0; i < 12; i += 1) {
      const x = Math.floor(rng() * BASE_W);
      const h = 16 + rng() * 30;
      fill(ctx, tone(m.mid, n));
      for (let k = 0; k < h; k += 2) ctx.fillRect(x - (h - k) / 6, GROUND_Y - k, (h - k) / 3 + 2, 2);
    }
  },
  lava_hell(ctx, rng, m, n, layer) {
    if (layer === 'far') {
      ridge(ctx, rng, { base: 165, amp: 40, step: 6, color: tone(m.far, n) });
      fill(ctx, tone(m.far, n));
      for (let k = 0; k < 60; k += 1) ctx.fillRect(220 - k * 1.5, 80 + k * 1.5, k * 3 + 10, 2);
      fill(ctx, tone(m.accent, n)); ctx.fillRect(222, 80, 16, 4); ctx.fillRect(228, 84, 4, 50);
      return;
    }
    for (let i = 0; i < 10; i += 1) {
      const x = Math.floor(rng() * BASE_W);
      const h = 12 + rng() * 24;
      fill(ctx, tone(m.mid, n)); ctx.fillRect(x, GROUND_Y - h, 14, h);
      fill(ctx, tone(m.accent, n)); ctx.fillRect(x + 3, GROUND_Y - h + 4, 2, h - 6);
    }
  },
};

function groundCanvas(m, n) {
  return layerCanvas((ctx) => {
    const rng = createRng(17);
    fill(ctx, tone(m.ground, n)); ctx.fillRect(0, 0, BASE_W, 60);
    fill(ctx, tone(shade(m.ground, 1.25), n)); ctx.fillRect(0, 0, BASE_W, 3);
    fill(ctx, tone(shade(m.ground, 0.75), n));
    for (let i = 0; i < 70; i += 1) ctx.fillRect(Math.floor(rng() * BASE_W), 6 + Math.floor(rng() * 50), 2 + Math.floor(rng() * 6), 2);
    if (m.id === 'lava_hell') { fill(ctx, tone(0xf97316, n)); for (let i = 0; i < 8; i += 1) ctx.fillRect(Math.floor(rng() * BASE_W), 20 + Math.floor(rng() * 30), 14, 2); }
  }, 60);
}

/**
 * Adds the backdrop to a scene. Returns { update(dt, speed), destroy }.
 * `speed` is in base pixels per second for the ground layer.
 */
export function createBackdrop(scene, { mapIndex, nightmare = false, quality = 'high' }) {
  const m = MAPS[mapIndex % MAPS.length];
  const key = (name) => `bg:${m.id}:${nightmare ? 'n' : 'd'}:${name}`;
  const objects = [];

  // Sky gradient
  const sky = scene.add.graphics();
  const [top, bottom] = m.sky.map((c) => tone(c, nightmare));
  for (let i = 0; i < 18; i += 1) {
    const t = i / 17;
    const col = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(top), Phaser.Display.Color.ValueToColor(bottom), 100, t * 100,
    );
    sky.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b));
    sky.fillRect(0, i * 15, BASE_W, 15);
  }
  if (nightmare) { sky.fillStyle(0x7f1d1d, 0.25); sky.fillRect(0, 0, BASE_W, BASE_H); sky.fillStyle(0xdc2626, 0.9); sky.fillCircle(400, 46, 16); sky.fillStyle(0x000000, 0.35); sky.fillCircle(394, 42, 15); }
  objects.push(sky);

  const tex = (name, drawFn, h) => {
    if (!scene.textures.exists(key(name))) scene.textures.addCanvas(key(name), drawFn ? layerCanvas(drawFn, h) : groundCanvas(m, nightmare));
    return key(name);
  };
  const far = scene.add.tileSprite(0, 0, BASE_W, BASE_H, tex('far', (ctx) => SCENERY[m.id](ctx, createRng(3), m, nightmare, 'far'))).setOrigin(0);
  const mid = scene.add.tileSprite(0, 0, BASE_W, BASE_H, tex('mid', (ctx) => SCENERY[m.id](ctx, createRng(5), m, nightmare, 'mid'))).setOrigin(0);
  const ground = scene.add.tileSprite(0, GROUND_Y, BASE_W, 60, tex('ground', null, 60)).setOrigin(0);
  objects.push(far, mid, ground);

  // Ambient particles (simple rectangles, no physics)
  const fxKind = nightmare ? 'motes' : m.fx;
  const count = quality === 'low' ? 14 : 46;
  const rng = createRng(99 + mapIndex);
  const fx = [];
  const fxColor = { leaves: [0x84cc16, 0xfacc15, 0xfde68a], sparkles: [0x67e8f9, 0xe879f9, 0xffffff], sand: [0xfde68a, 0xfbbf24], snow: [0xffffff, 0xe0f2fe], embers: [0xf97316, 0xfde047, 0xef4444], motes: [0xff2244, 0x9f1239, 0x7f1d1d] }[fxKind];
  for (let i = 0; i < count; i += 1) {
    const size = fxKind === 'snow' || fxKind === 'sand' ? (rng() < 0.3 ? 2 : 1) : 2;
    const r = scene.add.rectangle(rng() * BASE_W, rng() * BASE_H, size, size, fxColor[i % fxColor.length]).setOrigin(0);
    r.setData({ vx: 0, vy: 0, phase: rng() * 6.28, speed: 0.5 + rng() });
    fx.push(r);
  }
  objects.push(...fx);

  let fog = null;
  if (nightmare) {
    fog = scene.add.tileSprite(0, GROUND_Y - 40, BASE_W, 60, tex('fog', (ctx) => {
      const r = createRng(8);
      for (let i = 0; i < 40; i += 1) { ctx.fillStyle = `rgba(120,20,40,${0.08 + r() * 0.1})`; ctx.fillRect(r() * BASE_W, r() * 50, 30 + r() * 60, 6 + r() * 8); }
    }, 60)).setOrigin(0);
    objects.push(fog);
  }

  let time = 0;
  return {
    objects,
    update(dt, speed = 0) {
      time += dt;
      const s = speed * dt / 1000;
      far.tilePositionX += s * 0.15 + dt * 0.002;
      mid.tilePositionX += s * 0.45;
      ground.tilePositionX += s;
      if (fog) fog.tilePositionX += dt * 0.01 + s * 0.6;
      for (const p of fx) {
        const d = p.data.values;
        const k = d.speed * dt / 16.6;
        switch (fxKind) {
          case 'leaves': p.x += (0.3 + Math.sin(time / 600 + d.phase) * 0.4) * k - s * 0.6; p.y += 0.35 * k; break;
          case 'sparkles': p.setAlpha(0.5 + 0.5 * Math.sin(time / 300 + d.phase)); p.x -= s * 0.4; break;
          case 'sand': p.x -= (1.6 * k + s * 0.8); p.y += Math.sin(time / 400 + d.phase) * 0.2; break;
          case 'snow': p.y += 0.5 * k; p.x += Math.sin(time / 800 + d.phase) * 0.3 - s * 0.5; break;
          case 'embers': p.y -= 0.5 * k; p.x += Math.sin(time / 500 + d.phase) * 0.3 - s * 0.5; p.setAlpha(0.6 + 0.4 * Math.sin(time / 200 + d.phase)); break;
          case 'motes': p.y -= 0.2 * k; p.x -= 0.3 * k + s * 0.5; p.setAlpha(0.4 + 0.4 * Math.sin(time / 350 + d.phase)); break;
          default: break;
        }
        if (p.y > BASE_H) p.y = -2;
        if (p.y < -2) p.y = BASE_H;
        if (p.x < -2) p.x = BASE_W;
        if (p.x > BASE_W) p.x = -2;
      }
    },
    destroy() { objects.forEach((o) => o.destroy()); },
  };
}
