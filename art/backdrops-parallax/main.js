// @ts-check
// Pixel Wave Dungeon — parallax backdrop layers. One render = one layer of one area, at its own width + 64 px seam
// margin (DECISIONS.md). URL: ?area=forest|cave|desert|ice|lava&layer=sky|far|mid|ground
// Every feature is drawn at x, x − LW and x + LW, so shapes repeat with the layer width LW; noise-driven brushes are
// joined afterwards by the seam cross-fade (tools/split.py).
import { createApp, setFrame, withUrlEnv, bakeScene, layerStack, buildPalette, registerPalette, hexToLinear,
  Plate, ridgeline, scallopLine, crownBand, column, plateTexture, skyGradient, starField, cloudField, valueNoise, hash2,
} from './engine/pixelcore.js';

const Q = new URLSearchParams(globalThis.location?.search ?? '');
const AREA = Q.get('area') || 'forest', LAYER = Q.get('layer') || 'far';
const LW = /** @type {Record<string, number>} */ ({ sky: 640, far: 960, mid: 1280, ground: 640 })[LAYER];
const M = 64, W = LW + M, H = 240, FEET = 150;
setFrame(W, H);

/** @param {string} s */ const hx = (s) => parseInt(s.replace('#', ''), 16);
/** @param {string[]} a */ const T = (a) => a.map(hx);
/** draw f at x, x − LW, x + LW (the layer repeats every LW px) @param {number} x @param {(x: number) => void} f */
const rep = (x, f) => { f(x - LW); f(x); f(x + LW); };
/** a seeded random in 0..1 @param {number} i @param {number} k */
const rnd = (i, k) => hash2(i, k, 7 + AREA.length * 13);
/** filled triangle / polygon on a plate @param {Plate} P @param {number[]} pts @param {number} v */
const poly = (P, pts, v) => P.poly(pts, v);
/** evenly spread items with jitter over one period: n items @param {number} n @param {number} jit */
const spread = (n, jit, k = 1) => Array.from({ length: n }, (_, i) => Math.round(((i + 0.5 + (rnd(i, k) - 0.5) * jit) / n) * LW));
/** stars, a few clusters; returns nothing @param {any} S @param {number[]} cols @param {number} h */
/** 1 px stars (a few 2-tone crosses) as tones k, k+1, k+2 on a plate, thinning downward @param {Plate} P */
const stars = (P, k, h, d = 10) => {
  const n = Math.round((LW * h * d) / 10000);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd(i, 901) * LW), y = Math.floor(Math.pow(rnd(i, 902), 1.6) * h), b = rnd(i, 903);
    rep(x, (x) => { P.put(x, y, k + (b > 0.92 ? 2 : b > 0.6 ? 1 : 0)); if (b > 0.97) { P.put(x - 1, y, k); P.put(x + 1, y, k); P.put(x, y - 1, k); P.put(x, y + 1, k); } });
  }
};
/** make a plate repeat every LW px: cut at the column of [8, 56] where it best matches its copy LW to the right,
 *  take the copy left of the cut, then fill the margin [LW, W) from [0, M) @param {Plate} P */
const wrapPlate = (P) => {
  P.despeckle();
  const d = P.d; let best = 8, bm = Infinity;
  for (let x = 8; x <= 56; x++) { let m = 0; for (let y = 0; y < H; y++) if (d[y * W + x] !== d[y * W + x + LW]) m++; if (m < bm) { bm = m; best = x; } }
  for (let y = 0; y < H; y++) { for (let x = 0; x < best; x++) d[y * W + x] = d[y * W + x + LW]; for (let x = LW; x < W; x++) d[y * W + x] = d[y * W + x - LW]; }
  return P;
};

// ---------------------------------------------------------------- areas
/** @typedef {{ sky: number[], haze: string, skyPaint?: (P: Plate, k: number) => void, skyExtra?: number[], far: [number[], (P: Plate) => void, ((P: Plate) => void)?, number[]?],
 *   mid: [number[], (P: Plate) => void, ((P: Plate) => void)?, number[]?], ground: [number[], (P: Plate) => void, ((P: Plate) => void)?, number[]?],
 *   sun?: number, ambient?: number }} Area */

