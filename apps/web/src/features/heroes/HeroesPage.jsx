import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, CLASSES, TEAM_SLOT_UNLOCKS } from '@pwd/shared/constants';
import { HERO_CATALOG, CLASS_INFO, getHeroDef, itemName, itemIcon, itemStats } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, HeroPortrait, RarityTag, KindTag, Bar, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const STAT_LABEL = [['hp', 'HP'], ['atk', 'ATK'], ['def', 'DEF'], ['spd', 'SPD'], ['crit', 'CRIT %'], ['critDmg', 'CRIT DMG %']];

export function HeroDetail({ hero, player, children }) {
  const def = getHeroDef(hero.heroId);
  const cls = CLASS_INFO[def.class];
  const items = new Map(player.items.map((i) => [i.uid, i]));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <div className="relative w-28 h-28 shrink-0 border-4 bg-black/40 flex items-center justify-center" style={{ borderColor: RARITY_COLOR[def.rarity], '--glow': RARITY_COLOR[def.rarity] }}>
          <img src={heroImage(hero.heroId)} alt={def.name} className="pixelated w-full h-full animate-glow" />
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="font-pixel text-lg leading-tight text-white">{def.name}{hero.plus > 0 && <span className="text-amber-300"> +{hero.plus}</span>}</div>
          <div className="flex gap-1.5 flex-wrap items-center"><RarityTag rarity={def.rarity} /><KindTag nft={hero.nft} /><span className="font-pixel text-[10px] text-slate-300">{cls.label} · {cls.row === 'front' ? 'แถวหน้า' : 'แถวหลัง'}</span></div>
          <div className="text-xs text-slate-300">Lv <span className="font-pixel">{hero.level}</span>/{hero.levelCap} · ธาตุ {def.element}</div>
          <Bar value={hero.exp} max={hero.expToNext} color="#60a5fa" className="w-40" />
          <div className="text-xs text-slate-400">Power <span className="font-pixel text-amber-300">{hero.power}</span></div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-xs">
        {STAT_LABEL.map(([k, label]) => <div key={k} className="flex justify-between bg-black/30 px-2 py-1"><span className="text-slate-400">{label}</span><span className="font-pixel">{hero.stats[k]}</span></div>)}
      </div>
      <div className="text-xs bg-black/30 p-2"><span className="font-pixel text-violet-300">SKILL · {cls.skill.name}</span><div className="text-slate-300 mt-0.5">{cls.skill.text}</div></div>
      <div className="grid grid-cols-3 gap-2">
        {['weapon', 'armor', 'boots'].map((slot) => {
          const it = hero.equip[slot] && items.get(hero.equip[slot]);
          return (
            <div key={slot} className="bg-black/30 border-2 border-line p-1.5 text-[11px] min-h-14" title={it ? Object.entries(itemStats(it)).map(([k, v]) => `${k}+${v}`).join(' ') : ''}>
              <div className="text-slate-500 uppercase font-pixel text-[9px]">{slot}</div>
              {it ? <div style={{ color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)}{it.plus ? ` +${it.plus}` : ''}</div> : <div className="text-slate-600">— ว่าง —</div>}
            </div>
          );
        })}
      </div>
      {!hero.nft && <p className="text-[11px] text-slate-400">Free Hero: Stat ~60% ของ NFT · ได้ Gold น้อยกว่า · ไม่ได้ Token · ขายไม่ได้</p>}
      {children}
    </div>
  );
}

