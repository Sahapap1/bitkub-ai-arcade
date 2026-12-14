import { useMemo, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, EQUIPMENT_SLOTS, SLOT_LABEL, STATS, STAT_LABEL, PROTOTYPE } from '@pwd/shared/constants';
import { getHeroDef, itemName, itemIcon, itemMainStats, AFFIXES, rarityRank, getSet } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, HeroPortrait } from '../../components/ui.jsx';
import ItemCard from './ItemCard.jsx';

const mainValue = (i) => Object.values(itemMainStats(i))[0];
const SORTS = {
  rarity: (a, b) => rarityRank(b.rarity) - rarityRank(a.rarity) || b.area - a.area,
  date: (a, b) => (b.obtainedAt ?? 0) - (a.obtainedAt ?? 0),
  stat: (a, b) => mainValue(b) - mainValue(a),
};

export default function EquipmentPage({ go, arg }) {
  const { player, act, notify } = usePlayer();
  const heroes = useMemo(() => [...player.heroes].sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || b.power - a.power), [player.heroes]);
  const [heroUid, setHeroUid] = useState(arg?.uid ?? player.team[0]);
  const hero = player.heroes.find((h) => h.uid === heroUid) ?? heroes[0];
  const [f, setF] = useState({ rarity: 'all', slot: 'all', stat: 'all', affix: 'all', sort: 'rarity' });
  const [salvage, setSalvage] = useState(false);
  const [picked, setPicked] = useState(new Set());

  const owners = useMemo(() => {
    const m = new Map();
    player.heroes.forEach((h) => Object.values(h.equip).forEach((uid) => uid && m.set(uid, h)));
    return m;
  }, [player.heroes]);

  const list = useMemo(() => player.items
    .filter((i) => f.rarity === 'all' || i.rarity === f.rarity)
    .filter((i) => f.slot === 'all' || i.slot === f.slot)
    .filter((i) => f.stat === 'all' || f.stat in itemMainStats(i))
    .filter((i) => f.affix === 'all' || i.affixes.some((a) => a.id === f.affix))
    .sort(SORTS[f.sort]), [player.items, f]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ownerName = (i) => { const o = owners.get(i.uid); return o ? getHeroDef(o.heroId).name : null; };
  const salvageable = (i) => !i.locked && !owners.has(i.uid);
  const pickedGold = [...picked].reduce((s, uid) => { const i = player.items.find((x) => x.uid === uid); return s + (i ? PROTOTYPE.SALVAGE_GOLD[i.rarity] : 0); }, 0);

  const clickItem = (i) => {
    if (salvage) {
      const next = new Set(picked);
      if (next.has(i.uid)) next.delete(i.uid); else next.add(i.uid);
      setPicked(next);
      return;
    }
    if (hero.locked) { notify('ฮีโร่อยู่ใน Run — หยุด Run ก่อนเปลี่ยนอุปกรณ์'); return; }
    act(() => api.equip(hero.uid, i.slot, i.uid));
  };

  const doSalvage = async () => {
    const ok = await act(() => api.salvage([...picked]));
    if (ok) { notify(`Salvage ${ok.salvaged} ชิ้น +${ok.gold} Gold`, 'ok'); setPicked(new Set()); }
  };

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="EQUIPMENT" color="#f87171" onBack={() => go('lobby')} player={player}>
        <span className="text-xs text-slate-400">{player.items.length} ชิ้น (ไม่จำกัด)</span>
      </PageHeader>
      <div className="flex-1 min-h-0 flex gap-3 p-3">
        {/* Hero + 6 slots */}
        <Panel className="w-[300px] shrink-0 p-2 flex flex-col gap-2 min-h-0">
          <div className="flex gap-1 overflow-x-auto scroll-thin pb-1 shrink-0">
            {heroes.map((h) => <HeroPortrait key={h.uid} heroId={h.heroId} size={40} star={h.star} selected={h.uid === hero.uid} locked={h.locked} onClick={() => setHeroUid(h.uid)} />)}
          </div>
          <div className="font-pixel text-sm">{getHeroDef(hero.heroId).name} <span className="text-[10px] text-slate-400">Lv{hero.level} · Power {hero.power}</span></div>
          <div className="grid grid-cols-3 gap-1 text-[10px]">
            {STATS.map((k) => <div key={k} className="bg-black/30 px-1 py-0.5 flex justify-between"><span className="text-slate-400">{STAT_LABEL[k]}</span><span className="font-pixel">{hero.stats[k]}</span></div>)}
          </div>
          <div className="flex flex-col gap-1 overflow-auto scroll-thin">
            {EQUIPMENT_SLOTS.map((slot) => {
              const it = hero.equip[slot] && player.items.find((i) => i.uid === hero.equip[slot]);
              return (
                <div key={slot} className={`flex items-center gap-1 p-1.5 border-2 ${f.slot === slot ? 'border-amber-300' : 'border-line'} bg-black/30`}>
                  <button type="button" className="flex-1 text-left min-w-0" onClick={() => setF({ ...f, slot })}>
                    <div className="font-pixel text-[9px] text-slate-500">{SLOT_LABEL[slot]}</div>
                    {it ? <div className="text-[11px] truncate" style={{ color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)}</div> : <div className="text-[11px] text-slate-600">— ว่าง —</div>}
                  </button>
                  {it && <Button size="sm" color="dark" disabled={hero.locked} onClick={() => act(() => api.equip(hero.uid, slot, null))}>ถอด</Button>}
                </div>
              );
            })}
          </div>
          {hero.set ? <div className="text-[11px] text-amber-300">◆ SET {getSet(hero.set).name}: {getSet(hero.set).text}</div>
            : <div className="text-[10px] text-slate-500">Set Bonus ทำงานเมื่อใส่ Legendary Set ชุดเดียวกันครบ 6 ชิ้น</div>}
          {hero.locked && <div className="text-[11px] text-orange-300">อยู่ใน Run — เปลี่ยนอุปกรณ์ไม่ได้</div>}
        </Panel>

        {/* Inventory */}
        <Panel className="flex-1 min-w-0 p-2 flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5 items-center text-xs">
            <select value={f.sort} onChange={set('sort')} className="bg-black/40 border-2 border-line px-1"><option value="rarity">เรียง: Rarity</option><option value="date">เรียง: วันที่ได้</option><option value="stat">เรียง: Main Stat</option></select>
            <select value={f.rarity} onChange={set('rarity')} className="bg-black/40 border-2 border-line px-1"><option value="all">ทุก Rarity</option>{RARITIES.map((r) => <option key={r} value={r}>{RARITY_LABEL[r]}</option>)}</select>
            <select value={f.slot} onChange={set('slot')} className="bg-black/40 border-2 border-line px-1"><option value="all">ทุกช่อง</option>{EQUIPMENT_SLOTS.map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}</select>
            <select value={f.stat} onChange={set('stat')} className="bg-black/40 border-2 border-line px-1"><option value="all">ทุก Main Stat</option>{STATS.map((s) => <option key={s} value={s}>{STAT_LABEL[s]}</option>)}</select>
            <select value={f.affix} onChange={set('affix')} className="bg-black/40 border-2 border-line px-1"><option value="all">ทุก Affix</option>{Object.entries(AFFIXES).map(([id, a]) => <option key={id} value={id}>{a.name}</option>)}</select>
            <div className="flex-1" />
            {salvage ? (
              <>
                <Button size="sm" color="dark" onClick={() => setPicked(new Set(list.filter(salvageable).filter((i) => i.rarity === 'common').map((i) => i.uid)))}>เลือก Common</Button>
                <Button size="sm" color="red" disabled={!picked.size} onClick={doSalvage}>Salvage {picked.size} (+{pickedGold})</Button>
                <Button size="sm" color="dark" onClick={() => { setSalvage(false); setPicked(new Set()); }}>ยกเลิก</Button>
              </>
            ) : <Button size="sm" color="brick" onClick={() => setSalvage(true)}>Bulk Salvage</Button>}
          </div>
          {salvage && <div className="text-[10px] text-slate-400">เลือกหลายชิ้นแล้ว Salvage พร้อมกัน · ชิ้นที่ล็อกหรือสวมอยู่เลือกไม่ได้ · รางวัล Salvage ยังไม่สรุปใน GDD (ให้ Gold ชั่วคราว)</div>}
          <div className="flex-1 overflow-auto scroll-thin grid grid-cols-2 xl:grid-cols-3 gap-1.5 content-start">
            {list.map((i) => (
              <ItemCard key={i.uid} item={i} owner={ownerName(i)} salvageMode={salvage} checked={picked.has(i.uid)}
                disabled={salvage && !salvageable(i)} selected={!salvage && hero.equip[i.slot] === i.uid}
                onClick={() => clickItem(i)} onLock={() => act(() => api.lockItem(i.uid, !i.locked))} />
            ))}
            {!list.length && <p className="text-sm text-slate-500 p-3 col-span-full">ไม่มีอุปกรณ์ — อุปกรณ์ดรอปเมื่อชนะ Stage (Boss Stage ดรอปบ่อยกว่า)</p>}
          </div>
          {!salvage && <div className="text-[10px] text-slate-500">คลิกอุปกรณ์เพื่อใส่ให้ฮีโร่ที่เลือก (ใส่/ถอดฟรี · 1 ชิ้นใส่ได้ทีละ 1 ตัว)</div>}
        </Panel>
      </div>
    </div>
  );
}
