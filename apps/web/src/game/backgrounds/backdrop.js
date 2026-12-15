// Backdrop per map (Art Design v1): 4 parallax layers that each loop seamlessly, made by the art team with
// pixelcore (source in art/backdrops-parallax). Nightmare = the same layers tinted dark red + blood moon + fog.
//
//   layer   file size   y     rate (vs ground)
//   sky     640 × 150   0     0.05
//   far     960 × 150   0     0.25   (transparent)
//   mid    1280 × 170   0     0.55   (transparent)
//   ground  640 ×  90   150   1.0
//
// The scene scrolls only while the team walks on to the next wave (GDD v4.0 4.2): `update(dt, speed)` moves the
// world forward, never back. tilePositionX is rounded to whole pixels so nothing shimmers at x1 / x2 / x3.
import { MAPS } from '@pwd/game-rules';
import { createRng } from '@pwd/shared/utils';
import shadowForestSky from '../../assets/backdrops/layers/shadow_forest_sky.png';
import shadowForestFar from '../../assets/backdrops/layers/shadow_forest_far.png';
import shadowForestMid from '../../assets/backdrops/layers/shadow_forest_mid.png';
import shadowForestGround from '../../assets/backdrops/layers/shadow_forest_ground.png';
import crystalCaveSky from '../../assets/backdrops/layers/crystal_cave_sky.png';
import crystalCaveFar from '../../assets/backdrops/layers/crystal_cave_far.png';
import crystalCaveMid from '../../assets/backdrops/layers/crystal_cave_mid.png';
import crystalCaveGround from '../../assets/backdrops/layers/crystal_cave_ground.png';
import lostDesertSky from '../../assets/backdrops/layers/lost_desert_sky.png';
import lostDesertFar from '../../assets/backdrops/layers/lost_desert_far.png';
import lostDesertMid from '../../assets/backdrops/layers/lost_desert_mid.png';
import lostDesertGround from '../../assets/backdrops/layers/lost_desert_ground.png';
import iceCastleSky from '../../assets/backdrops/layers/ice_castle_sky.png';
import iceCastleFar from '../../assets/backdrops/layers/ice_castle_far.png';
import iceCastleMid from '../../assets/backdrops/layers/ice_castle_mid.png';
import iceCastleGround from '../../assets/backdrops/layers/ice_castle_ground.png';
import lavaHellSky from '../../assets/backdrops/layers/lava_hell_sky.png';
import lavaHellFar from '../../assets/backdrops/layers/lava_hell_far.png';
import lavaHellMid from '../../assets/backdrops/layers/lava_hell_mid.png';
import lavaHellGround from '../../assets/backdrops/layers/lava_hell_ground.png';

// Scene base size 640 × 240 (8:3), feet line y 150 (Art Design v1 3).
export const BASE_W = 640;
export const BASE_H = 240;
export const GROUND_Y = 150;

const LAYERS = [
  { name: 'sky', y: 0, rate: 0.05 },
  { name: 'far', y: 0, rate: 0.25 },
  { name: 'mid', y: 0, rate: 0.55 },
  { name: 'ground', y: GROUND_Y, rate: 1 },
];
// Parallax layers per map: assets/backdrops/layers/<mapId>_<layer>.png (add a map here too).
// Next.js static image imports are { src, width, height }.
const FILES = {
  'shadow_forest_sky': shadowForestSky,
  'shadow_forest_far': shadowForestFar,
  'shadow_forest_mid': shadowForestMid,
  'shadow_forest_ground': shadowForestGround,
  'crystal_cave_sky': crystalCaveSky,
  'crystal_cave_far': crystalCaveFar,
  'crystal_cave_mid': crystalCaveMid,
  'crystal_cave_ground': crystalCaveGround,
  'lost_desert_sky': lostDesertSky,
  'lost_desert_far': lostDesertFar,
  'lost_desert_mid': lostDesertMid,
  'lost_desert_ground': lostDesertGround,
  'ice_castle_sky': iceCastleSky,
  'ice_castle_far': iceCastleFar,
  'ice_castle_mid': iceCastleMid,
  'ice_castle_ground': iceCastleGround,
  'lava_hell_sky': lavaHellSky,
  'lava_hell_far': lavaHellFar,
  'lava_hell_mid': lavaHellMid,
  'lava_hell_ground': lavaHellGround,
};
const urlFor = (id, layer) => FILES[`${id}_${layer}`]?.src;
const layerKey = (id, layer) => `bg:${id}:${layer}`;

/** Queue every map's layers on a scene's loader; call from preload(). */
export function preloadBackdrops(scene) {
  for (const m of MAPS) {
    for (const { name } of LAYERS) {
      const url = urlFor(m.id, name);
      if (url && !scene.textures.exists(layerKey(m.id, name))) scene.load.image(layerKey(m.id, name), url);
    }
  }
}

/**
 * Adds the backdrop to a scene. Returns { update(dt, speed), worldX, destroy }.
 * `speed` is in base pixels per second for the ground layer (≥ 0: the world only moves forward).
 */
export function createBackdrop(scene, { mapIndex, nightmare = false, quality = 'high' }) {
  const m = MAPS[mapIndex % MAPS.length];
  const objects = [];
  const layers = LAYERS.map((l) => {
    const key = layerKey(m.id, l.name);
    const src = scene.textures.get(key).getSourceImage();
    const sprite = scene.add.tileSprite(0, l.y, BASE_W, src.height, key).setOrigin(0);
    if (nightmare) sprite.setTint(0x8c5a62);
    objects.push(sprite);
    return { ...l, sprite };
  });
  if (nightmare) {
    // The moon is its own object and does not scroll (Art Design v1 5.4).
    const moon = scene.add.graphics();
    moon.fillStyle(0x7f1d1d, 0.25); moon.fillRect(0, 0, BASE_W, BASE_H);
    moon.fillStyle(0xdc2626, 0.9); moon.fillCircle(560, 40, 15); moon.fillStyle(0x000000, 0.35); moon.fillCircle(554, 36, 14);
    objects.push(moon);
  }
  let worldX = 0;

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
    const fogKey = 'bg:fog';
    if (!scene.textures.exists(fogKey)) {
      const canvas = document.createElement('canvas');
      canvas.width = BASE_W; canvas.height = 60;
      const ctx = canvas.getContext('2d');
      const r = createRng(8);
      for (let i = 0; i < 40; i += 1) {
        ctx.fillStyle = `rgba(120,20,40,${0.08 + r() * 0.1})`;
        const x = r() * BASE_W; const y = r() * 50; const w = 30 + r() * 60; const h = 6 + r() * 8;
        ctx.fillRect(x, y, w, h); ctx.fillRect(x - BASE_W, y, w, h);
      }
      scene.textures.addCanvas(fogKey, canvas);
    }
    fog = scene.add.tileSprite(0, GROUND_Y - 40, BASE_W, 60, fogKey).setOrigin(0);
    objects.push(fog);
  }

  let time = 0;
  return {
    objects,
    get worldX() { return worldX; },
    update(dt, speed = 0) {
      time += dt;
      const s = Math.max(0, speed) * dt / 1000;
      worldX += s;
      for (const l of layers) l.sprite.tilePositionX = Math.round(worldX * l.rate);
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