export default function HeroesPage({ go }) {
  const { player, act } = usePlayer();
  const [tab, setTab] = useState('all');
  const [cls, setCls] = useState('all');
  const [kind, setKind] = useState('all');
  const [book, setBook] = useState(false);
  const [selUid, setSelUid] = useState(player.team[0]);
  const newOnOpen = useRef(new Set(player.heroes.filter((h) => h.isNew).map((h) => h.uid)));

  useEffect(() => {
    if (newOnOpen.current.size) act(() => api.markSeen());
  }, [act]);

  const list = useMemo(() => player.heroes
    .filter((h) => tab === 'all' || getHeroDef(h.heroId).rarity === tab)
    .filter((h) => cls === 'all' || getHeroDef(h.heroId).class === cls)
    .filter((h) => kind === 'all' || (kind === 'nft') === h.nft)
    .sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || b.power - a.power), [player.heroes, tab, cls, kind]);

  const sel = player.heroes.find((h) => h.uid === selUid) ?? list[0];
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const setTeam = (uids) => act(() => api.setTeam(uids));
  const toggleTeam = (h) => (h.inTeam ? setTeam(player.team.filter((u) => u !== h.uid)) : setTeam([...player.team, h.uid]));

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="HEROES" color="#60a5fa" onBack={() => go('lobby')} player={player}>
        <Button size="sm" color={book ? 'gold' : 'dark'} onClick={() => setBook(!book)}>📖 Collection {owned.size}/{HERO_CATALOG.length}</Button>
      </PageHeader>

      {book ? (
        <div className="flex-1 overflow-auto scroll-thin p-4">
          {RARITIES.slice().reverse().map((r) => (
            <div key={r} className="mb-3">
              <div className="font-pixel text-sm mb-1.5" style={{ color: RARITY_COLOR[r] }}>{RARITY_LABEL[r]}</div>
              <div className="flex flex-wrap gap-2">
                {HERO_CATALOG.filter((h) => h.rarity === r).map((h) => (
                  <div key={h.id} className="flex flex-col items-center w-20">
                    <HeroPortrait heroId={h.id} size={64} silhouette={!owned.has(h.id)} />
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
            <div className="flex gap-1 flex-wrap mb-2">
              {['all', ...RARITIES].map((r) => (
                <button key={r} type="button" onClick={() => setTab(r)} className={`font-pixel text-[10px] px-2 py-1 border-2 ${tab === r ? 'bg-white/15' : 'bg-black/30'}`} style={{ borderColor: r === 'all' ? '#94a3b8' : RARITY_COLOR[r], color: r === 'all' ? '#e2e8f0' : RARITY_COLOR[r] }}>{r === 'all' ? 'ALL' : RARITY_LABEL[r]}</button>
              ))}
              <select value={cls} onChange={(e) => setCls(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1 ml-auto">
                <option value="all">ทุก Class</option>
                {CLASSES.map((c) => <option key={c} value={c}>{CLASS_INFO[c].label}</option>)}
              </select>
              <select value={kind} onChange={(e) => setKind(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
                <option value="all">Free + NFT</option><option value="nft">NFT</option><option value="free">Free</option>
              </select>
            </div>
            <div className="flex-1 overflow-auto scroll-thin">
              <div className="flex flex-wrap gap-2 p-1">
                {list.map((h) => (
                  <HeroPortrait key={h.uid} heroId={h.heroId} size={68} plus={h.plus} level={h.level} isNew={newOnOpen.current.has(h.uid)} selected={sel?.uid === h.uid} onClick={() => setSelUid(h.uid)}>
                    {h.inTeam && <span className="absolute bottom-0 right-0 bg-emerald-500 text-[8px] font-pixel px-0.5 text-black">TEAM</span>}
                    {h.locked && <span className="absolute top-0 left-0 bg-orange-500 text-[8px] font-pixel px-0.5 text-black">RUN</span>}
                  </HeroPortrait>
                ))}
                {!list.length && <p className="text-sm text-slate-500 p-4">ไม่มีฮีโร่ตามตัวกรองนี้</p>}
              </div>
            </div>
          </Panel>
          <Panel className="w-[380px] shrink-0 p-3 overflow-auto scroll-thin">
            {sel && (
              <HeroDetail hero={sel} player={player}>
                <div className="flex gap-2">
                  <Button color={sel.inTeam ? 'red' : 'green'} className="flex-1" onClick={() => toggleTeam(sel)} disabled={!sel.inTeam && player.team.length >= player.teamSlots}>
                    {sel.inTeam ? 'ถอดจากทีม' : player.team.length >= player.teamSlots ? 'ทีมเต็ม' : 'ใส่ทีม'}
                  </Button>
                  <Button color="brick" className="flex-1" onClick={() => go('blacksmith', { tab: sel.duplicates ? 'hero' : 'equip', uid: sel.uid })}>ตีบวก / อุปกรณ์</Button>
                </div>
                {sel.locked && <p className="text-[11px] text-orange-300">ฮีโร่ตัวนี้อยู่ใน Run ที่กำลังวิ่ง — ตีบวก/เปลี่ยนอุปกรณ์ไม่ได้จนกว่า Run จบ</p>}
              </HeroDetail>
            )}
          </Panel>
        </div>
      )}

      {/* Team bar (UI doc 3.4) */}
      <div className="bg-black/60 border-t-3 border-line px-4 py-2 flex items-center gap-2">
        <span className="font-pixel text-xs text-slate-300 mr-2">TEAM {player.team.length}/{player.teamSlots}</span>
        {Array.from({ length: 12 }, (_, i) => {
          const uid = player.team[i];
          const h = uid && player.heroes.find((x) => x.uid === uid);
          if (h) return <HeroPortrait key={i} heroId={h.heroId} size={44} plus={h.plus} onClick={() => setSelUid(h.uid)} />;
          if (i < player.teamSlots) return <div key={i} className="w-11 h-11 border-2 border-dashed border-slate-500 bg-black/30" />;
          const unlock = TEAM_SLOT_UNLOCKS.find((u) => u.slots === i + 1);
          return <div key={i} className="w-11 h-11 border-2 border-slate-700 bg-black/50 flex flex-col items-center justify-center" title={`ปลดล็อกที่ Best Wave ${unlock?.wave}`}><PixelIcon name="lock" size={14} /><span className="text-[8px] font-pixel text-slate-500">W{unlock?.wave}</span></div>;
        })}
      </div>
    </div>
  );
}