/** @type {Record<string, Area>} */
const AREAS = {
  // ------------------------------------------------------------ Shadow Forest: night, moonlit teal
  forest: {
    sky: T(['#0b1626', '#0f1d30', '#132439', '#172c42', '#1c344a', '#223d52', '#29475a', '#305163']),
    haze: '#3a6070',
    skyExtra: T(['#3d5a72', '#7f9ab0', '#d8e6f0']), skyPaint: (P, k) => stars(P, k, 110, 9),
    far: [T(['#1a3340', '#20404b', '#284d56', '#315a61']), (P) => {
      scallopLine(P, { base: 0.42, amp: 0.12, tone: 4, lit: 4, rMin: 12, rMax: 26, seed: 11, lightX: 0 });
      plateTexture(P, 4, 3, 14, { amount: 0.25, fx: 0.08, fy: 0.05 });
      for (const [i, x] of spread(16, 0.8, 2).entries()) rep(x, (x) => {                 // far pines
        const h = 46 + rnd(i, 3) * 40, b = 128;
        P.rect(x - 1, b - 10, 3, 30, 1);
        for (let k = 0; k < 4; k++) P.spire(x, b - k * h / 5, h / 2.6, 26 - k * 5, k % 2 ? 2 : 3);
      });
      scallopLine(P, { base: 0.7, amp: 0.05, tone: 2, lit: 3, rMin: 8, rMax: 18, seed: 12, lightX: 0 });
      scallopLine(P, { base: 0.86, amp: 0.04, tone: 1, lit: 2, rMin: 6, rMax: 12, seed: 13, lightX: 0 });
      P.rect(0, 140, W, 20, 1);
    }],
    mid: [T(['#121d24', '#1a2830', '#24343a', '#1f3a2e', '#2a4c38', '#38603f', '#4a7448']), (P) => {
      // trunks: tall, dark, bark streaks; crowns cut by the top edge; bushes at the foot
      for (const [i, x] of spread(6, 0.7, 4).entries()) rep(x, (x) => {
        const w = 12 + Math.round(rnd(i, 5) * 10);
        P.rect(x - w / 2, 0, w, FEET + 12, 2);
        P.rect(x - w / 2, 0, 3, FEET + 12, 1);                                   // shade side
        P.rect(x + w / 2 - 2, 0, 2, FEET + 12, 3);                               // moon side
        poly(P, [x - w / 2 - 6, FEET + 12, x - w / 2, FEET - 10, x - w / 2, FEET + 12], 1);   // root flare
        poly(P, [x + w / 2 + 6, FEET + 12, x + w / 2, FEET - 12, x + w / 2, FEET + 12], 2);
      });
      plateTexture(P, 2, 1, 21, { amount: 0.35, fx: 0.5, fy: 0.04 });
      crownBand(P, { edge: 52, depth: 40, tones: { under: 4, body: 4, cap: 5 }, size: 20, gaps: 0.1, seed: 24 });
      crownBand(P, { edge: 34, depth: 30, tones: { under: 4, body: 5, cap: 6 }, size: 16, gaps: 0.25, seed: 22 });
      plateTexture(P, 5, 4, 25, { amount: 0.3, fx: 0.12, fy: 0.08, y1: 40 });
      for (let i = 0; i < 22; i++) { const x = Math.round(rnd(i, 26) * LW), len = 16 + rnd(i, 27) * 50; rep(x, (x) => { for (let j = 0; j < len; j++) P.put(x + Math.round(Math.sin(j * 0.15 + i) * 1.2), 40 + j, j > len - 4 ? 6 : 4); }); }
      scallopLine(P, { base: (FEET + 4) / H, amp: 0.02, tone: 5, lit: 6, rMin: 6, rMax: 13, seed: 23, lightX: 0 });
      P.rect(0, FEET + 6, W, 20, 4);
    }],
    ground: [T(['#16241c', '#1d3024', '#243c2b', '#2d4a32', '#385a3a', '#476c44', '#5a8050']), (P) => {
      P.rect(0, FEET, W, H - FEET, 4);
      P.rect(0, FEET + 52, W, H, 3);
      P.rect(0, FEET + 74, W, H, 2);
      plateTexture(P, 4, 5, 31, { amount: 0.4, fx: 0.06, fy: 0.25 });
      plateTexture(P, 3, 4, 32, { amount: 0.35, fx: 0.06, fy: 0.25 });
      plateTexture(P, 2, 1, 33, { amount: 0.4, fx: 0.06, fy: 0.25 });
      P.rect(0, FEET, W, 2, 6);                                                  // lit grass lip
      for (let x = 0; x < LW; x += 3) if (rnd(x, 34) > 0.45) rep(x, (x) => P.spire(x, FEET + 1, 2 + Math.round(rnd(x, 35) * 4), 2, rnd(x, 36) > 0.5 ? 6 : 7));
    }],
    sun: 0.55, ambient: 0.75,
  },
  // ------------------------------------------------------------ Crystal Cave: violet dark, glowing crystals
  cave: {
    sky: T(['#0a0716', '#0e0a1d', '#120d24', '#17112c', '#1c1534', '#221a3c', '#281f44']),
    haze: '#3a2c5e',
    far: [T(['#1c1532', '#241c3e', '#2d244a', '#372d56']), (P) => {
      // ceiling with hanging rock, distant pillars, floor mounds
      const top = ridgeline(new Plate(W, 1), { base: 0, amp: 0, seed: 1 }); void top;
      for (let x = 0; x < W; x++) {
        const xx = x % LW, y = 18 + 14 * valueNoise(xx * 0.02, 0.5, 41) + 8 * valueNoise(xx * 0.07, 1.5, 42);
        P.vspan(x, 0, y, 2);
      }
      for (let i = 0; i < 26; i++) { const x = Math.round((i / 26) * LW + rnd(i, 43) * 20); rep(x, (x) => P.spike(x, 20, 10 + rnd(i, 44) * 28, 6 + rnd(i, 45) * 8, 2)); }
      for (const [i, x] of spread(5, 0.8, 46).entries()) rep(x, (x) => {
        const w = 26 + rnd(i, 47) * 30;
        for (let y = 0; y < 150; y++) { const k = w / 2 + 4 * valueNoise(y * 0.08, i, 48) - (y > 40 && y < 110 ? 5 : 0); P.hspan(x - k, x + k, y, 3); }
      });
      scallopLine(P, { base: 0.86, amp: 0.05, tone: 1, lit: 2, rMin: 10, rMax: 24, seed: 49, lightX: 0 });
      P.rect(0, 140, W, 20, 1);
    }, (G) => {
      for (const [i, x] of spread(4, 0.9, 50).entries()) rep(x, (x) => G.spire(x, 132, 10 + rnd(i, 51) * 10, 5, 1));
    }, T(['#5fb8d8'])],
    mid: [T(['#140f24', '#1d1632', '#271f40', '#30284c']), (P) => {
      for (const [i, x] of spread(3, 0.6, 60).entries()) rep(x, (x) => {
        const w = 44 + rnd(i, 61) * 26;
        for (let y = 0; y < FEET + 15; y++) {
          const pinch = y > 30 && y < 120 ? 10 * Math.sin(((y - 30) / 90) * Math.PI) : 0;
          const k = w / 2 - pinch + 5 * valueNoise(y * 0.06, i, 62);
          P.hspan(x - k, x + k, y, 2); P.hspan(x - k, x - k + 4, y, 1); P.hspan(x + k - 3, x + k, y, 3);
        }
      });
      plateTexture(P, 2, 1, 63, { amount: 0.3, fx: 0.08, fy: 0.03 });
      for (const [i, x] of spread(5, 0.8, 64).entries()) rep(x, (x) => {
        P.rect(x - 22, 0, 44, 14, 2);
        for (let k = 0; k < 6; k++) P.spike(x - 18 + k * 7 + rnd(i * 7 + k, 65) * 3, 12, 8 + rnd(i * 7 + k, 66) * (k === 2 || k === 3 ? 40 : 18), 6 + rnd(i * 7 + k, 67) * 4, k % 2 ? 1 : 2);
      });
      scallopLine(P, { base: (FEET + 2) / H, amp: 0.04, tone: 2, lit: 3, rMin: 8, rMax: 20, seed: 68, lightX: 0 });
      P.rect(0, FEET + 6, W, 20, 2);
    }, (G) => {
      // crystal clusters: tone 1 cyan body, 2 cyan light, 3 pink body, 4 pink light, 5 violet
      for (const [i, x] of spread(5, 0.6, 70).entries()) {
        const pink = i % 2 === 1, b = pink ? 3 : 1, l = pink ? 4 : 2, h = 26 + rnd(i, 71) * 26;
        rep(x, (x) => {
          G.spire(x, FEET + 4, h, 14, b); G.spire(x - 1, FEET + 4, h - 3, 5, l);
          G.spire(x - 11, FEET + 6, h * 0.55, 9, 5, -3); G.spire(x + 10, FEET + 6, h * 0.45, 8, b, 3);
        });
      }
    }, T(['#3fa8d0', '#8fe6f6', '#d65aa8', '#ff9ad6', '#8a63d6'])],
    ground: [T(['#120e22', '#181330', '#1e183a', '#252046', '#2e2852', '#3a3466']), (P) => {
      P.rect(0, FEET, W, H - FEET, 4);
      P.rect(0, FEET + 40, W, H, 3); P.rect(0, FEET + 70, W, H, 2);
      plateTexture(P, 4, 5, 81, { amount: 0.35, fx: 0.05, fy: 0.3 });
      plateTexture(P, 3, 2, 82, { amount: 0.35, fx: 0.05, fy: 0.3 });
      plateTexture(P, 2, 1, 83, { amount: 0.4, fx: 0.05, fy: 0.3 });
      P.rect(0, FEET, W, 1, 6);
    }, (G) => {
      for (let i = 0; i < 9; i++) { const x = Math.round(((i + rnd(i, 84)) / 9) * LW), y = FEET + 20 + rnd(i, 85) * 60; rep(x, (x) => G.spire(x, y, 3 + rnd(i, 86) * 3, 3, i % 3 ? 1 : 2)); }
    }, T(['#5fb8d8', '#e07ab8'])],
    sun: 0.35, ambient: 0.8,
  },
  // ------------------------------------------------------------ Lost Desert: warm late afternoon, one pyramid
  desert: {
    sky: T(['#4f7fb4', '#5c8bbb', '#6c98c0', '#80a6c2', '#97b2c0', '#b2bcb6', '#cfc2a4', '#e6c592', '#efc283']),
    haze: '#e2c39a',
    skyExtra: T(['#a9b8c8', '#d8dbd8', '#f6eee0']),
    skyPaint: (P, k) => cloudField(P, { top: 18, bottom: 70, cover: 0.35, cell: [110, 14], tones: { shade: k, body: k + 1, lit: k + 2 }, light: [0, -1], seed: 5 }),
    far: [T(['#b98a5c', '#c99a68', '#d8ab78', '#e6bd8c', '#8f6a4a', '#a37a55']), (P) => {
      ridgeline(P, { base: 0.5, amp: 0.08, tone: 3, lit: 4, freq: 0.006, seed: 91, period: LW, slope: 1 });
      // the pyramid, once per layer, away from the edges
      const px = Math.round(LW * 0.42), base = 132, hw = 74, ph = 70;
      poly(P, [px - hw, base, px, base - ph, px + 10, base], 4);
      poly(P, [px, base - ph, px + hw, base, px + 10, base], 6);
      for (let y = base - ph + 7; y < base; y += 7) for (let x = px - hw; x <= px + hw; x++) { const v = P.get(x, y); if (v === 4) P.put(x, y, 3); else if (v === 6) P.put(x, y, 5); }
      ridgeline(P, { base: 0.57, amp: 0.05, tone: 2, lit: 3, freq: 0.008, seed: 92, period: LW, slope: 1 });
      P.rect(0, 140, W, 20, 2);
    }],
    mid: [T(['#7a5638', '#946a45', '#ad8053', '#c49862', '#d8b07a']), (P) => {
      // broken sandstone columns in two groups, a fallen block, rock outcrops
      for (const [i, x] of [[0, 210], [1, 236], [2, 700], [3, 732], [4, 760], [5, 1080]]) rep(x, (x) => {
        column(P, { x, w: 14, top: 40 + rnd(i, 101) * 40, bottom: FEET + 10, tone: 3, seed: 100 + i, seam: 2, drum: 12, base: 6, capital: 6, broken: i % 2 === 0 });
        for (let y = 0; y < FEET + 10; y++) P.tspan(x - 7, x - 5, y, 2);
      });
      plateTexture(P, 3, 2, 102, { amount: 0.3, fx: 0.3, fy: 0.05 });
      for (const x of [470, 990]) rep(x, (x) => { poly(P, [x - 40, FEET + 10, x - 26, FEET - 22, x + 4, FEET - 30, x + 30, FEET - 12, x + 44, FEET + 10], 2); poly(P, [x - 26, FEET - 22, x + 4, FEET - 30, x - 2, FEET - 18], 4); });
      rep(560, (x) => { P.rect(x, FEET - 10, 40, 14, 3); P.rect(x, FEET - 10, 40, 2, 5); });
      ridgeline(P, { base: (FEET + 3) / H, amp: 0.02, tone: 4, lit: 5, seed: 103, period: LW });
      P.rect(0, FEET + 6, W, 20, 4);
    }],
    ground: [T(['#a8784a', '#b88956', '#c99a63', '#d6a970', '#e2b980', '#edc994']), (P) => {
      P.rect(0, FEET, W, H - FEET, 4);
      P.rect(0, FEET + 50, W, H, 3); P.rect(0, FEET + 74, W, H, 2);
      plateTexture(P, 4, 5, 111, { amount: 0.4, fx: 0.03, fy: 0.35 });
      plateTexture(P, 3, 2, 112, { amount: 0.35, fx: 0.03, fy: 0.35 });
      plateTexture(P, 2, 1, 113, { amount: 0.35, fx: 0.03, fy: 0.35 });
      P.rect(0, FEET, W, 1, 6);
    }],
    sun: 0.9, ambient: 0.8,
  },
  // ------------------------------------------------------------ Ice Castle: cold twilight, one castle
  ice: {
    sky: T(['#141c3c', '#192447', '#1f2d52', '#27385e', '#31456a', '#3d5476', '#4c6482', '#5d758e', '#70879a']),
    haze: '#8aa2bc',
    skyExtra: T(['#4a5a80', '#9aa8cc', '#eef2ff']), skyPaint: (P, k) => stars(P, k, 90, 8),
    far: [T(['#4a5e7e', '#58708e', '#6a84a0', '#8ea8c2', '#c2d4e6', '#2e3a58', '#3a4868', '#f0c870']), (P) => {
      const top = ridgeline(P, { base: 0.5, amp: 0.3, tone: 2, lit: 3, ridge: 0.8, freq: 0.006, seed: 121, period: LW, slope: 2 });
      for (let x = 0; x < W; x++) for (let y = top[x]; y < top[x] + 6 + 6 * valueNoise((x % LW) * 0.1, 0, 122); y++) if (P.get(x, y)) P.put(x, y, 5);
      ridgeline(P, { base: 0.8, amp: 0.08, tone: 1, lit: 4, freq: 0.01, seed: 123, period: LW });
      // the castle, once: keep, towers, spires, a few lit windows (tone 8)
      const cx = Math.round(LW * 0.55), g = 128;
      P.rect(cx - 40, g - 40, 80, 40, 6);
      for (const [dx, w, h] of [[-46, 14, 64], [32, 14, 58], [-8, 18, 82]]) {
        P.rect(cx + dx, g - h, w, h, 7);
        for (let k = 0; k < w; k += 4) P.rect(cx + dx + k, g - h - 3, 2, 3, 7);
        P.spire(cx + dx + w / 2 - 0.5, g - h, 16, w + 2, 6);
      }
      for (let k = -36; k < 36; k += 5) P.rect(cx + k, g - 44, 3, 4, 6);
      for (const [dx, dy] of [[-41, 30], [-2, 58], [37, 34], [-20, 20], [12, 22]]) P.rect(cx + dx, g - dy, 2, 3, 8);
      P.rect(0, 140, W, 20, 1);
    }],
    mid: [T(['#2b4060', '#365276', '#466890', '#6c90b4', '#a8c8e0', '#e4f0fa']), (P) => {
      // snowy pines and ice spikes
      for (const [i, x] of spread(9, 0.7, 130).entries()) rep(x, (x) => {
        const h = 60 + rnd(i, 131) * 50;
        if (i % 3 === 2) { P.spire(x, FEET + 8, h * 0.8, 20, 3); P.spire(x - 3, FEET + 8, h * 0.75, 7, 5); P.spire(x + 12, FEET + 8, h * 0.4, 10, 4); return; }
        P.rect(x - 2, FEET - 14, 4, 22, 1);
        for (let k = 0; k < 4; k++) {
          const y = FEET - 10 - k * (h / 5), w = 34 - k * 7;
          P.spire(x, y, h / 3, w, 2); P.spire(x - 1, y - 2, h / 3 - 3, w * 0.6, 3);
          P.hspan(x - w / 2 + 2, x - 2, y - 1, 6); P.hspan(x + 2, x + w / 2 - 3, y - 2, 5);
        }
      });
      ridgeline(P, { base: (FEET + 2) / H, amp: 0.025, tone: 5, lit: 6, seed: 132, period: LW });
      P.rect(0, FEET + 6, W, 20, 5);
    }],
    ground: [T(['#5a7698', '#7290b0', '#8eaac6', '#a8c2d8', '#c4d8e8', '#e2eef8']), (P) => {
      P.rect(0, FEET, W, H - FEET, 4);
      P.rect(0, FEET + 50, W, H, 3); P.rect(0, FEET + 74, W, H, 2);
      plateTexture(P, 4, 5, 141, { amount: 0.4, fx: 0.03, fy: 0.3 });
      plateTexture(P, 3, 2, 142, { amount: 0.35, fx: 0.03, fy: 0.3 });
      plateTexture(P, 2, 1, 143, { amount: 0.3, fx: 0.03, fy: 0.3 });
      P.rect(0, FEET, W, 1, 6);
    }],
    sun: 0.6, ambient: 0.8,
  },
  // ------------------------------------------------------------ Lava Hell: red-black, glowing cracks
  lava: {
    sky: T(['#0c0406', '#130508', '#1c070a', '#26090b', '#330c0c', '#43110d', '#58180e', '#702210']),
    haze: '#6a2414',
    skyExtra: T(['#1a0808', '#2a0d0c', '#4a1a10']),
    skyPaint: (P, k) => cloudField(P, { top: 10, bottom: 80, cover: 0.4, cell: [130, 16], tones: { shade: k, body: k + 1, lit: k + 2 }, light: [0, 1], seed: 9 }),
    far: [T(['#1a0a0a', '#24100e', '#301612', '#3c1c16']), (P) => {
      const top = ridgeline(P, { base: 0.55, amp: 0.32, tone: 2, lit: 3, ridge: 0.9, freq: 0.007, seed: 151, period: LW, slope: 3 });
      void top;
      const vx = Math.round(LW * 0.6);                                           // the volcano, once
      poly(P, [vx - 110, 150, vx - 18, 34, vx + 18, 34, vx + 120, 150], 1);
      poly(P, [vx + 18, 34, vx + 120, 150, vx + 30, 150], 2);
      ridgeline(P, { base: 0.84, amp: 0.06, tone: 1, lit: 2, freq: 0.01, seed: 152, period: LW });
      P.rect(0, 144, W, 20, 1);
    }, (G) => {
      const vx = Math.round(LW * 0.6);
      for (let k = -15; k <= 15; k++) G.put(vx + k, 34 - Math.round(1.5 * Math.cos(k * 0.2)), Math.abs(k) < 9 ? 2 : 1);
      for (const [dx, len] of [[-6, 50], [8, 70], [-14, 34]]) for (let j = 0; j < len; j++) G.put(vx + dx + Math.round(Math.sin(j * 0.2) * 2 + j * dx * 0.04), 35 + j, 1);
    }, T(['#e0501a', '#ffb040'])],
    mid: [T(['#0e0606', '#180a09', '#24100d', '#321812']), (P) => {
      for (const [i, x] of spread(9, 0.7, 160).entries()) rep(x, (x) => {
        const h = 70 + rnd(i, 161) * 80, w = 24 + rnd(i, 162) * 22;
        P.spire(x, FEET + 10, h, w, 2, (rnd(i, 163) - 0.5) * 16);
        P.spire(x + w * 0.3, FEET + 10, h * 0.55, w * 0.6, 1, 4);
        P.spire(x - 2, FEET + 10, h - 6, w * 0.3, 3, (rnd(i, 163) - 0.5) * 16);
      });
      ridgeline(P, { base: (FEET + 1) / H, amp: 0.03, tone: 1, lit: 2, seed: 164, period: LW, slope: 2 });
      P.rect(0, FEET + 6, W, 20, 1);
    }, (G) => {
      for (let i = 0; i < 18; i++) { const x = Math.round(((i + rnd(i, 165)) / 18) * LW); rep(x, (x) => G.rect(x, FEET - 2 - rnd(i, 166) * 4, 2 + rnd(i, 167) * 3, 1, 1)); }
    }, T(['#ff7a20'])],
    ground: [T(['#160909', '#1e0c0b', '#28110e', '#331712', '#3f1d16', '#50261a']), (P) => {
      P.rect(0, FEET, W, H - FEET, 4);
      P.rect(0, FEET + 46, W, H, 3); P.rect(0, FEET + 72, W, H, 2);
      plateTexture(P, 4, 5, 171, { amount: 0.4, fx: 0.06, fy: 0.25 });
      plateTexture(P, 3, 2, 172, { amount: 0.35, fx: 0.06, fy: 0.25 });
      plateTexture(P, 2, 1, 173, { amount: 0.35, fx: 0.06, fy: 0.25 });
      P.rect(0, FEET, W, 1, 6);
    }, (G) => {
      // lava cracks: 2-3 px meanders, a few branches, kept off the top 8 rows
      for (let i = 0; i < 7; i++) {
        const x0 = Math.round(((i + rnd(i, 174)) / 7) * LW), y0 = FEET + 18 + rnd(i, 175) * 50, len = 30 + rnd(i, 176) * 50;
        rep(x0, (x0) => { let y = y0; for (let j = 0; j < len; j++) { y += (valueNoise(j * 0.08, i, 177) - 0.5) * 1.2; const w = j < 4 || j > len - 4 ? 1 : 2; G.put(x0 + j, y, 1); if (w > 1) { G.put(x0 + j, y + 1, 1); if (j > 8 && j < len - 8) G.put(x0 + j, y, 2); } } });
      }
    }, T(['#e0501a', '#ffb040'])],
    sun: 0.4, ambient: 0.75,
  },
};

