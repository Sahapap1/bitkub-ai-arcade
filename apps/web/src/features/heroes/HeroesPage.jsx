import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, CLASSES, ITEM_SLOTS } from '@pwd/shared/constants';
import { HERO_CATALOG, CLASS_INFO, getHeroDef, itemName, itemIcon, itemStats, heroStats, SLOT_LABEL } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, HeroPortrait, RarityTag, Bar, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const STAT_LABEL = [['hp', 'HP'], ['atk', 'ATK'], ['def', 'DEF'], ['spd', 'SPD'], ['crit', 'CRIT %'], ['critDmg', 'CRIT DMG %']];
const SORTS = {
  rarity: (a, b) => RARITIES.indexOf(getHeroDef(b.heroId).rarity) - RARITIES.indexOf(getHeroDef(a.heroId).rarity) || b.power - a.power,
  power: (a, b) => b.power - a.power,
  level: (a, b) => b.level - a.level || b.plus - a.plus,
};

/** Hero details (UI 5.2): bonus from +N and items in green; items view-only (changed at the Blacksmith). */
export function HeroDetail({ hero, player, children }) {
  const def = getHeroDef(hero.heroId);
  const cls = CLASS_INFO[def.class];
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const base = heroStats({ ...hero, plus: 0, equip: {} });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <div className="relative w-28 h-28 shrink-0 border-4 bg-black/40 flex items-center justify-center" style={{ borderColor: RARITY_COLOR[def.rarity], '--glow': RARITY_COLOR[def.rarity] }}>
          <img src={heroImage(hero.heroId)} alt={def.name} className="pixelated w-full h-full animate-glow" />
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="font-pixel text-lg leading-tight text-white">{def.name}{hero.plus > 0 && <span className="text-amber-300"> +{hero.plus}</span>}</div>
          <div className="flex gap-1.5 flex-wrap items-center"><RarityTag rarity={def.rarity} /><span className="font-pixel text-[10px] px-1.5 py-0.5 bg-cyan-500 text-cyan-950">NFT</span><span className="font-pixel text-[10px] text-slate-300">{cls.label} · {cls.row === 'front' ? 'แถวหน้า' : 'แถวหลัง'}</span></div>
          <div className="text-xs text-slate-300">Lv <span className="font-pixel">{hero.level}</span>/{hero.levelCap}</div>
          <Bar value={hero.exp} max={hero.expToNext} color="#60a5fa" className="w-40" />
          <div className="text-xs text-slate-400">Power <span className="font-pixel text-amber-300">{hero.power}</span></div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-xs">
        {STAT_LABEL.map(([k, label]) => {
          const bonus = hero.stats[k] - base[k];
          return <div key={k} className="flex justify-between bg-black/30 px-2 py-1"><span className="text-slate-400">{label}</span><span className="font-pixel">{hero.stats[k]}{bonus > 0 && <span className="text-emerald-400 text-[9px]"> +{bonus}</span>}</span></div>;
        })}
      </div>
      <div className="text-xs bg-black/30 p-2"><span className="font-pixel text-violet-300">SKILL · {cls.skill.name}</span> <span className="text-slate-500">(Cooldown {cls.skill.cd}s)</span><div className="text-slate-300 mt-0.5">{cls.skill.text}</div></div>
      <div className="grid grid-cols-2 gap-2">
        {ITEM_SLOTS.map((slot) => {
          const it = hero.equip[slot] && items.get(hero.equip[slot]);
          return (
            <div key={slot} className="bg-black/30 border-2 border-line p-1.5 text-[11px] min-h-12" title={it ? Object.entries(itemStats(it)).map(([k, v]) => `${k}+${v}`).join(' ') : ''}>
              <div className="text-slate-500 font-pixel text-[9px]">{SLOT_LABEL[slot]}</div>
              {it ? <div style={{ color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)}{it.plus ? ` +${it.plus}` : ''}</div> : <div className="text-slate-600">— ว่าง —</div>}
            </div>
          );
        })}
      </div>
      {hero.pending && (
        <p className="text-[11px] text-amber-300">⏳ มีผลใน Run ถัดไป: {Object.entries(hero.pending).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ')}</p>
      )}
      {children}
    </div>
  );
}

