// Run Buffs (GDD 4.8). Values are the GDD examples ⚙️. Buffs affect our heroes only and last one Run.
// effect keys: atkPct, defPct, spdPct, crit, regen (% max HP after each wave), lifesteal (%),
// frontReduce (% less damage to the front row), cdReduce (% shorter skill cooldown),
// goldPct, dropPct (% more item drops), revive (% HP for the first hero that falls, once per Run).

const buff = (id, rarity, category, icon, name, text, effect) => ({ id, rarity, category, icon, name, text, effect });

export const BUFFS = Object.freeze([
  // Common
  buff('atk_c', 'common', 'attack', '⚔', 'ดาบคม', 'ATK ทั้งทีม +8%', { atkPct: 8 }),
  buff('def_c', 'common', 'defense', '🛡', 'โล่หนา', 'DEF ทั้งทีม +8%', { defPct: 8 }),
  buff('regen_c', 'common', 'recovery', '💚', 'พรแห่งป่า', 'ฟื้น HP หลังเคลียร์ Wave +2%', { regen: 2 }),
  buff('spd_c', 'common', 'speed', '⚡', 'สายลมเร่ง', 'SPD ทั้งทีม +6%', { spdPct: 6 }),
  buff('gold_c', 'common', 'reward', '🪙', 'กระเป๋าทอง', 'Gold ที่ได้ +10%', { goldPct: 10 }),
  // Uncommon
  buff('atk_u', 'uncommon', 'attack', '🔥', 'ดาบเพลิง', 'ATK ทั้งทีม +15% · CRIT +8%', { atkPct: 15, crit: 8 }),
  buff('def_u', 'uncommon', 'defense', '🧱', 'กำแพงเหล็ก', 'แถวหน้ารับดาเมจ -12%', { frontReduce: 12 }),
  buff('regen_u', 'uncommon', 'recovery', '🩸', 'เลือดอสูร', 'Lifesteal 6%', { lifesteal: 6 }),
  buff('spd_u', 'uncommon', 'speed', '⏱', 'จิตเร่งรัด', 'Cooldown สกิล -12%', { cdReduce: 12 }),
  buff('drop_u', 'uncommon', 'reward', '🎁', 'โชคนักล่า', 'โอกาสดรอปไอเทม +12%', { dropPct: 12 }),
  buff('revive_u', 'uncommon', 'special', '👼', 'ปีกนางฟ้า', 'ฮีโร่ตัวแรกที่ตายใน Run ฟื้นด้วย HP 30% (1 ครั้ง)', { revive: 30 }),
]);

const BY_ID = new Map(BUFFS.map((b) => [b.id, b]));
export const getBuff = (id) => BY_ID.get(id) ?? null;
export const BUFF_RARITY_COLOR = Object.freeze({ common: '#9ca3af', uncommon: '#4ade80' });

/** Sum of all effects of a list of buff ids. */
export function buffMods(ids = []) {
  const mods = { atkPct: 0, defPct: 0, spdPct: 0, crit: 0, regen: 0, lifesteal: 0, frontReduce: 0, cdReduce: 0, goldPct: 0, dropPct: 0, revive: 0 };
  for (const id of ids) {
    const b = getBuff(id);
    if (!b) continue;
    for (const [k, v] of Object.entries(b.effect)) mods[k] += v;
  }
  return mods;
}