const A = AREAS[AREA];
if (!A || !LW) throw new Error(`unknown area/layer ${AREA}/${LAYER}`);

const stack = layerStack({ planes: 2, near: 0, sky: true, haze: { color: hx(A.haze), from: 0.12, to: 0.35 } });
const LAYER_OF = /** @type {Record<string, string>} */ ({ far: 'bg2', mid: 'bg1', ground: 'surface' });
const job = LAYER === 'sky' ? null : A[/** @type {'far'|'mid'|'ground'} */ (LAYER)];
const colors = [...A.sky, ...(job ? job[0] : []), ...(job && job[3] ? job[3] : []),
  ...(A.skyPaint ? [] : []), 0x000000];
// every colour of every brush of this area, so the snap keeps them (sky paints add their own)
for (const k of ['far', 'mid', 'ground']) { const j = /** @type {any} */ (A)[k]; colors.push(...j[0], ...(j[3] || [])); }
colors.push(...(A.skyExtra || []));
registerPalette('area', buildPalette({ colors: [...new Set(colors)] }));

const STAGES = [
  { name: 'sky', paint(/** @type {any} */ ctx) {
    const P = new Plate(W, H), n = A.sky.length;
    skyGradient(P, 0, 0, W, H, A.sky.map((_, i) => i + 1), { seam: 4, warp: 5, curve: 1.15, seed: 2 });
    if (A.skyPaint) A.skyPaint(P, n + 1);
    wrapPlate(P).flush(ctx.layers.sky, [...A.sky, ...(A.skyExtra || [])], { despeckle: false });
  } },
];
if (job) STAGES.push({ name: LAYER, paint(/** @type {any} */ ctx) {
  const L = ctx.layers[LAYER_OF[LAYER]];
  const P = new Plate(W, H); job[1](P); wrapPlate(P).flush(L, job[0], { despeckle: false });
  if (job[2] && job[3]) { const G = new Plate(W, H); job[2](G); wrapPlate(G); L.brush({ emis: 120 }); G.flush(L, job[3], { despeckle: false }); L.brush({ emis: 0 }); }
} });

const sunI = A.sun ?? 0.6, amb = A.ambient ?? 0.75;
const ENV = withUrlEnv(stack.apply({
  palette: 'area',
  sun: { dir: [0, 1], color: [1, 1, 1], intensity: sunI, face: 1 },
  ambient: { near: [amb, amb, amb], far: [amb, amb, amb] },
  bloom: { halo: 0, intensity: 1.2 },
  grade: { dither: 0, ditherFar: 0 },
}));

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ layers: stack.layers, stages: STAGES, view: [W, H], size: [W, H], seed: 1 });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('area');
    app.setLayers(baked);
  },
  render() {},
  inspect: () => ({ area: AREA, layer: LAYER, W, H }),
});

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), width: W, height: H,
  seed: 1, rendererOptions: { depth: stack.depth, nopasses: 'gi,shafts' }, scenes: { main: scene }, initial: 'main' });
app.start();
void hexToLinear;
