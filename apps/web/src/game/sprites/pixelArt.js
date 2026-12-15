// Procedural pixel art. Every hero and monster is drawn pixel by pixel on a tiny canvas
// with an automatic dark outline, then used both as a Phaser texture and as a React <img>.
import { getHeroDef, CLASS_INFO } from '@pwd/game-rules';
import { sheetFor, monsterSheetFor } from './sheets.js';

export const OUTLINE = 0x14101e;
export const HERO_SIZE = 20;
export const MONSTER_SIZE = 22;

export function shade(color, f) {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  const t = (c) => Math.max(0, Math.min(255, Math.round(f >= 1 ? c + (255 - c) * (f - 1) : c * f)));
  return (t(r) << 16) | (t(g) << 8) | t(b);
}

export const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

/** Tiny pixel canvas with drawing helpers. */
function makeCanvas(w, h) {
  const grid = Array.from({ length: h }, () => new Array(w).fill(null));
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const api = {
    w, h, grid,
    px(x, y, c) { if (inside(x, y)) grid[y][x] = c; },
    rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j += 1) for (let i = 0; i < rw; i += 1) api.px(x + i, y + j, c); },
    ellipse(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) api.px(x, y, c);
        }
      }
    },
    line(x0, y0, x1, y1, c) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i += 1) api.px(Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1)), c);
    },
    outline(c = OUTLINE) {
      const add = [];
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (grid[y][x] !== null) continue;
          if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy) && grid[y + dy][x + dx] !== null && grid[y + dy][x + dx] !== c)) add.push([x, y]);
        }
      }
      add.forEach(([x, y]) => { grid[y][x] = c; });
    },
    flip() { grid.forEach((row) => row.reverse()); },
    toCanvas() {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(w, h);
      grid.forEach((row, y) => row.forEach((c, x) => {
        if (c === null) return;
        const i = (y * w + x) * 4;
        img.data[i] = (c >> 16) & 255; img.data[i + 1] = (c >> 8) & 255; img.data[i + 2] = c & 255; img.data[i + 3] = 255;
      }));
      ctx.putImageData(img, 0, 0);
      return canvas;
    },
  };
  return api;
}

const SKIN = 0xf5c89a;
const EYE = 0x1b1530;
const METAL = 0xd1d5db;
const METAL_D = 0x6b7280;
const WOOD = 0x92400e;

// ---------------- Heroes (face right) ----------------

