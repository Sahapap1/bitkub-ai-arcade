// The 5 maps (GDD v5.0 3.1): all open from the start, each one farms something different.
// Nightmare reuses them with a dark palette. `farm` = what the map is for, `drops` = item slots it can drop.
// `sky`/`far`/`mid`/`ground` drive the procedural parallax background; `fx` the ambient particles.
export const MAPS = Object.freeze([
  {
    id: 'shadow_forest', name: 'Shadow Forest', nameEn: 'Shadow Forest', icon: '🌲', fx: 'leaves',
    farm: 'gold', farmLabel: 'Gold', farmIcon: '🪙', farmText: 'Farm: Gold (Very low item drops)', drops: ['weapon', 'hat', 'shirt', 'pants', 'shoes'],
    sky: [0x7dd3fc, 0xd9f99d], far: 0x4d7c0f, mid: 0x166534, ground: 0x65a30d, accent: 0xfacc15,
    monsters: [
      { id: 'slime_sprout', name: 'Slime Sprout', shape: 'slime', color: 0x84cc16 },
      { id: 'thorn_wolf', name: 'Thorn Wolf', shape: 'beast', color: 0x57534e },
      { id: 'moss_goblin', name: 'Moss Goblin', shape: 'goblin', color: 0x4d7c0f },
      { id: 'shade_bat', name: 'Shade Bat', shape: 'bat', color: 0x3f3f46 },
    ],
    miniBoss: { id: 'bramble_ogre', name: 'Bramble Ogre', shape: 'golem', color: 0x65a30d },
    boss: { id: 'elder_treant', name: 'Elder Treant', shape: 'golem', color: 0x78350f },
  },
  {
    id: 'crystal_cave', name: 'Crystal Cave', nameEn: 'Crystal Cave', icon: '💎', fx: 'sparkles',
    farm: 'exp', farmLabel: 'EXP', farmIcon: '✨', farmText: 'Farm: EXP (Leveling)', drops: ['weapon', 'hat', 'shirt', 'pants', 'shoes'],
    sky: [0x1e1b4b, 0x4c1d95], far: 0x3730a3, mid: 0x6d28d9, ground: 0x4338ca, accent: 0x67e8f9,
    monsters: [
      { id: 'crystal_beetle', name: 'Crystal Beetle', shape: 'slime', color: 0x67e8f9 },
      { id: 'glow_bat', name: 'Glow Bat', shape: 'bat', color: 0xa78bfa },
      { id: 'shard_golem', name: 'Shard Golem', shape: 'goblin', color: 0x818cf8 },
      { id: 'cave_imp', name: 'Cave Imp', shape: 'goblin', color: 0xc084fc },
    ],
    miniBoss: { id: 'prism_spider', name: 'Prism Spider', shape: 'beast', color: 0xe879f9 },
    boss: { id: 'crystal_wyrm', name: 'Crystal Wyrm', shape: 'golem', color: 0x22d3ee },
  },
  {
    id: 'lost_desert', name: 'Lost Desert', nameEn: 'Lost Desert', icon: '🏜', fx: 'sand',
    farm: 'weapon', farmLabel: 'Weapons', farmIcon: '⚔', farmText: 'Farm: Weapons (Class-specific)', drops: ['weapon'],
    sky: [0xfdba74, 0xfef3c7], far: 0xd97706, mid: 0xb45309, ground: 0xfbbf24, accent: 0xf97316,
    monsters: [
      { id: 'sand_scorpion', name: 'Sand Scorpion', shape: 'beast', color: 0xca8a04 },
      { id: 'dune_rat', name: 'Dune Rat', shape: 'beast', color: 0xa16207 },
      { id: 'wrapped_mummy', name: 'Wrapped Mummy', shape: 'goblin', color: 0xe7e5e4 },
      { id: 'dust_djinn', name: 'Dust Djinn', shape: 'bat', color: 0xfde68a },
    ],
    miniBoss: { id: 'sand_worm', name: 'Sand Worm', shape: 'slime', color: 0xd97706 },
    boss: { id: 'sun_pharaoh', name: 'Sun Pharaoh', shape: 'golem', color: 0xfacc15 },
  },
  {
    id: 'ice_castle', name: 'Ice Castle', nameEn: 'Ice Castle', icon: '❄', fx: 'snow',
    farm: 'hatShirt', farmLabel: 'Hat & Shirt', farmIcon: '🪖🛡', farmText: 'Farm: Hat & Shirt', drops: ['hat', 'shirt'],
    sky: [0x93c5fd, 0xf8fafc], far: 0xbfdbfe, mid: 0x60a5fa, ground: 0xe0f2fe, accent: 0xffffff,
    monsters: [
      { id: 'frost_wisp', name: 'Frost Wisp', shape: 'bat', color: 0xbae6fd },
      { id: 'ice_knight', name: 'Ice Knight', shape: 'goblin', color: 0x7dd3fc },
      { id: 'snow_wolf', name: 'Snow Wolf', shape: 'beast', color: 0xf1f5f9 },
      { id: 'yeti_cub', name: 'Yeti Cub', shape: 'slime', color: 0xe2e8f0 },
    ],
    miniBoss: { id: 'frost_witch', name: 'Frost Witch', shape: 'goblin', color: 0x38bdf8 },
    boss: { id: 'glacier_king', name: 'Glacier King', shape: 'golem', color: 0x0ea5e9 },
  },
  {
    id: 'lava_hell', name: 'Lava Hell', nameEn: 'Lava Hell', icon: '🌋', fx: 'embers',
    farm: 'pantsShoes', farmLabel: 'Pants & Shoes', farmIcon: '👖🥾', farmText: 'Farm: Pants & Shoes', drops: ['pants', 'shoes'],
    sky: [0x450a0a, 0x9a3412], far: 0x1c1917, mid: 0x7f1d1d, ground: 0x292524, accent: 0xf97316,
    monsters: [
      { id: 'magma_slime', name: 'Magma Slime', shape: 'slime', color: 0xf97316 },
      { id: 'fire_imp', name: 'Fire Imp', shape: 'goblin', color: 0xef4444 },
      { id: 'lava_hound', name: 'Lava Hound', shape: 'beast', color: 0xb91c1c },
      { id: 'cinder_bat', name: 'Cinder Bat', shape: 'bat', color: 0x7c2d12 },
    ],
    miniBoss: { id: 'flame_lord', name: 'Flame Lord', shape: 'golem', color: 0xdc2626 },
    boss: { id: 'inferno_drake', name: 'Inferno Drake', shape: 'golem', color: 0xea580c },
  },
]);

export const modeName = (nightmare) => (nightmare ? 'Nightmare' : 'Normal');