/** Heroes window (UI 5): list, details, team, Collection Book. */
export default function HeroesWindow({ arg, open }) {
  const { player, act } = usePlayer();
  const [tab, setTab] = useState('all');
  const [cls, setCls] = useState('all');
  const [sort, setSort] = useState('rarity');
  const [query, setQuery] = useState('');
  const [book, setBook] = useState(false);
  const [selUid, setSelUid] = useState(arg?.uid ?? player.team[0]);
  const newOnOpen = useRef(new Set(player.heroes.filter((h) => h.isNew).map((h) => h.uid)));

  useEffect(() => {
    if (newOnOpen.current.size) act(() => api.markSeen());
  }, [act]);

  const counts = useMemo(() => {
    const c = { all: player.heroes.length };
    RARITIES.forEach((r) => { c[r] = player.heroes.filter((h) => getHeroDef(h.heroId).rarity === r).length; });
    return c;
  }, [player.heroes]);

  const list = useMemo(() => player.heroes
    .filter((h) => tab === 'all' || getHeroDef(h.heroId).rarity === tab)
    .filter((h) => cls === 'all' || getHeroDef(h.heroId).class === cls)
    .filter((h) => !query || getHeroDef(h.heroId).name.toLowerCase().includes(query.toLowerCase()))
    .sort(SORTS[sort]), [player.heroes, tab, cls, sort, query]);

  const sel = player.heroes.find((h) => h.uid === selUid) ?? list[0];
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const ownedCount = (id) => player.heroes.filter((h) => h.heroId === id).length;
  const setTeam = (uids) => act(() => api.setTeam(uids));
  const toggleTeam = (h) => (h.inTeam ? setTeam(player.team.filter((u) => u !== h.uid)) : setTeam([...player.team, h.uid]));

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-3 pt-2">
        <span className="font-pixel text-xs text-slate-300">HEROES ({player.heroes.length} ตัว)</span>
        <div className="flex">
          <Button size="sm" color={!book ? 'blue' : 'dark'} onClick={() => setBook(false)}>ฮีโร่ของฉัน</Button>
          <Button size="sm" color={book ? 'blue' : 'dark'} onClick={() => setBook(true)}>Collection</Button>
        </div>
      </div>

      {book ? (
        <div className="flex-1 overflow-auto scroll-thin p-3">
          <div className="flex items-center gap-2 mb-3 text-xs">
            <span>สะสมแล้ว <span className="font-pixel text-amber-300">{owned.size} / {HERO_CATALOG.length}</span> ชนิด</span>
            <Bar value={owned.size} max={HERO_CATALOG.length} color="#fbbf24" className="w-48" />
          </div>
          {RARITIES.slice().reverse().map((r) => (
            <div key={r} className="mb-3">
              <div className="font-pixel text-sm mb-1.5" style={{ color: RARITY_COLOR[r] }}>{RARITY_LABEL[r]}</div>
              <div className="flex flex-wrap gap-2">
                {HERO_CATALOG.filter((h) => h.rarity === r).map((h) => (
                  <div key={h.id} className="flex flex-col items-center w-20">
                    <HeroPortrait heroId={h.id} size={60} silhouette={!owned.has(h.id)}>
                      {owned.has(h.id) && <span className="absolute bottom-0 right-0.5 font-pixel text-[9px] text-white drop-shadow-[1px_1px_0_#000]">x{ownedCount(h.id)}</span>}
                    </HeroPortrait>
                    <span className="text-[10px] text-center mt-0.5 text-slate-300">{owned.has(h.id) ? h.name : '???'}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex gap-3 p-3">
          <Panel className="flex-1 min-w-0 flex flex-col p-2">
            <div className="flex gap-1 flex-wrap mb-2 items-center">
              {['all', ...RARITIES].map((r) => (
                <button key={r} type="button" onClick={() => setTab(r)} className={`font-pixel text-[10px] px-2 py-1 border-2 ${tab === r ? 'bg-white/15' : 'bg-black/30'}`} style={{ borderColor: r === 'all' ? '#94a3b8' : RARITY_COLOR[r], color: r === 'all' ? '#e2e8f0' : RARITY_COLOR[r] }}>
                  {r === 'all' ? 'ALL' : RARITY_LABEL[r]} ({counts[r]})
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 mb-2">
              <select value={cls} onChange={(e) => setCls(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
                <option value="all">ทุก Class</option>
                {CLASSES.map((c) => <option key={c} value={c}>{CLASS_INFO[c].label}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
                <option value="rarity">เรียง: Rarity</option><option value="power">เรียง: Power</option><option value="level">เรียง: Level</option>
              </select>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="🔍 ค้นหา" className="bg-black/40 border-2 border-line text-xs px-2 w-32 outline-none" />
            </div>
            <div className="flex-1 overflow-auto scroll-thin">
              <div className="flex flex-wrap gap-2 p-1">
                {list.map((h) => (
                  <HeroPortrait key={h.uid} heroId={h.heroId} size={64} plus={h.plus} level={h.level} isNew={newOnOpen.current.has(h.uid)} selected={sel?.uid === h.uid} onClick={() => setSelUid(h.uid)}>
                    {h.inRun && <span className="absolute top-0 left-0 bg-black/70 px-0.5" title="อยู่ในทีมที่กำลังสู้"><PixelIcon name="sword" size={10} /></span>}
                    {h.pending && <span className="absolute bottom-0 right-0 text-[10px]" title="มีค่ารอเปลี่ยน Run ถัดไป">⏳</span>}
                    {h.inTeam && !h.inRun && <span className="absolute bottom-0 right-0 bg-emerald-500 text-[8px] font-pixel px-0.5 text-black">TEAM</span>}
                  </HeroPortrait>
                ))}
                {!list.length && <p className="text-sm text-slate-500 p-4">ไม่มีฮีโร่ตามตัวกรองนี้</p>}
              </div>
            </div>
          </Panel>
          <Panel className="w-[360px] shrink-0 p-3 overflow-auto scroll-thin">
            {sel && (
              <HeroDetail hero={sel} player={player}>
                <div className="flex gap-2">
                  <Button color={sel.inTeam ? 'red' : 'green'} className="flex-1" onClick={() => toggleTeam(sel)} disabled={(!sel.inTeam && player.team.length >= player.teamSlots) || (sel.inTeam && player.team.length === 1)}>
                    {sel.inTeam ? 'ถอดจากทีม' : player.team.length >= player.teamSlots ? 'ทีมเต็ม' : 'ใส่ทีม'}
                  </Button>
                  <Button color="gold" className="flex-1" disabled={sel.locked} onClick={() => open('market', { tab: 'trade', uid: sel.uid })} title={sel.locked ? 'ถอดออกจากทีมก่อนจึงขายได้' : ''}>ขาย</Button>
                </div>
                {sel.locked && <p className="text-[11px] text-orange-300">⚔ อยู่ในทีม — ขาย / ใช้เป็นตัวซ้ำตีบวกไม่ได้จนกว่าจะถอดออกจากทีม</p>}
              </HeroDetail>
            )}
          </Panel>
        </div>
      )}

      {/* Team bar (UI 5.1) */}
      <div className="bg-black/60 border-t-3 border-line px-3 py-2 flex items-center gap-1.5">
        <span className="font-pixel text-xs text-slate-300 mr-1">ทีม {player.team.length}/{player.teamSlots}</span>
        {Array.from({ length: 12 }, (_, i) => {
          const uid = player.team[i];
          const h = uid && player.heroes.find((x) => x.uid === uid);
          if (h) return <HeroPortrait key={i} heroId={h.heroId} size={40} plus={h.plus} onClick={() => setSelUid(h.uid)} />;
          if (i < player.teamSlots) return <div key={i} className="w-10 h-10 border-2 border-dashed border-slate-500 bg-black/30" />;
          const unlock = player.slotUnlocks.find((u) => u.slots === i + 1);
          return <div key={i} className="w-10 h-10 border-2 border-slate-700 bg-black/50 flex flex-col items-center justify-center" title={`ปลดล็อกที่ Best Wave ${unlock?.wave}`}><PixelIcon name="lock" size={12} /><span className="text-[7px] font-pixel text-slate-500">W{unlock?.wave}</span></div>;
        })}
        <span className={`ml-auto text-[11px] ${player.teamPending ? 'text-amber-300' : 'text-slate-400'}`}>ⓘ การเปลี่ยนแปลงมีผล Run ถัดไป{player.teamPending && ' (มีทีมรอเปลี่ยน ⏳)'}</span>
      </div>
    </div>
  );
}