function drawHero(heroId, { silhouette = false } = {}) {
  const def = getHeroDef(heroId);
  const cls = def.class;
  const { body, accent, hair } = def.palette;
  const glow = def.palette.accent; // no elements in v3.0: the staff gem uses the hero's accent colour
  const c = makeCanvas(HERO_SIZE, HERO_SIZE);
  const bodyD = shade(body, 0.65);
  const legs = shade(body, 0.45);

  // Legs and boots
  c.rect(7, 15, 2, 3, legs); c.rect(10, 15, 2, 3, legs);
  c.rect(7, 17, 2, 1, 0x3f2a1d); c.rect(10, 17, 3, 1, 0x3f2a1d);
  // Torso
  const robe = cls === 'mage' || cls === 'healer';
  c.rect(6, 10, 7, robe ? 7 : 5, body);
  c.rect(6, 10, 1, robe ? 7 : 5, bodyD);
  c.rect(6, 13, 7, 1, accent);
  if (robe) c.rect(9, 10, 1, 7, accent);
  // Back arm, front arm
  c.rect(5, 10, 1, 4, bodyD); c.px(5, 14, SKIN);
  c.rect(13, 10, 1, 3, body); c.px(13, 13, SKIN);
  // Head
  c.rect(6, 4, 7, 6, SKIN);
  c.rect(6, 3, 7, 2, hair); c.rect(6, 4, 2, 4, hair);
  c.px(10, 6, EYE); c.px(12, 6, EYE); c.px(11, 8, shade(SKIN, 0.8));

  switch (cls) {
    case 'warrior':
      c.rect(6, 2, 7, 3, METAL); c.rect(6, 4, 1, 3, METAL_D); c.rect(8, 1, 3, 1, accent); c.px(9, 0, accent);
      c.rect(15, 3, 1, 9, METAL); c.px(16, 4, 0xffffff); c.rect(14, 12, 3, 1, accent); c.rect(15, 13, 1, 2, WOOD);
      break;
    case 'tank':
      c.rect(6, 2, 7, 5, METAL_D); c.rect(9, 6, 4, 1, EYE); c.rect(6, 2, 7, 1, METAL); c.px(9, 1, accent);
      c.rect(13, 8, 5, 8, accent); c.rect(14, 9, 3, 6, shade(accent, 1.3)); c.rect(15, 10, 1, 4, METAL);
      break;
    case 'archer':
      c.rect(6, 2, 7, 2, accent); c.px(5, 3, accent); c.line(4, 1, 6, 3, 0xfef3c7);
      c.line(15, 4, 17, 7, WOOD); c.rect(17, 7, 1, 6, WOOD); c.line(17, 13, 15, 16, WOOD); c.line(15, 5, 15, 15, 0xe5e7eb);
      c.rect(4, 9, 1, 5, WOOD); c.px(4, 8, 0xef4444);
      break;
    case 'mage':
      c.rect(5, 3, 9, 1, accent); c.rect(7, 1, 5, 2, accent); c.rect(8, 0, 3, 1, accent); c.px(11, 0, shade(accent, 0.7));
      c.rect(16, 5, 1, 13, WOOD); c.ellipse(16, 3, 1.6, 1.6, glow); c.px(16, 3, shade(glow, 1.6));
      break;
    case 'healer':
      c.rect(6, 1, 7, 1, 0xfde047); c.px(5, 2, 0xfde047); c.px(13, 2, 0xfde047);
      c.rect(16, 6, 1, 10, 0xfde047); c.rect(15, 4, 3, 1, accent); c.rect(16, 3, 1, 3, accent); c.px(16, 4, shade(glow, 1.5));
      break;
    case 'assassin':
      c.rect(6, 2, 7, 3, bodyD); c.rect(5, 3, 1, 5, bodyD); c.rect(9, 7, 4, 2, legs); c.px(10, 6, accent); c.px(12, 6, accent);
      c.line(14, 11, 16, 9, METAL); c.px(17, 8, 0xffffff); c.rect(3, 10, 2, 1, accent);
      break;
    default: break;
  }
  if (silhouette) c.grid.forEach((row, y) => row.forEach((v, x) => { if (v !== null) c.grid[y][x] = 0x2a2445; }));
  c.outline();
  return c;
}

// ---------------- Monsters (face left) ----------------

