// Backdrop per Area (GDD 6.2: visual only, no combat effect).
// Each Area is one lit 480x270 still rendered with pixelcore (art/backdrops in this repo), shown 1:1 at the game's
// base size. A lit still does not tile, so the scene stays put; the ambient particles carry the walking motion.
import { AREAS as MAPS } from '@pwd/game-rules';
import { createRng } from '@pwd/shared/utils';
import shadowForest from '../../assets/backdrops/shadow_forest.png';
import crystalCave from '../../assets/backdrops/crystal_cave.png';
import lostDesert from '../../assets/backdrops/lost_desert.png';
import iceCastle from '../../assets/backdrops/ice_castle.png';
import lavaHell from '../../assets/backdrops/lava_hell.png';

export const BASE_W = 480;
export const BASE_H = 270;
export const GROUND_Y = 214;

const STILLS = { shadow_forest: shadowForest, crystal_cave: crystalCave, lost_desert: lostDesert, ice_castle: iceCastle, lava_hell: lavaHell };
const stillKey = (id) => `bg:still:${id}`;

/** Queue every Area still on a scene's loader; call from preload(). */
export function preloadBackdrops(scene) {
  for (const [id, url] of Object.entries(STILLS)) if (!scene.textures.exists(stillKey(id))) scene.load.image(stillKey(id), url);
}

/**
 * Adds the backdrop to a scene. Returns { update(dt, speed), destroy }.
 * `speed` is in base pixels per second for the ground layer.
 */
export function createBackdrop(scene, { mapIndex, nightmare = false, quality = 'high' }) {
  const m = MAPS[mapIndex % MAPS.length];
  const objects = [];

  const still = scene.add.image(0, 0, stillKey(m.id)).setOrigin(0);
  if (nightmare) still.setTint(0x8c5a62);
  objects.push(still);
  if (nightmare) {
    const moon = scene.add.graphics();
    moon.fillStyle(0x7f1d1d, 0.25); moon.fillRect(0, 0, BASE_W, BASE_H);
    moon.fillStyle(0xdc2626, 0.9); moon.fillCircle(400, 46, 16); moon.fillStyle(0x000000, 0.35); moon.fillCircle(394, 42, 15);
    objects.push(moon);
  }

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
        const x = r() * BASE_W, y = r() * 50, w = 30 + r() * 60, h = 6 + r() * 8;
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
    update(dt, speed = 0) {
      time += dt;
      const s = speed * dt / 1000;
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
