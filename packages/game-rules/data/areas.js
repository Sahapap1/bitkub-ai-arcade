import { PROTOTYPE } from '@pwd/shared/constants';

// Areas (GDD 6.2): each has a visual theme and its own Monster Pool. Visuals never affect combat.
// Monster base stats are at Level 1 (GDD 6.6: Stat = Base × Scaling(Level)). Monsters are free-form:
// each has its own stats, a fixed damage type and optionally a skill (GDD 5.4 / 6.6).
// sky/far/mid/ground/accent/fx drive the procedural background only.

const m = (id, name, shape, color, dmgType, base, skill = null) => ({ id, name, shape, color, dmgType, base, skill });

export const AREAS = Object.freeze([
  {
    id: 'shadow_forest', name: 'ป่าแห่งเงา', nameEn: 'Shadow Forest', icon: '🌲', fx: 'leaves',
    sky: [0x7dd3fc, 0xd9f99d], far: 0x4d7c0f, mid: 0x166534, ground: 0x65a30d, accent: 0xfacc15,
    pool: [
      m('slime_sprout', 'Slime Sprout', 'slime', 0x84cc16, 'physical', { hp: 260, atk: 26, def: 12, mdef: 8, aspd: 80 }),
      m('thorn_wolf', 'Thorn Wolf', 'beast', 0x57534e, 'physical', { hp: 200, atk: 34, def: 10, mdef: 8, aspd: 110 }),
      m('moss_goblin', 'Moss Goblin', 'goblin', 0x4d7c0f, 'physical', { hp: 230, atk: 30, def: 16, mdef: 10, aspd: 95 }),
      m('shade_bat', 'Shade Bat', 'bat', 0x3f3f46, 'magic', { hp: 170, atk: 30, def: 8, mdef: 14, aspd: 120 }),
    ],
    midBoss: m('bramble_ogre', 'Bramble Ogre', 'golem', 0x65a30d, 'physical', { hp: 1300, atk: 44, def: 22, mdef: 14, aspd: 70 }, { name: 'Ground Slam', kind: 'aoe', cd: 7, mult: 1.0 }),
    areaBoss: m('elder_treant', 'Elder Treant', 'golem', 0x78350f, 'magic', { hp: 2800, atk: 60, def: 30, mdef: 30, aspd: 65 }, { name: 'Root Burst', kind: 'aoe', cd: 6, mult: 1.2 }),
  },
  {
    id: 'crystal_cave', name: 'ถ้ำคริสตัล', nameEn: 'Crystal Cave', icon: '💎', fx: 'sparkles',
    sky: [0x1e1b4b, 0x4c1d95], far: 0x3730a3, mid: 0x6d28d9, ground: 0x4338ca, accent: 0x67e8f9,
    pool: [
      m('crystal_beetle', 'Crystal Beetle', 'slime', 0x67e8f9, 'physical', { hp: 300, atk: 26, def: 22, mdef: 10, aspd: 75 }),
      m('glow_bat', 'Glow Bat', 'bat', 0xa78bfa, 'magic', { hp: 180, atk: 34, def: 8, mdef: 18, aspd: 120 }),
      m('shard_imp', 'Shard Imp', 'goblin', 0x818cf8, 'magic', { hp: 220, atk: 36, def: 12, mdef: 20, aspd: 95 }),
      m('cave_lurker', 'Cave Lurker', 'beast', 0xc084fc, 'physical', { hp: 240, atk: 36, def: 14, mdef: 10, aspd: 105 }),
    ],
    midBoss: null, // the previous Area's boss returns here (GDD 6.5)
    areaBoss: m('crystal_wyrm', 'Crystal Wyrm', 'golem', 0x22d3ee, 'magic', { hp: 3000, atk: 62, def: 28, mdef: 40, aspd: 65 }, { name: 'Prism Breath', kind: 'aoe', cd: 6, mult: 1.25 }),
  },
  {
    id: 'lost_desert', name: 'ทะเลทรายสาบสูญ', nameEn: 'Lost Desert', icon: '🏜', fx: 'sand',
    sky: [0xfdba74, 0xfef3c7], far: 0xd97706, mid: 0xb45309, ground: 0xfbbf24, accent: 0xf97316,
    pool: [
      m('sand_scorpion', 'Sand Scorpion', 'beast', 0xca8a04, 'physical', { hp: 240, atk: 38, def: 18, mdef: 8, aspd: 100 }),
      m('dune_slime', 'Dune Slime', 'slime', 0xd97706, 'physical', { hp: 320, atk: 26, def: 16, mdef: 12, aspd: 80 }),
      m('wrapped_mummy', 'Wrapped Mummy', 'goblin', 0xe7e5e4, 'magic', { hp: 260, atk: 32, def: 14, mdef: 22, aspd: 85 }),
      m('dust_djinn', 'Dust Djinn', 'bat', 0xfde68a, 'magic', { hp: 190, atk: 38, def: 8, mdef: 20, aspd: 115 }),
    ],
    midBoss: null,
    areaBoss: m('sun_pharaoh', 'Sun Pharaoh', 'golem', 0xfacc15, 'magic', { hp: 3200, atk: 64, def: 30, mdef: 36, aspd: 70 }, { name: 'Solar Curse', kind: 'aoe', cd: 6, mult: 1.3 }),
  },
  {
    id: 'ice_castle', name: 'ปราสาทน้ำแข็ง', nameEn: 'Ice Castle', icon: '❄', fx: 'snow',
    sky: [0x93c5fd, 0xf8fafc], far: 0xbfdbfe, mid: 0x60a5fa, ground: 0xe0f2fe, accent: 0xffffff,
    pool: [
      m('frost_wisp', 'Frost Wisp', 'bat', 0xbae6fd, 'magic', { hp: 190, atk: 36, def: 10, mdef: 22, aspd: 115 }),
      m('ice_knight', 'Ice Knight', 'goblin', 0x7dd3fc, 'physical', { hp: 280, atk: 34, def: 26, mdef: 14, aspd: 85 }),
      m('snow_wolf', 'Snow Wolf', 'beast', 0xf1f5f9, 'physical', { hp: 230, atk: 40, def: 14, mdef: 10, aspd: 110 }),
      m('yeti_cub', 'Yeti Cub', 'slime', 0xe2e8f0, 'physical', { hp: 340, atk: 30, def: 20, mdef: 14, aspd: 75 }),
    ],
    midBoss: null,
    areaBoss: m('glacier_king', 'Glacier King', 'golem', 0x0ea5e9, 'physical', { hp: 3600, atk: 68, def: 40, mdef: 30, aspd: 65 }, { name: 'Avalanche', kind: 'aoe', cd: 6, mult: 1.35 }),
  },
  {
    id: 'lava_hell', name: 'นรกลาวา', nameEn: 'Lava Hell', icon: '🌋', fx: 'embers',
    sky: [0x450a0a, 0x9a3412], far: 0x1c1917, mid: 0x7f1d1d, ground: 0x292524, accent: 0xf97316,
    pool: [
      m('magma_slime', 'Magma Slime', 'slime', 0xf97316, 'magic', { hp: 320, atk: 32, def: 16, mdef: 18, aspd: 80 }),
      m('fire_imp', 'Fire Imp', 'goblin', 0xef4444, 'magic', { hp: 230, atk: 40, def: 12, mdef: 20, aspd: 100 }),
      m('lava_hound', 'Lava Hound', 'beast', 0xb91c1c, 'physical', { hp: 260, atk: 42, def: 16, mdef: 12, aspd: 110 }),
      m('cinder_bat', 'Cinder Bat', 'bat', 0x7c2d12, 'physical', { hp: 200, atk: 40, def: 10, mdef: 12, aspd: 125 }),
    ],
    midBoss: null,
    areaBoss: m('inferno_drake', 'Inferno Drake', 'golem', 0xea580c, 'magic', { hp: 4000, atk: 72, def: 34, mdef: 38, aspd: 70 }, { name: 'Inferno', kind: 'aoe', cd: 5, mult: 1.4 }),
  },
]);

export const MAX_STAGE = AREAS.length * PROTOTYPE.STAGES_PER_AREA;
