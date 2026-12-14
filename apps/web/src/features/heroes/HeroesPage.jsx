import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, CLASSES, STAT_LABEL, STATS, EQUIPMENT_SLOTS, SLOT_LABEL, PROTOTYPE, FORMATION } from '@pwd/shared/constants';
import { HERO_CATALOG, CLASS_INFO, getHeroDef, skillDamageType, basicDamageType, itemName, itemIcon, getSet } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, HeroPortrait, RarityTag, Bar, PixelIcon, Stars } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const DMG = { physical: { label: 'กายภาพ', color: 'text-slate-200' }, magic: { label: 'เวท', color: 'text-violet-300' } };

function HeroDetail({ hero, player, go, act }) {
  const def = getHeroDef(hero.heroId);
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const passiveScale = 1 + PROTOTYPE.STAR_PASSIVE_BONUS * (hero.star - 1);
  const skillScale = 1 + PROTOTYPE.STAR_SKILL_BONUS * (hero.star - 1);
  const dupes = player.heroes.filter((h) => h.uid !== hero.uid && h.heroId === hero.heroId && !h.locked)
    .sort((a, b) => Number(a.inTeam) - Number(b.inTeam) || a.level - b.level);
  const canStar = hero.star < hero.maxStar && dupes.length >= hero.starCost && !hero.locked;
  const basic = basicDamageType(def);
  const skillType = skillDamageType(def);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-3">
        <div className="relative w-24 h-24 shrink-0 border-4 bg-black/40" style={{ borderColor: RARITY_COLOR[def.rarity], '--glow': RARITY_COLOR[def.rarity] }}>
          <img src={heroImage(hero.heroId)} alt={def.name} className="pixelated w-full h-full animate-glow" />
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="font-pixel text-lg leading-tight text-white">{def.name}</div>
          <div className="flex gap-1.5 flex-wrap items-center">
            <RarityTag rarity={def.rarity} />
            <span className="font-pixel text-[10px] text-slate-300">{CLASS_INFO[def.class].label}</span>
            <Stars star={hero.star} max={hero.maxStar} className="text-sm" />
          </div>
          <div className="text-xs text-slate-300">Lv <span className="font-pixel">{hero.level}</span>/{hero.levelCap} · โจมตี <span className={DMG[basic].color}>{DMG[basic].label}</span></div>
          {hero.level < hero.levelCap ? <Bar value={hero.exp} max={hero.expToNext} color="#60a5fa" className="w-40" /> : <span className="text-[10px] text-amber-300 font-pixel">LEVEL CAP</span>}
          <div className="text-xs text-slate-400">Power <span className="font-pixel text-amber-300">{hero.power}</span></div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 text-xs">
        {STATS.map((k) => <div key={k} className="flex justify-between bg-black/30 px-2 py-1"><span className="text-slate-400">{STAT_LABEL[k]}</span><span className="font-pixel">{hero.stats[k]}</span></div>)}
      </div>
      <div className="text-xs bg-black/30 p-2">
        <div className="flex justify-between"><span className="font-pixel text-amber-300">ACTIVE · {def.active.name}</span><span className="text-slate-400">CD {def.active.cd}s · <span className={DMG[skillType].color}>{DMG[skillType].label}</span></span></div>
        <div className="text-slate-300 mt-0.5">{def.active.text}{hero.star > 1 && <span className="text-amber-300"> (×{skillScale.toFixed(2)} จาก Star)</span>}</div>
      </div>
      <div className="text-xs bg-black/30 p-2 flex flex-col gap-0.5">
        <span className="font-pixel text-violet-300">PASSIVE ({def.passives.length})</span>
        {def.passives.map((p) => <div key={p.id} className="text-slate-300"><span className="text-white">{p.name}</span> — {p.text.replace('{v}', +(p.value * passiveScale).toFixed(1))}</div>)}
      </div>
      <div className="grid grid-cols-3 gap-1">
        {EQUIPMENT_SLOTS.map((slot) => {
          const it = hero.equip[slot] && items.get(hero.equip[slot]);
          return (
            <div key={slot} className="bg-black/30 border-2 border-line px-1.5 py-1 text-[10px] min-h-10 truncate">
              <div className="text-slate-500 font-pixel text-[8px]">{SLOT_LABEL[slot]}</div>
              {it ? <span style={{ color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)}</span> : <span className="text-slate-600">—</span>}
            </div>
          );
        })}
      </div>
      {hero.set && <div className="text-[11px] text-amber-300">SET {getSet(hero.set).name}: {getSet(hero.set).text}</div>}
      <Button color="brick" size="sm" onClick={() => go('equipment', { uid: hero.uid })}>จัดการอุปกรณ์</Button>

      {/* Star Upgrade (GDD 3.6) */}
      <div className="bg-black/30 p-2 flex items-center gap-2">
        <div className="flex-1 text-xs">
          <div className="font-pixel text-amber-300">STAR UPGRADE</div>
          {hero.maxStar === 1 ? <div className="text-slate-400">Common อัป Star ไม่ได้</div>
            : hero.star >= hero.maxStar ? <div className="text-slate-400">Star สูงสุดแล้ว ({hero.maxStar}★)</div>
              : <div className="text-slate-300">{hero.star}★ → {hero.star + 1}★ ใช้ตัวซ้ำ {hero.starCost} ตัว (มี {dupes.length})</div>}
        </div>
        <Button size="sm" color="gold" disabled={!canStar} onClick={() => act(() => api.starUpgrade(hero.uid, dupes.slice(0, hero.starCost).map((d) => d.uid)))}>★ Upgrade</Button>
      </div>
      {hero.locked && <p className="text-[11px] text-orange-300">ฮีโร่อยู่ใน Run — หยุด Run ก่อนเปลี่ยนแปลง</p>}
    </div>
  );
}

