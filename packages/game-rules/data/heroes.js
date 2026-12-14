// Hero catalog. `sprite` = class body shape; `palette` = body/accent colours for the pixel sprite.
// Base stats are for a Common NFT hero at level 1 (see systems/stats.js for scaling).

export const CLASS_INFO = Object.freeze({
  warrior: { label: 'Warrior', row: 'front', mult: { hp: 1.0, atk: 1.1, def: 1.0, spd: 1.0 }, crit: 5, critDmg: 150,
    skill: { id: 'cleave', name: 'Cleave', text: 'ฟันศัตรูแถวหน้า 2 ตัว 160% ATK' } },
  tank: { label: 'Tank', row: 'front', mult: { hp: 1.6, atk: 0.6, def: 1.6, spd: 0.85 }, crit: 3, critDmg: 150,
    skill: { id: 'bulwark', name: 'Bulwark', text: 'ฟื้น HP ตัวเอง 15% และ DEF +60% ชั่วคราว' } },
  archer: { label: 'Archer', row: 'back', mult: { hp: 0.75, atk: 1.15, def: 0.7, spd: 1.15 }, crit: 15, critDmg: 150,
    skill: { id: 'volley', name: 'Volley', text: 'ยิงศัตรูทุกตัว 90% ATK' } },
  mage: { label: 'Mage', row: 'back', mult: { hp: 0.7, atk: 1.3, def: 0.6, spd: 0.9 }, crit: 5, critDmg: 160,
    skill: { id: 'fireball', name: 'Fireball', text: 'ระเบิดใส่ศัตรูทุกตัว 140% ATK' } },
  healer: { label: 'Healer', row: 'back', mult: { hp: 0.85, atk: 0.8, def: 0.8, spd: 0.95 }, crit: 5, critDmg: 150,
    skill: { id: 'heal', name: 'Radiance', text: 'ฟื้น HP เพื่อนที่เลือดน้อยสุด 250% ATK และทุกคน 60%' } },
  assassin: { label: 'Assassin', row: 'front', mult: { hp: 0.8, atk: 1.25, def: 0.7, spd: 1.3 }, crit: 20, critDmg: 180,
    skill: { id: 'backstab', name: 'Backstab', text: 'แทงศัตรูที่ HP น้อยสุด 280% ATK' } },
});

export const ELEMENT_COLOR = Object.freeze({
  fire: 0xef4444, water: 0x3b82f6, earth: 0xa16207, wind: 0x22c55e, light: 0xfacc15, dark: 0x7c3aed,
});

const hero = (id, name, rarity, cls, element, palette) => ({ id, name, rarity, class: cls, element, palette });

export const HERO_CATALOG = Object.freeze([
  // Common
  hero('rookie_knight', 'Rookie Knight', 'common', 'warrior', 'earth', { body: 0x9ca3af, accent: 0x2563eb, hair: 0x854d0e }),
  hero('village_archer', 'Village Archer', 'common', 'archer', 'wind', { body: 0x65a30d, accent: 0x92400e, hair: 0xca8a04 }),
  hero('hedge_mage', 'Hedge Mage', 'common', 'mage', 'water', { body: 0x1d4ed8, accent: 0x93c5fd, hair: 0xe5e7eb }),
  hero('militia_guard', 'Militia Guard', 'common', 'tank', 'earth', { body: 0x78716c, accent: 0xb45309, hair: 0x44403c }),
  // Uncommon
  hero('apprentice_cleric', 'Apprentice Cleric', 'uncommon', 'healer', 'light', { body: 0xf5f5f4, accent: 0xfacc15, hair: 0xfde68a }),
  hero('rogue_scout', 'Rogue Scout', 'uncommon', 'assassin', 'dark', { body: 0x374151, accent: 0x10b981, hair: 0x111827 }),
  hero('iron_squire', 'Iron Squire', 'uncommon', 'tank', 'earth', { body: 0x6b7280, accent: 0xdc2626, hair: 0x78350f }),
  hero('ember_adept', 'Ember Adept', 'uncommon', 'mage', 'fire', { body: 0xb91c1c, accent: 0xfb923c, hair: 0x1f2937 }),
  // Rare
  hero('ember_knight', 'Ember Knight', 'rare', 'warrior', 'fire', { body: 0xdc2626, accent: 0xfbbf24, hair: 0x7f1d1d }),
  hero('frost_ranger', 'Frost Ranger', 'rare', 'archer', 'water', { body: 0x0ea5e9, accent: 0xe0f2fe, hair: 0xf8fafc }),
  hero('moon_priestess', 'Moon Priestess', 'rare', 'healer', 'light', { body: 0xc4b5fd, accent: 0xf0abfc, hair: 0xe0e7ff }),
  hero('shadow_fang', 'Shadow Fang', 'rare', 'assassin', 'dark', { body: 0x1e1b4b, accent: 0xa855f7, hair: 0x0f172a }),
  // Epic
  hero('stone_warden', 'Stone Warden', 'epic', 'tank', 'earth', { body: 0x57534e, accent: 0x84cc16, hair: 0x292524 }),
  hero('storm_weaver', 'Storm Weaver', 'epic', 'mage', 'wind', { body: 0x0d9488, accent: 0x67e8f9, hair: 0xf1f5f9 }),
  hero('sun_paladin', 'Sun Paladin', 'epic', 'warrior', 'light', { body: 0xfbbf24, accent: 0xfffbeb, hair: 0xb45309 }),
  hero('venom_stalker', 'Venom Stalker', 'epic', 'assassin', 'wind', { body: 0x166534, accent: 0xa3e635, hair: 0x052e16 }),
  // Legendary
  hero('dragon_lancer', 'Dragon Lancer', 'legendary', 'warrior', 'fire', { body: 0x991b1b, accent: 0xf59e0b, hair: 0xfef3c7 }),
  hero('celestial_oracle', 'Celestial Oracle', 'legendary', 'healer', 'light', { body: 0xfef9c3, accent: 0x38bdf8, hair: 0xfde047 }),
  hero('tempest_archer', 'Tempest Archer', 'legendary', 'archer', 'wind', { body: 0x15803d, accent: 0xfacc15, hair: 0x14532d }),
  hero('abyss_knight', 'Abyss Knight', 'legendary', 'tank', 'dark', { body: 0x312e81, accent: 0xec4899, hair: 0x020617 }),
  // Mythic
  hero('void_empress', 'Void Empress', 'mythic', 'mage', 'dark', { body: 0x4c1d95, accent: 0xf472b6, hair: 0xfafafa }),
  hero('phoenix_saint', 'Phoenix Saint', 'mythic', 'healer', 'fire', { body: 0xea580c, accent: 0xfde047, hair: 0xfef2f2 }),
  hero('eclipse_reaper', 'Eclipse Reaper', 'mythic', 'assassin', 'dark', { body: 0x0f172a, accent: 0xef4444, hair: 0x9ca3af }),
]);

const BY_ID = new Map(HERO_CATALOG.map((h) => [h.id, h]));
export function getHeroDef(id) {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown hero: ${id}`);
  return def;
}

// The 3 free heroes every new player starts with (GDD 6.2).
export const STARTER_HEROES = Object.freeze(['rookie_knight', 'village_archer', 'apprentice_cleric']);