function drawMonster({ shape, color }, { kind = 'normal', nightmare = false } = {}) {
  const base = nightmare ? shade(color, 0.55) : color;
  const dark = shade(base, 0.6);
  const light = shade(base, 1.35);
  const eye = nightmare ? 0xff2244 : kind === 'normal' ? 0xffffff : 0xfde047;
  const c = makeCanvas(MONSTER_SIZE, MONSTER_SIZE);
  switch (shape) {
    case 'slime':
      c.ellipse(11, 15, 8, 5.5, base); c.rect(3, 17, 17, 3, base); c.rect(3, 19, 17, 1, dark);
      c.ellipse(12, 12, 3, 1.5, light); c.px(9, 10, 0xffffff);
      c.rect(6, 14, 2, 2, eye); c.rect(10, 14, 2, 2, eye); c.px(6, 15, EYE); c.px(10, 15, EYE);
      break;
    case 'beast':
      c.rect(7, 10, 11, 6, base); c.rect(7, 14, 11, 2, dark);
      c.rect(2, 8, 6, 5, base); c.rect(1, 11, 3, 2, light); c.px(3, 9, eye); c.px(1, 12, EYE);
      c.rect(3, 6, 2, 2, dark); c.rect(6, 6, 2, 2, dark);
      c.rect(8, 16, 2, 3, dark); c.rect(15, 16, 2, 3, dark); c.rect(11, 16, 2, 3, base);
      c.line(18, 10, 20, 7, base); c.rect(9, 9, 7, 1, light);
      break;
    case 'goblin':
      c.rect(7, 13, 2, 5, dark); c.rect(11, 13, 2, 5, dark);
      c.rect(6, 9, 8, 5, shade(base, 0.8)); c.rect(6, 12, 8, 1, 0x78350f);
      c.rect(6, 3, 8, 6, base); c.px(5, 4, base); c.px(4, 3, base); c.px(14, 4, base); c.px(15, 3, base);
      c.px(7, 5, eye); c.px(10, 5, eye); c.rect(7, 7, 4, 1, dark);
      c.line(4, 8, 2, 4, WOOD); c.rect(1, 2, 3, 3, shade(WOOD, 0.8)); c.rect(5, 9, 1, 3, base);
      break;
    case 'bat':
      c.ellipse(11, 11, 3.5, 4, base); c.ellipse(11, 12, 2, 2, light);
      for (let i = 0; i < 7; i += 1) { c.line(7 - i, 8 + Math.floor(i / 2), 7 - i, 12 - (i % 2), dark); c.line(15 + i, 8 + Math.floor(i / 2), 15 + i, 12 - (i % 2), dark); }
      c.px(9, 6, base); c.px(13, 6, base); c.px(10, 10, eye); c.px(12, 10, eye); c.px(11, 13, 0xffffff);
      break;
    case 'golem':
      c.rect(5, 6, 12, 10, base); c.rect(5, 14, 12, 2, dark); c.rect(7, 7, 5, 3, light);
      c.rect(7, 1, 7, 6, base); c.rect(8, 3, 2, 2, eye); c.rect(12, 3, 2, 2, eye); c.px(8, 4, nightmare ? 0x7f1d1d : EYE);
      c.rect(1, 7, 4, 9, dark); c.rect(17, 7, 4, 9, dark); c.rect(1, 15, 4, 2, base); c.rect(17, 15, 4, 2, base);
      c.rect(6, 16, 4, 4, dark); c.rect(12, 16, 4, 4, dark);
      break;
    default: break;
  }
  if (kind === 'boss') { c.rect(7, 0, 1, 2, 0xfde047); c.rect(10, 0, 1, 2, 0xfde047); c.rect(13, 0, 1, 2, 0xfde047); }
  if (kind === 'mini') { c.px(6, 1, 0xe5e7eb); c.px(15, 1, 0xe5e7eb); }
  if (nightmare) { c.px(2, 2, 0xff2244); c.px(19, 5, 0xff2244); }
  c.outline(nightmare ? 0x2a0010 : OUTLINE);
  return c;
}

// ---------------- Caches ----------------

const canvasCache = new Map();
const urlCache = new Map();

function cached(key, draw) {
  if (!canvasCache.has(key)) canvasCache.set(key, draw().toCanvas());
  return canvasCache.get(key);
}

export const heroKey = (heroId, silhouette = false) => `hero:${heroId}${silhouette ? ':sil' : ''}`;
export const monsterKey = (m) => `mon:${m.id}:${m.kind}:${m.nightmare ? 'n' : 'd'}`;

export const heroCanvas = (heroId, silhouette = false) => cached(heroKey(heroId, silhouette), () => drawHero(heroId, { silhouette }));
export const monsterCanvas = (m) => cached(monsterKey(m), () => drawMonster(m, m));

/** data: URL for React <img> (rendered with image-rendering: pixelated). */
export function heroImage(heroId, silhouette = false) {
  // Heroes with a hand-drawn sprite sheet use its portrait (main e3905d5).
  const sheet = sheetFor(heroId);
  if (sheet && !silhouette) return sheet.portrait;
  const key = heroKey(heroId, silhouette);
  if (!urlCache.has(key)) urlCache.set(key, heroCanvas(heroId, silhouette).toDataURL());
  return urlCache.get(key);
}
export function monsterImage(m) {
  // Monsters with a hand-drawn sheet use its portrait; Nightmare ones keep the dark procedural look.
  const sheet = monsterSheetFor(m.id);
  if (sheet && !m.nightmare) return sheet.portrait;
  const key = monsterKey(m);
  if (!urlCache.has(key)) urlCache.set(key, monsterCanvas(m).toDataURL());
  return urlCache.get(key);
}

/** Registers a texture in a Phaser scene once. */
export function ensureTexture(scene, key, canvasFn) {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvasFn());
  return key;
}

export const classRow = (heroId) => CLASS_INFO[getHeroDef(heroId).class].row;