export default function HeroesPage({ go }) {
  const { player, act } = usePlayer();
  const [tab, setTab] = useState('all');
  const [cls, setCls] = useState('all');
  const [book, setBook] = useState(false);
  const [selUid, setSelUid] = useState(player.team[0]);
  const newOnOpen = useRef(new Set(player.heroes.filter((h) => h.isNew).map((h) => h.uid)));

  useEffect(() => {
    if (newOnOpen.current.size) act(() => api.markSeen());
  }, [act]);

  const list = useMemo(() => player.heroes
    .filter((h) => tab === 'all' || getHeroDef(h.heroId).rarity === tab)
    .filter((h) => cls === 'all' || getHeroDef(h.heroId).class === cls)
    .sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || b.power - a.power), [player.heroes, tab, cls]);

  const sel = player.heroes.find((h) => h.uid === selUid) ?? list[0];
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const running = Boolean(player.run);
  const setTeam = (uids) => act(() => api.setTeam(uids));
  const toggleTeam = (h) => (h.inTeam ? setTeam(player.team.filter((u) => u !== h.uid)) : setTeam([...player.team, h.uid]));

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="HEROES" color="#60a5fa" onBack={() => go('lobby')} player={player}>
        <Button size="sm" color={book ? 'gold' : 'dark'} onClick={() => setBook(!book)}>📖 Collection {owned.size}/{HERO_CATALOG.length}</Button>
      </PageHeader>

      {book ? (
        <div className="flex-1 overflow-auto scroll-thin p-4">
          {[...RARITIES].reverse().map((r) => (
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
            </div>
            <div className="flex-1 overflow-auto scroll-thin">
              <div className="flex flex-wrap gap-2 p-1">
                {list.map((h) => (
                  <HeroPortrait key={h.uid} heroId={h.heroId} size={66} star={h.star} level={h.level} isNew={newOnOpen.current.has(h.uid)} selected={sel?.uid === h.uid} onClick={() => setSelUid(h.uid)}>
                    {h.inTeam && <span className="absolute bottom-0 right-0 bg-emerald-500 text-[8px] font-pixel px-0.5 text-black">TEAM</span>}
                    {h.star < h.maxStar && h.duplicates >= h.starCost && <span className="absolute top-0 left-0 bg-amber-400 text-[8px] font-pixel px-0.5 text-black">★UP</span>}
                  </HeroPortrait>
                ))}
              </div>
            </div>
          </Panel>
          <Panel className="w-[390px] shrink-0 p-3 overflow-auto scroll-thin">
            {sel && <HeroDetail hero={sel} player={player} go={go} act={act} />}
            {sel && (
              <Button color={sel.inTeam ? 'red' : 'green'} className="w-full mt-2" onClick={() => toggleTeam(sel)} disabled={running || (!sel.inTeam && player.team.length >= player.teamSlots)}>
                {running ? 'หยุด Run ก่อนเปลี่ยนทีม' : sel.inTeam ? 'ถอดจากทีม' : player.team.length >= player.teamSlots ? 'ทีมเต็ม' : 'ใส่ทีม'}
              </Button>
            )}
          </Panel>
        </div>
      )}

      {/* Team formation: 2×6 grid, order = position (GDD 4.2, presentation only) */}
      <div className="bg-black/60 border-t-3 border-line px-4 py-2 flex items-center gap-3">
        <div className="text-xs">
          <div className="font-pixel text-slate-300">TEAM {player.team.length}/{player.teamSlots}</div>
          {player.nextSlot && <div className="text-[10px] text-slate-500">ช่องถัดไป: เคลียร์ Stage {player.nextSlot.stage}*</div>}
        </div>
        <div className="grid grid-rows-2 grid-flow-col gap-1" style={{ gridTemplateColumns: `repeat(${FORMATION.cols}, 40px)` }}>
          {Array.from({ length: FORMATION.rows * FORMATION.cols }, (_, i) => {
            const uid = player.team[i];
            const h = uid && player.heroes.find((x) => x.uid === uid);
            if (h) return <HeroPortrait key={i} heroId={h.heroId} size={40} star={h.star} selected={sel?.uid === h.uid} onClick={() => setSelUid(h.uid)} />;
            if (i < player.teamSlots) return <div key={i} className="w-10 h-10 border-2 border-dashed border-slate-500 bg-black/30" />;
            const unlock = PROTOTYPE.TEAM_SLOT_UNLOCKS.find((u) => u.slots === i + 1);
            return <div key={i} className="w-10 h-10 border-2 border-slate-700 bg-black/50 flex flex-col items-center justify-center" title={`ปลดล็อกเมื่อเคลียร์ Stage ${unlock?.stage}`}><PixelIcon name="lock" size={12} /><span className="text-[7px] font-pixel text-slate-500">S{unlock?.stage}</span></div>;
          })}
        </div>
        <p className="text-[10px] text-slate-500 max-w-56">ตำแหน่งในตารางมีผลแค่การแสดงผล · *กฎปลดล็อกช่องทีมยังไม่สรุปใน GDD (ใช้แบบ Stage ชั่วคราว)</p>
      </div>
    </div>
  );
}
