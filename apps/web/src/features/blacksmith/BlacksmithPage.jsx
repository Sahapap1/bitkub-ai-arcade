import { useEffect, useMemo, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, ENHANCE_SUCCESS, MAX_PLUS, heroEnhanceGold, itemEnhanceGold, ITEM_SLOTS } from '@pwd/shared/constants';
import { getHeroDef, itemName, itemIcon, itemStats, heroStats, SLOT_LABEL } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, HeroPortrait, Currency, Confirm, PixelIcon } from '../../components/ui.jsx';

const TABS = [['hero', 'ตีบวกฮีโร่'], ['item', 'ตีบวกไอเทม'], ['slots', 'ขยายช่องทีม']];
const pct = (p) => `${Math.round((ENHANCE_SUCCESS[p] ?? 0) * 100)}%`;
const statText = (s) => Object.entries(s).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(' · ');
const rank = (r) => RARITIES.indexOf(r);

/** Big SUCCESS / FAIL feedback (UI 8.4). */
function Outcome({ outcome }) {
  if (!outcome) return null;
  return (
    <div key={outcome.id} className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
      <div className={`font-pixel text-5xl animate-pop drop-shadow-[4px_4px_0_#000] ${outcome.success ? 'text-amber-300' : 'text-slate-400 animate-shake'}`}>
        {outcome.slot ? `ช่องที่ ${outcome.slot} ปลดล็อก!` : outcome.success ? `SUCCESS! +${outcome.plus}` : 'ล้มเหลว'}
      </div>
    </div>
  );
}

function RarityTabs({ value, onChange }) {
  return (
    <div className="flex gap-1 flex-wrap mb-2">
      {['all', ...RARITIES].map((r) => (
        <button key={r} type="button" onClick={() => onChange(r)} className={`font-pixel text-[9px] px-1.5 py-0.5 border-2 ${value === r ? 'bg-white/15' : 'bg-black/30'}`} style={{ borderColor: r === 'all' ? '#94a3b8' : RARITY_COLOR[r], color: r === 'all' ? '#e2e8f0' : RARITY_COLOR[r] }}>{r === 'all' ? 'ALL' : RARITY_LABEL[r]}</button>
      ))}
    </div>
  );
}

