// Briefs for the five Area backdrops (words only). Fractions of the 480×270 frame.
// The play ground band (y .79–1) is where 32 px heroes and monsters stand: keep it calm and mid-dark.
// node briefs.mjs  → briefs/<area>.json, then refkit.mjs plan --brief briefs/<area>.json --out plans/<area>.json
import { writeFileSync, mkdirSync } from 'node:fs';

const SIZE = [480, 270];
const GROUND = (tone, pattern, cell = 0.03) => ({
  id: 'ground', plane: 'play', box: [0, 0.79, 1, 0.21], tone,
  form: { kind: 'plane', pitch: 70, horizon: 0.5 }, pattern: { kind: pattern, cell }, cast: 'none',
});
const group = (prefix, list, base) => list.map((b, i) => ({ id: `${prefix}${i + 1}`, group: prefix, ...base, ...(Array.isArray(b) ? { box: b } : b) }));

const briefs = {
  shadow_forest: {
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.66], tone: '#3c6478', form: 'flat' },
      { id: 'moon', plane: 'sky', box: [0.265, 0.1, 0.06, 0.107], kind: 'ellipse', tone: '#eaf2d8', form: 'flat', role: 'light', emis: 105 },
      { id: 'understory', plane: 'far', box: [0, 0.58, 1, 0.22], tone: '#24423f', form: 'relief', pattern: 'none' },
      ...group('crown', [[-0.05, 0.4, 0.2, 0.3], [0.1, 0.33, 0.16, 0.34], [0.22, 0.44, 0.14, 0.24], [0.33, 0.3, 0.22, 0.4], [0.52, 0.42, 0.12, 0.26],
        [0.6, 0.34, 0.18, 0.36], [0.75, 0.46, 0.1, 0.2], [0.82, 0.32, 0.24, 0.42]],
        { plane: 'far', kind: 'ellipse', tone: '#2a4a48', form: { kind: 'round', of: 'dome' }, pattern: { kind: 'clumps', cell: 0.06 }, edge: { kind: 'scallop', amp: 0.02, cell: 0.05 } }),
      ...group('trunk', [[0.03, 0.12, 0.07, 0.68], [0.49, 0.08, 0.055, 0.72], [0.69, 0.22, 0.045, 0.58], [0.9, 0.1, 0.075, 0.7]],
        { plane: 'mid', tone: '#4a3630', form: { kind: 'round', of: 'cylinder' }, pattern: 'streaks' }),
      ...group('canopy', [{ box: [-0.06, -0.04, 0.3, 0.3] }, { box: [0.36, -0.06, 0.32, 0.26] }, { box: [0.78, -0.04, 0.3, 0.3] }],
        { plane: 'mid', kind: 'ellipse', tone: '#24502f', form: 'relief', pattern: 'clumps', edge: { kind: 'scallop', amp: 0.025, cell: 0.06 } }),
      ...group('bush', [[0.1, 0.71, 0.2, 0.1], [0.55, 0.72, 0.26, 0.09]],
        { plane: 'mid', kind: 'ellipse', tone: '#2f5f34', form: 'relief', pattern: 'clumps', edge: { kind: 'scallop', amp: 0.015, cell: 0.04 } }),
      ...group('shroom', [[0.16, 0.755, 0.018, 0.035], [0.64, 0.765, 0.016, 0.03]],
        { plane: 'mid', kind: 'ellipse', tone: '#8ff0ff', form: 'flat', role: 'light', emis: 110, cast: 'none' }),
      GROUND('#36532f', 'grain', 0.03),
    ],
    light: {
      key: { azimuth: 140, elevation: 35, behind: true, color: '#c4d8ff', intensity: 1.17 },
      fill: { near: 0.28, far: 0.40 }, haze: { color: '#41697a', from: 0.2, to: 0.6 },
      lamps: [{ x: 0.17, y: 0.77, plane: 'mid', color: '#7fe8ff', radius: 0.16 }, { x: 0.65, y: 0.78, plane: 'mid', color: '#7fe8ff', radius: 0.14 }],
    },
    regions: [{ name: 'trunks', box: [0.49, 0.08, 0.055, 0.72], shape: 'trunk2' }, { name: 'ground', box: [0, 0.79, 1, 0.21], shape: 'ground' }],
  },

  crystal_cave: {
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.8], tone: '#2c2244', form: 'flat' },
      ...group('pillar', [[0.14, 0, 0.14, 0.8], [0.6, 0, 0.16, 0.8]],
        { plane: 'far', tone: '#3e3060', form: { kind: 'round', of: 'cylinder', ridged: { along: 'u', period: 0.05, profile: 'round' } }, pattern: 'streaks', edge: { kind: 'chip', amp: 0.02, cell: 0.05 } }),
      { id: 'ceiling', plane: 'mid', outline: [[0, 0], [1, 0], [1, 0.12], [0.93, 0.2], [0.86, 0.11], [0.74, 0.26], [0.64, 0.1], [0.5, 0.17], [0.38, 0.09], [0.27, 0.3], [0.18, 0.1], [0.08, 0.22], [0, 0.12]],
        tone: '#33284c', form: 'relief', pattern: 'cells', edge: { kind: 'chip', amp: 0.015, cell: 0.04 } },
      ...group('mound', [{ outline: [[0, 0.62], [0.12, 0.56], [0.3, 0.66], [0.3, 0.8], [0, 0.8]] }, { outline: [[0.66, 0.68], [0.82, 0.58], [1, 0.6], [1, 0.8], [0.66, 0.8]] }],
        { plane: 'mid', tone: '#3a2e52', form: 'relief', pattern: 'cells', edge: { kind: 'chip', amp: 0.015, cell: 0.04 } }),
      ...group('crystal', [
        { outline: [[0.04, 0.8], [0.06, 0.6], [0.085, 0.52], [0.1, 0.62], [0.12, 0.8]], tone: '#6fe6ff' },
        { outline: [[0.1, 0.8], [0.13, 0.66], [0.15, 0.71], [0.16, 0.8]], tone: '#b88cff' },
        { outline: [[0.82, 0.8], [0.85, 0.56], [0.88, 0.47], [0.9, 0.58], [0.93, 0.8]], tone: '#ff8ae8' },
        { outline: [[0.76, 0.8], [0.785, 0.66], [0.8, 0.8]], tone: '#6fe6ff' },
        { outline: [[0.42, 0.8], [0.44, 0.71], [0.46, 0.66], [0.48, 0.8]], tone: '#9ff4ff' },
      ], { plane: 'mid', form: 'flat', role: 'light', emis: 100, cast: 'none' }),
      GROUND('#3a3150', 'marks', 0.04),
    ],
    light: {
      key: { azimuth: 90, elevation: 40, behind: false, color: '#9c90ff', intensity: 0.65 },
      fill: { near: 0.22, far: 0.34 }, haze: { color: '#4b3c72', from: 0.25, to: 0.6 },
      lamps: [
        { x: 0.08, y: 0.66, plane: 'mid', color: '#6fe6ff', radius: 0.3 },
        { x: 0.87, y: 0.62, plane: 'mid', color: '#ff8ae8', radius: 0.3 },
        { x: 0.45, y: 0.72, plane: 'mid', color: '#9ff4ff', radius: 0.2 },
      ],
    },
    regions: [{ name: 'crystals-left', box: [0.04, 0.52, 0.12, 0.28], shape: 'crystal1' }, { name: 'ground', box: [0, 0.79, 1, 0.21], shape: 'ground' }],
  },

  lost_desert: {
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.62], tone: '#86b6d6', form: 'flat' },
      { id: 'sun', plane: 'sky', box: [0.6, 0.07, 0.07, 0.124], kind: 'ellipse', tone: '#fff4c8', form: 'flat', role: 'light', emis: 120 },
      { id: 'pyramid', plane: 'far', outline: [[0.06, 0.6], [0.2, 0.3], [0.34, 0.6]], tone: '#cfa070', form: 'relief', pattern: 'courses' },
      { id: 'mesa', plane: 'far', outline: [[0.52, 0.6], [0.56, 0.4], [0.62, 0.38], [0.78, 0.4], [0.84, 0.6]], tone: '#c48c60', form: 'relief', pattern: 'courses', edge: { kind: 'chip', amp: 0.01, cell: 0.04 } },
      { id: 'fardunes', plane: 'far', outline: [[0, 0.56], [0.22, 0.52], [0.45, 0.58], [0.7, 0.53], [1, 0.57], [1, 0.72], [0, 0.72]], tone: '#dcae70', form: { kind: 'round', of: 'dome' }, pattern: 'streaks', edge: { kind: 'wobble', amp: 0.01, cell: 0.08 } },
      { id: 'dunes', plane: 'mid', outline: [[0, 0.7], [0.2, 0.63], [0.45, 0.71], [0.72, 0.64], [1, 0.69], [1, 0.82], [0, 0.82]], tone: '#cf9650', form: 'relief', pattern: 'streaks', edge: { kind: 'wobble', amp: 0.01, cell: 0.08 } },
      ...group('ruin', [[0.05, 0.42, 0.045, 0.38], [0.13, 0.54, 0.045, 0.26], [0.9, 0.46, 0.045, 0.34]],
        { plane: 'mid', tone: '#b8875a', form: { kind: 'round', of: 'cylinder' }, pattern: 'courses', edge: { kind: 'chip', amp: 0.01, cell: 0.03 } }),
      GROUND('#b98048', 'streaks', 0.035),
    ],
    light: {
      key: { azimuth: 50, elevation: 60, behind: false, color: '#fff0d4', intensity: 1.0 },
      fill: { near: 0.27, far: 0.42 }, haze: { color: '#e6c79a', from: 0.2, to: 0.65 },
      lamps: [],
    },
    regions: [{ name: 'pyramid', box: [0.06, 0.3, 0.28, 0.3], shape: 'pyramid' }, { name: 'ground', box: [0, 0.79, 1, 0.21], shape: 'ground' }],
  },

  ice_castle: {
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.62], tone: '#6c8ec4', form: 'flat' },
      { id: 'peaks', plane: 'far', outline: [[0, 0.58], [0.08, 0.36], [0.14, 0.46], [0.24, 0.26], [0.33, 0.44], [0.42, 0.32], [0.5, 0.5], [0.6, 0.3], [0.7, 0.44], [0.8, 0.28], [0.9, 0.42], [1, 0.34], [1, 0.72], [0, 0.72]],
        tone: '#9cb6da', form: 'relief', pattern: 'none', edge: { kind: 'chip', amp: 0.015, cell: 0.04 } },
      { id: 'wall', plane: 'mid', box: [0.55, 0.46, 0.33, 0.34], tone: '#a6c2e2', form: 'flat', pattern: 'courses' },
      ...group('tower', [[0.54, 0.26, 0.07, 0.54], [0.66, 0.32, 0.1, 0.48], [0.82, 0.2, 0.07, 0.6]],
        { plane: 'mid', tone: '#b2cce8', form: { kind: 'round', of: 'cylinder' }, pattern: 'courses' }),
      ...group('spire', [{ outline: [[0.535, 0.26], [0.575, 0.12], [0.615, 0.26]] }, { outline: [[0.655, 0.32], [0.71, 0.17], [0.765, 0.32]] }, { outline: [[0.815, 0.2], [0.855, 0.05], [0.895, 0.2]] }],
        { plane: 'mid', tone: '#5f7fb8', form: 'relief' }),
      { id: 'window', plane: 'mid', box: [0.7, 0.48, 0.022, 0.05], tone: '#ffd08a', form: 'flat', role: 'light', emis: 110, cast: 'none' },
      ...group('shard', [
        { outline: [[0.02, 0.8], [0.05, 0.56], [0.08, 0.8]] }, { outline: [[0.07, 0.8], [0.11, 0.62], [0.14, 0.8]] }, { outline: [[0.2, 0.8], [0.225, 0.68], [0.25, 0.8]] },
      ], { plane: 'mid', tone: '#c6e2fa', form: 'relief', pattern: 'cells' }),
      GROUND('#9db6d4', 'streaks', 0.05),
    ],
    light: {
      key: { azimuth: 45, elevation: 45, behind: false, color: '#e4eeff', intensity: 0.95 },
      fill: { near: 0.27, far: 0.42 }, haze: { color: '#a9c1e2', from: 0.2, to: 0.6 },
      lamps: [{ x: 0.711, y: 0.505, plane: 'mid', color: '#ffc070', radius: 0.12 }],
    },
    regions: [{ name: 'castle', box: [0.54, 0.2, 0.35, 0.6], shape: 'wall' }, { name: 'ground', box: [0, 0.79, 1, 0.21], shape: 'ground' }],
  },

  lava_hell: {
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.64], tone: '#6a2020', form: 'flat' },
      { id: 'ridge', plane: 'far', outline: [[0, 0.6], [0.12, 0.48], [0.22, 0.56], [0.78, 0.55], [0.88, 0.46], [1, 0.55], [1, 0.74], [0, 0.74]],
        tone: '#3a2222', form: { kind: 'round', of: 'dome' }, pattern: 'none', edge: { kind: 'chip', amp: 0.015, cell: 0.04 } },
      { id: 'volcano', plane: 'mid', outline: [[0.24, 0.66], [0.41, 0.24], [0.5, 0.24], [0.68, 0.66]], tone: '#40262a', form: 'relief', pattern: 'streaks' },
      { id: 'lavafall', plane: 'mid', outline: [[0.452, 0.25], [0.466, 0.25], [0.474, 0.38], [0.49, 0.52], [0.505, 0.66], [0.47, 0.66], [0.462, 0.52], [0.452, 0.4], [0.447, 0.32]], tone: '#ff7a1c', form: 'flat', role: 'light', emis: 110, cast: 'none' },
      { id: 'crater', plane: 'mid', box: [0.425, 0.228, 0.08, 0.03], kind: 'ellipse', tone: '#ffb040', form: 'flat', role: 'light', emis: 115, cast: 'none' },
      ...group('column', [[0.02, 0.36, 0.06, 0.44], [0.085, 0.5, 0.05, 0.3], [0.86, 0.42, 0.06, 0.38], [0.93, 0.3, 0.06, 0.5]],
        { plane: 'mid', tone: '#2e2428', form: { kind: 'round', of: 'cylinder', ridged: { along: 'u', period: 0.02, profile: 'step' } }, pattern: 'streaks' }),
      { id: 'rocks', plane: 'mid', outline: [[0.12, 0.8], [0.2, 0.72], [0.3, 0.76], [0.36, 0.8]], tone: '#33282a', form: 'relief', pattern: 'cells', edge: { kind: 'chip', amp: 0.01, cell: 0.03 } },
      GROUND('#2e2224', 'cells', 0.09),
      { id: 'pool', plane: 'play', box: [0.46, 0.9, 0.1, 0.04], kind: 'ellipse', tone: '#ff6a10', form: 'flat', role: 'light', emis: 100, cast: 'none' },
    ],
    light: {
      key: { azimuth: 160, elevation: 30, behind: false, color: '#ff9a62', intensity: 1.35 },
      fill: { near: 0.18, far: 0.34 }, haze: { color: '#6e2c1e', from: 0.2, to: 0.6 },
      lamps: [
        { x: 0.48, y: 0.6, plane: 'mid', color: '#ff7a1c', radius: 0.35 },
        { x: 0.51, y: 0.92, plane: 'play', color: '#ff6a10', radius: 0.18 },
      ],
    },
    regions: [{ name: 'volcano', box: [0.24, 0.24, 0.44, 0.42], shape: 'volcano' }, { name: 'ground', box: [0, 0.79, 1, 0.21], shape: 'ground' }],
  },
};

mkdirSync('briefs', { recursive: true }); mkdirSync('plans', { recursive: true });
for (const [name, b] of Object.entries(briefs)) {
  const shapes = b.shapes.map((s) => {
    const { kind, ...rest } = s;
    return kind ? { ...rest, box: s.box, kind } : rest;
  });
  writeFileSync(`briefs/${name}.json`, JSON.stringify({ size: SIZE, scene: [1, 1], backdrop: true, motion: [], ...b, shapes }, null, 1));
}
console.log('briefs:', Object.keys(briefs).join(', '));
