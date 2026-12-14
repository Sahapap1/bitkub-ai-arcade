import { useEffect, useMemo, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, ENHANCE_SUCCESS, MAX_PLUS, heroEnhanceGold, itemEnhanceGold, ITEM_SLOTS } from '@pwd/shared/constants';
import { getHeroDef, itemName, itemIcon, itemStats, canUseWeapon, WEAPON_KINDS, heroStats, SLOT_LABEL } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, HeroPortrait, Currency, Confirm } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const TABS = [['hero', 'ตีบวกฮีโร่'], ['item', 'ตีบวกไอเทม'], ['equip', 'สวมใส่ไอเทม']];
const pct = (p) => `${Math.round((ENHANCE_SUCCESS[p] ?? 0) * 100)}%`;
const statText = (s) => Object.entries(s).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(' · ');
const rank = (r) => RARITIES.indexOf(r);

/** Big SUCCESS / FAIL feedback (UI 8.4). */
function Outcome({ outcome }) {
  if (!outcome) return null;
  return (
    <div key={outcome.id} className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
      <div className={`font-pixel text-5xl animate-pop drop-shadow-[4px_4px_0_#000] ${outcome.success ? 'text-amber-300' : 'text-slate-400 animate-shake'}`}>
        {outcome.success ? `SUCCESS! +${outcome.plus}` : 'ล้มเหลว'}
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

function Equip({ player, act, initialSlot }) {
  const [scope, setScope] = useState('team');
  const heroes = useMemo(() => [...player.heroes].filter((h) => scope === 'all' || h.inTeam).sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || b.power - a.power), [player.heroes, scope]);
  const [uid, setUid] = useState(player.team[0]);
  const [slot, setSlot] = useState(initialSlot ?? 'weapon');
  const [usableOnly, setUsableOnly] = useState(true);
  const [move, setMove] = useState(null); // { item, from }
  const hero = player.heroes.find((h) => h.uid === uid) ?? heroes[0];
  const cls = getHeroDef(hero.heroId).class;
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const owner = (itemUid) => player.heroes.find((h) => h.equip[slot] === itemUid);
  const inv = player.items.filter((i) => i.slot === slot && (!usableOnly || slot !== 'weapon' || canUseWeapon(cls, i.kind)))
    .sort((a, b) => rank(b.rarity) - rank(a.rarity) || b.plus - a.plus);
  const powerWith = (itemUid) => heroStats({ ...hero, equip: { ...hero.equip, [slot]: itemUid } }, items);

  const equip = (it) => {
    const o = owner(it.uid);
    if (o && o.uid !== hero.uid) setMove({ item: it, from: o });
    else act(() => api.equip(hero.uid, slot, it.uid));
  };

  return (
    <div className="flex gap-3 h-full min-h-0">
      <Panel className="w-[170px] shrink-0 p-2 flex flex-col min-h-0">
        <div className="flex mb-2">
          <Button size="sm" color={scope === 'team' ? 'brick' : 'dark'} onClick={() => setScope('team')}>ทีม</Button>
          <Button size="sm" color={scope === 'all' ? 'brick' : 'dark'} onClick={() => setScope('all')}>ทั้งหมด</Button>
        </div>
        <div className="flex-1 overflow-auto scroll-thin flex flex-wrap gap-1.5 content-start">
          {heroes.map((h) => <HeroPortrait key={h.uid} heroId={h.heroId} size={46} plus={h.plus} selected={h.uid === hero.uid} onClick={() => setUid(h.uid)} />)}
        </div>
      </Panel>
      <Panel className="w-[260px] shrink-0 p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <img src={heroImage(hero.heroId)} alt="" className="pixelated w-16 h-16" />
          <div><div className="font-pixel text-sm">{getHeroDef(hero.heroId).name}</div><div className="text-[11px] text-slate-400">อาวุธที่ใช้ได้: {Object.entries(WEAPON_KINDS).filter(([k]) => canUseWeapon(cls, k)).map(([, v]) => v.label).join(', ')}</div></div>
        </div>
        {ITEM_SLOTS.map((s) => {
          const it = items.get(hero.equip[s]);
          return (
            <button key={s} type="button" onClick={() => setSlot(s)} className={`text-left p-2 bg-black/40 border-2 ${slot === s ? 'border-amber-300' : 'border-line'}`}>
              <div className="font-pixel text-[10px] text-slate-400">{s === 'weapon' ? '⚔' : '🛡'} {SLOT_LABEL[s]}</div>
              {it ? <div className="text-xs" style={{ color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)} {it.plus > 0 && `+${it.plus}`}</div> : <div className="text-xs text-slate-600">— ว่าง —</div>}
            </button>
          );
        })}
        <div className="text-xs text-slate-300">ATK <span className="font-pixel">{hero.stats.atk}</span> · HP <span className="font-pixel">{hero.stats.hp}</span> · Power <span className="font-pixel text-amber-300">{hero.power}</span></div>
        {hero.inRun && <p className="text-[11px] text-amber-300">ⓘ ฮีโร่ตัวนี้กำลังสู้ — จะมีผลใน Run ถัดไป</p>}
        <div className="flex flex-col gap-1.5 mt-auto">
          <div className="flex gap-1.5">
            <Button size="sm" color="dark" className="flex-1" onClick={() => ITEM_SLOTS.forEach((s) => hero.equip[s] && act(() => api.equip(hero.uid, s, null)))}>ถอดทั้งหมด</Button>
            <Button size="sm" color="green" className="flex-1" onClick={() => act(() => api.autoEquip([hero.uid]))}>ใส่อัตโนมัติ</Button>
          </div>
          <Button size="sm" color="blue" onClick={() => act(() => api.autoEquip(player.team))}>ใส่อัตโนมัติทั้งทีม</Button>
        </div>
      </Panel>
      <Panel className="flex-1 p-2 flex flex-col min-h-0">
        <div className="flex gap-1 mb-2 items-center">
          {ITEM_SLOTS.map((s) => <Button key={s} size="sm" color={slot === s ? 'brick' : 'dark'} onClick={() => setSlot(s)}>{SLOT_LABEL[s]}</Button>)}
          <label className="ml-auto text-xs flex items-center gap-1"><input type="checkbox" checked={usableOnly} onChange={(e) => setUsableOnly(e.target.checked)} />ใช้ได้เท่านั้น</label>
        </div>
        <div className="flex-1 overflow-auto scroll-thin grid grid-cols-2 gap-1.5 content-start">
          {inv.map((it) => {
            const usable = slot !== 'weapon' || canUseWeapon(cls, it.kind);
            const o = owner(it.uid);
            const mine = o?.uid === hero.uid;
            const delta = powerWith(it.uid).atk - hero.stats.atk + (powerWith(it.uid).hp - hero.stats.hp) / 10;
            return (
              <button key={it.uid} type="button" disabled={!usable || mine} onClick={() => equip(it)}
                title={`ATK ${hero.stats.atk} → ${powerWith(it.uid).atk} · HP ${hero.stats.hp} → ${powerWith(it.uid).hp}`}
                className={`text-left text-xs p-1.5 bg-black/40 border-2 hover:border-white disabled:opacity-40 disabled:hover:border-transparent ${mine ? 'border-amber-300' : 'border-transparent'}`} style={{ color: RARITY_COLOR[it.rarity] }}>
                {itemIcon(it)} {itemName(it)} {it.plus > 0 && <span className="text-amber-300">+{it.plus}</span>} {!usable && '🚫'}
                <span className="block text-[10px] text-slate-400">{statText(itemStats(it))}</span>
                {usable && !mine && <span className={`block text-[10px] ${delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{delta >= 0 ? '▲ ดีขึ้น' : '▼ แย่ลง'}</span>}
                {o && !mine && <span className="block text-[10px] text-slate-500">ใส่อยู่: {getHeroDef(o.heroId).name}</span>}
              </button>
            );
          })}
          {!inv.length && <p className="text-sm text-slate-500 p-3 col-span-full">ยังไม่มี{SLOT_LABEL[slot]}ที่ใช้ได้ — ไอเทมดรอปจากการสู้</p>}
        </div>
      </Panel>
      <Confirm open={Boolean(move)} title="ย้ายไอเทม?" okLabel="ย้าย" okColor="brick"
        onOk={() => { act(() => api.equip(hero.uid, slot, move.item.uid)); setMove(null); }} onCancel={() => setMove(null)}>
        {move && <p>ย้าย {itemName(move.item)} จาก {getHeroDef(move.from.heroId).name} ใช่ไหม</p>}
      </Confirm>
    </div>
  );
}

/** Blacksmith (UI 8): hero enhance, item enhance (Gold only), equip — only here. */
export default function BlacksmithWindow({ arg }) {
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
        {tab === 'equip' && <Equip player={player} act={act} initialSlot={arg?.itemSlot} />}
      </div>
      <Outcome outcome={outcome} />
    </div>
  );
}