function HeroEnhance({ player, act, initialUid, setOutcome }) {
  const [rarity, setRarity] = useState('all');
  // Heroes that can be enhanced first (UI 8.2).
  const sorted = useMemo(() => [...player.heroes]
    .filter((h) => rarity === 'all' || getHeroDef(h.heroId).rarity === rarity)
    .sort((a, b) => Number(b.duplicates > 0 && b.plus < MAX_PLUS) - Number(a.duplicates > 0 && a.plus < MAX_PLUS) || b.power - a.power), [player.heroes, rarity]);
  const [uid, setUid] = useState(initialUid ?? sorted[0]?.uid);
  const target = player.heroes.find((h) => h.uid === uid) ?? sorted[0] ?? player.heroes[0];
  // Duplicates: same hero, not in the team (UI 8.2). Lowest level first.
  const fodders = player.heroes.filter((h) => h.uid !== target.uid && h.heroId === target.heroId && !h.locked)
    .sort((a, b) => a.level - b.level || a.plus - b.plus);
  const [fodderUid, setFodderUid] = useState(null);
  const fodder = fodders.find((f) => f.uid === fodderUid) ?? fodders[0];
  const cost = heroEnhanceGold(target.plus);
  const maxed = target.plus >= MAX_PLUS;
  const before = target.stats;
  const after = heroStats({ ...target, plus: Math.min(MAX_PLUS, target.plus + 1) }, new Map(player.items.map((i) => [i.uid, i])));

  const enhance = async () => {
    const data = await act(() => api.enhanceHero(target.uid, fodder.uid));
    if (data) { setOutcome({ ...data, id: Math.random() }); setFodderUid(null); }
  };

  return (
    <div className="flex gap-3 h-full min-h-0">
      <Panel className="flex-1 p-2 flex flex-col min-h-0">
        <RarityTabs value={rarity} onChange={setRarity} />
        <div className="flex-1 overflow-auto scroll-thin flex flex-wrap gap-2 content-start">
          {sorted.map((h) => (
            <HeroPortrait key={h.uid} heroId={h.heroId} size={56} plus={h.plus} level={h.level} selected={h.uid === target.uid} dim={!h.duplicates} onClick={() => { setUid(h.uid); setFodderUid(null); }}>
              {h.plus >= MAX_PLUS && <span className="absolute -bottom-1.5 left-0 bg-amber-300 text-black font-pixel text-[8px] px-0.5">MAX</span>}
              {h.duplicates > 0 && h.plus < MAX_PLUS && <span className="absolute -bottom-1.5 -right-1.5 bg-amber-400 text-black font-pixel text-[9px] px-1 border border-black">x{h.duplicates}</span>}
            </HeroPortrait>
          ))}
        </div>
      </Panel>
      <Panel className="w-[380px] shrink-0 p-3 flex flex-col gap-2 overflow-auto scroll-thin">
        <div className="flex items-center justify-around">
          <div className="flex flex-col items-center gap-1">
            <HeroPortrait heroId={target.heroId} size={76} plus={target.plus} />
            <span className="text-xs">{getHeroDef(target.heroId).name}</span>
          </div>
          <div className="font-pixel text-2xl text-amber-300">+{target.plus} ▶ +{Math.min(MAX_PLUS, target.plus + 1)}</div>
        </div>
        {!maxed && <div className="text-xs text-emerald-300 text-center">ATK {before.atk} → {after.atk} · HP {before.hp} → {after.hp}</div>}
        {target.inRun && !maxed && <div className="text-[11px] text-amber-300 text-center">กำลังสู้อยู่ — ตีบวกได้ แต่ +{target.plus} → +{target.plus + 1} ⏳ (Run ถัดไป)</div>}
        <div className="text-xs text-slate-400">ตัวซ้ำ (ฮีโร่ชนิดเดียวกันที่ไม่อยู่ในทีม):</div>
        <div className="flex gap-2 flex-wrap min-h-14">
          {fodders.length ? fodders.map((f) => (
            <HeroPortrait key={f.uid} heroId={f.heroId} size={48} plus={f.plus} level={f.level} selected={f.uid === fodder?.uid} onClick={() => setFodderUid(f.uid)} />
          )) : <p className="text-sm text-slate-500">ไม่มีตัวซ้ำ — สุ่มเพิ่มที่ Shop</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm bg-black/30 p-2">
          <span>โอกาสสำเร็จ</span><span className="font-pixel text-right text-emerald-300">{maxed ? '—' : pct(target.plus)}</span>
          <span>ค่าใช้จ่าย</span><span className="text-right"><Currency icon="gold" value={cost} className="text-amber-300" /></span>
        </div>
        <p className="text-[11px] text-rose-300">⚠ ตัวซ้ำจะถูกเผา (Burn NFT) แม้ตีไม่สำเร็จ · ล้มเหลว = ระดับคงเดิม · Rarity ไม่เปลี่ยน</p>
        <Button color="brick" size="lg" disabled={!fodder || maxed || player.gold < cost} onClick={enhance}>{maxed ? 'MAX +10' : '🔨 ตีบวก'}</Button>
      </Panel>
    </div>
  );
}

function ItemEnhance({ player, act, initialUid, setOutcome }) {
  const [slot, setSlot] = useState('weapon');
  const owner = (uid) => player.heroes.find((h) => Object.values(h.equip).includes(uid));
  const items = player.items.filter((i) => i.slot === slot).sort((a, b) => rank(b.rarity) - rank(a.rarity) || b.plus - a.plus);
  const [uid, setUid] = useState(initialUid);
  const item = player.items.find((i) => i.uid === uid) ?? items[0];
  useEffect(() => { if (initialUid) setSlot(player.items.find((i) => i.uid === initialUid)?.slot ?? 'weapon'); }, [initialUid]); // eslint-disable-line react-hooks/exhaustive-deps

  const enhance = async () => {
    const data = await act(() => api.enhanceItem(item.uid));
    if (data) setOutcome({ ...data, id: Math.random() });
  };
  const wearer = item && owner(item.uid);
  const inRun = wearer && player.heroes.find((h) => h.uid === wearer.uid)?.inRun;

  return (
    <div className="flex gap-3 h-full min-h-0">
      <Panel className="flex-1 p-2 flex flex-col min-h-0">
        <div className="flex gap-1 mb-2">
          {ITEM_SLOTS.map((s) => <Button key={s} size="sm" color={slot === s ? 'brick' : 'dark'} onClick={() => { setSlot(s); setUid(null); }}>{SLOT_LABEL[s]}</Button>)}
        </div>
        <div className="flex-1 overflow-auto scroll-thin grid grid-cols-2 lg:grid-cols-3 gap-1.5 content-start">
          {items.map((it) => (
            <button key={it.uid} type="button" onClick={() => setUid(it.uid)} className={`text-left text-xs p-1.5 bg-black/40 border-2 ${it.uid === item?.uid ? 'border-white' : 'border-transparent'}`} style={{ color: RARITY_COLOR[it.rarity] }}>
              {itemIcon(it)} {itemName(it)} {it.plus > 0 && <span className={it.plus >= MAX_PLUS ? 'text-amber-300 font-pixel' : 'text-amber-300'}>{it.plus >= MAX_PLUS ? 'MAX' : `+${it.plus}`}</span>}
              {owner(it.uid) && <span className="block text-[10px] text-slate-400">ใส่อยู่: {getHeroDef(owner(it.uid).heroId).name}</span>}
            </button>
          ))}
          {!items.length && <p className="text-sm text-slate-500 p-3 col-span-full">ยังไม่มี{SLOT_LABEL[slot]} — ไอเทมดรอปจากการสู้</p>}
        </div>
      </Panel>
      <Panel className="w-[380px] shrink-0 p-4 flex flex-col gap-3">
        {item ? (
          <>
            <div className="text-lg" style={{ color: RARITY_COLOR[item.rarity] }}>{itemIcon(item)} {itemName(item)} <span className="font-pixel text-amber-300">+{item.plus} ▶ +{Math.min(MAX_PLUS, item.plus + 1)}</span></div>
            <div className="text-xs text-slate-300">ตอนนี้: {statText(itemStats(item))}</div>
            {item.plus < MAX_PLUS && <div className="text-xs text-emerald-300">ถ้าสำเร็จ: {statText(itemStats({ ...item, plus: item.plus + 1 }))}</div>}
            <div className="grid grid-cols-2 gap-2 text-sm bg-black/30 p-2">
              <span>โอกาสสำเร็จ</span><span className="font-pixel text-right text-emerald-300">{item.plus >= MAX_PLUS ? '—' : pct(item.plus)}</span>
              <span>Gold</span><span className="text-right"><Currency icon="gold" value={itemEnhanceGold(item.plus)} className="text-amber-300" /></span>
            </div>
            <p className="text-[11px] text-slate-400">ใช้ Gold อย่างเดียว · ล้มเหลว = เสีย Gold ไอเทมคงระดับเดิม</p>
            {inRun && <p className="text-[11px] text-amber-300">ใส่อยู่กับฮีโร่ที่กำลังสู้ — ค่าใหม่มีผลใน Run ถัดไป ⏳</p>}
            <Button color="brick" size="lg" onClick={enhance} disabled={item.plus >= MAX_PLUS || player.gold < itemEnhanceGold(item.plus)}>{item.plus >= MAX_PLUS ? 'MAX +10' : '🔨 ตีบวก'}</Button>
          </>
        ) : <p className="text-sm text-slate-500">เลือกไอเทม</p>}
      </Panel>
    </div>
  );
}

/** Expand team slots (UI 8.3, v3.1/v3.3): Best Wave + Gold, one slot at a time, confirm before paying. */
function TeamSlots({ player, act, open, setOutcome }) {
  const [confirm, setConfirm] = useState(false);
  const next = player.nextSlot;
  const waveOk = next && player.bestWave >= next.wave;
  const goldOk = next && player.gold >= next.cost;
  const buy = async () => {
    setConfirm(false);
    const data = await act(() => api.buyTeamSlot());
    if (data) setOutcome({ success: true, slot: data.slots ?? next.slots, id: Math.random() });
  };
  return (
    <div className="h-full flex flex-col items-center gap-4 p-2 overflow-auto scroll-thin">
      <div className="flex gap-6 text-sm">
        <span>ช่องทีมปัจจุบัน: <span className="font-pixel text-amber-300">{player.teamSlots} / 8</span></span>
        <span>Best Wave: <span className="font-pixel text-amber-300">{player.bestWave}</span></span>
      </div>
      <div className="flex gap-2">
        {player.slotUnlocks.map((u) => {
          const have = u.slots <= player.teamSlots;
          const isNext = next?.slots === u.slots;
          return (
            <div key={u.slots} title={have ? 'มีแล้ว' : `Best Wave ${u.wave} · ${u.cost.toLocaleString()} Gold`}
              className={`w-16 h-16 border-3 flex flex-col items-center justify-center font-pixel text-sm ${have ? 'bg-emerald-700/60 border-emerald-400' : isNext ? 'bg-amber-500/20 border-amber-300 animate-pulse' : 'bg-black/50 border-slate-700 text-slate-500'}`}>
              {have ? '✅' : isNext ? '' : <PixelIcon name="lock" size={14} />}<span>{u.slots}</span>
            </div>
          );
        })}
      </div>
      {next ? (
        <Panel className="w-full max-w-md p-4 flex flex-col gap-2">
          <div className="font-pixel text-lg text-amber-300">ช่องที่ {next.slots}</div>
          <div className="flex justify-between text-sm"><span>{waveOk ? '✅' : '❌'} Best Wave ถึง {next.wave}</span><span className="text-slate-400">(ตอนนี้ {player.bestWave})</span></div>
          <div className="flex justify-between text-sm"><span>{goldOk ? '✅' : '❌'} <Currency icon="gold" value={next.cost} className="text-amber-300" /></span><span className="text-slate-400">(มี {player.gold.toLocaleString()})</span></div>
          <Button color="brick" size="lg" disabled={!waveOk || !goldOk} onClick={() => setConfirm(true)}>🔨 ปลดล็อกช่องที่ {next.slots}</Button>
          {!waveOk && <p className="text-xs text-rose-300 text-center">ต้องถึง Wave {next.wave}</p>}
          {waveOk && !goldOk && <Button size="sm" color="gold" onClick={() => open('market', { tab: 'topup' })}>Gold ไม่พอ — เติม Gold</Button>}
          <p className="text-[11px] text-slate-400">ซื้อแล้วช่องใหม่ปลดล็อกทันที · ใส่ฮีโร่ได้เลย มีผลใน Run ถัดไป</p>
        </Panel>
      ) : <p className="text-emerald-300 font-pixel">ช่องทีมครบ 8 ช่องแล้ว</p>}
      <Confirm open={confirm} title={`ปลดล็อกช่องทีมที่ ${next?.slots}?`} okLabel="จ่ายและปลดล็อก" okColor="brick" onOk={buy} onCancel={() => setConfirm(false)}>
        <p>จ่าย <span className="font-pixel text-amber-300">{next?.cost.toLocaleString()} Gold</span> เพื่อปลดล็อกช่องทีมที่ {next?.slots}</p>
        <p className="text-xs text-slate-400">Gold คงเหลือหลังจ่าย: {(player.gold - (next?.cost ?? 0)).toLocaleString()}</p>
      </Confirm>
    </div>
  );
}

/** Blacksmith (UI 8): hero enhance, item enhance (Gold only), expand team slots. Gear moved to Heroes. */
export default function BlacksmithWindow({ arg, open }) {
  const { player, act } = usePlayer();
  const [tab, setTab] = useState(arg?.tab ?? 'hero');
  const [outcome, setOutcome] = useState(null);
  useEffect(() => {
    if (!outcome) return undefined;
    const t = setTimeout(() => setOutcome(null), 1500);
    return () => clearTimeout(t);
  }, [outcome]);
  return (
    <div className="h-full flex flex-col relative">
      <div className="flex gap-1 px-3 pt-2 items-center">
        {TABS.map(([id, label]) => <Button key={id} size="sm" color={tab === id ? 'brick' : 'dark'} onClick={() => setTab(id)}>{label}</Button>)}
        <span className="ml-auto text-[11px] text-slate-400">+1–3: 100% · +4–6: 75% · +7–8: 50% · +9–10: 30%</span>
      </div>
      <div className="flex-1 min-h-0 p-3">
        {tab === 'hero' && <HeroEnhance player={player} act={act} initialUid={arg?.uid} setOutcome={setOutcome} />}
        {tab === 'item' && <ItemEnhance player={player} act={act} initialUid={arg?.uid} setOutcome={setOutcome} />}
        {tab === 'slots' && <TeamSlots player={player} act={act} open={open} setOutcome={setOutcome} />}
      </div>
      <Outcome outcome={outcome} />
    </div>
  );
}
