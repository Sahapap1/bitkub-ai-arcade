import { useEffect, useMemo, useState } from 'react';
import { RARITY_COLOR, ENHANCE_SUCCESS, MAX_PLUS, heroEnhanceGold, itemEnhanceGold, itemEnhanceStones, ITEM_SLOTS } from '@pwd/shared/constants';
import { getHeroDef, itemName, itemIcon, itemStats, canUseWeapon, WEAPON_KINDS } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, HeroPortrait, Currency, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const TABS = [['hero', 'ตีบวกฮีโร่'], ['item', 'ตีบวกไอเทม'], ['equip', 'ใส่ไอเทม']];
const pct = (p) => `${Math.round((ENHANCE_SUCCESS[p] ?? 0) * 100)}%`;
const statText = (s) => Object.entries(s).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(' · ');

/** Big SUCCESS / FAIL feedback (UI doc 5.2 / 5.3). */
function Outcome({ outcome }) {
  if (!outcome) return null;
  return (
    <div key={outcome.id} className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
      <div className={`font-pixel text-5xl animate-pop drop-shadow-[4px_4px_0_#000] ${outcome.success ? 'text-amber-300' : 'text-slate-400 animate-shake'}`}>
        {outcome.success ? `SUCCESS! +${outcome.plus}` : 'FAILED'}
      </div>
    </div>
  );
}

function HeroEnhance({ player, act, initialUid, setOutcome }) {
  const sorted = useMemo(() => [...player.heroes].sort((a, b) => b.duplicates - a.duplicates || b.power - a.power), [player.heroes]);
  const [uid, setUid] = useState(initialUid ?? sorted[0]?.uid);
  const target = player.heroes.find((h) => h.uid === uid) ?? sorted[0];
  const fodders = player.heroes.filter((h) => h.uid !== target.uid && h.heroId === target.heroId && h.nft === target.nft && !h.locked)
    .sort((a, b) => Number(a.inTeam) - Number(b.inTeam) || a.plus - b.plus || a.level - b.level);
  const [fodderUid, setFodderUid] = useState(null);
  const fodder = fodders.find((f) => f.uid === fodderUid) ?? fodders[0];
  const cost = heroEnhanceGold(target.plus);
  const maxed = target.plus >= MAX_PLUS;

  const enhance = async () => {
    const data = await act(() => api.enhanceHero(target.uid, fodder.uid));
    if (data) setOutcome({ ...data, id: Math.random() });
  };

  return (
    <div className="flex gap-3 h-full min-h-0">
      <Panel className="flex-1 p-2 overflow-auto scroll-thin">
        <div className="flex flex-wrap gap-2">
          {sorted.map((h) => (
            <HeroPortrait key={h.uid} heroId={h.heroId} size={60} plus={h.plus} level={h.level} selected={h.uid === target.uid} dim={!h.duplicates} locked={h.locked} onClick={() => { setUid(h.uid); setFodderUid(null); }}>
              {h.duplicates > 0 && <span className="absolute -bottom-1.5 -right-1.5 bg-amber-400 text-black font-pixel text-[9px] px-1 border border-black">x{h.duplicates}</span>}
            </HeroPortrait>
          ))}
        </div>
      </Panel>
      <Panel className="w-[400px] shrink-0 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-around">
          <div className="flex flex-col items-center gap-1">
            <HeroPortrait heroId={target.heroId} size={84} plus={target.plus} />
            <span className="text-xs">{getHeroDef(target.heroId).name}</span>
          </div>
          <div className="font-pixel text-2xl text-amber-300">+{target.plus} ▶ +{Math.min(MAX_PLUS, target.plus + 1)}</div>
        </div>
        <div className="text-xs text-slate-400">วัตถุดิบ: ตัวซ้ำ ({target.nft ? 'NFT' : 'Free'}) ชนิดเดียวกัน</div>
        <div className="flex gap-2 flex-wrap min-h-16">
          {fodders.length ? fodders.map((f) => (
            <HeroPortrait key={f.uid} heroId={f.heroId} size={52} plus={f.plus} level={f.level} selected={f.uid === fodder?.uid} onClick={() => setFodderUid(f.uid)}>
              {f.inTeam && <span className="absolute top-0 left-0 bg-emerald-500 text-[8px] font-pixel px-0.5 text-black">TEAM</span>}
            </HeroPortrait>
          )) : <p className="text-sm text-slate-500">ไม่มีตัวซ้ำ — สุ่มเพิ่มที่ Shop</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm bg-black/30 p-2">
          <span>โอกาสสำเร็จ</span><span className="font-pixel text-right text-emerald-300">{maxed ? '—' : pct(target.plus)}</span>
          <span>ค่าใช้จ่าย</span><span className="text-right"><Currency icon="gold" value={cost} className="text-amber-300" /></span>
        </div>
        <p className="text-[11px] text-rose-300">⚠ ตัววัตถุดิบจะถูกใช้หายไปเสมอ แม้ตีบวกไม่สำเร็จ · ล้มเหลว = ระดับคงเดิม · Rarity ไม่เปลี่ยน</p>
        {fodder?.inTeam && <p className="text-[11px] text-amber-300">ตัววัตถุดิบนี้อยู่ในทีม จะถูกถอดออกจากทีม</p>}
        <Button color="brick" size="lg" disabled={!fodder || maxed || target.locked || player.gold < cost} onClick={enhance}>
          {maxed ? 'MAX +10' : target.locked ? 'อยู่ใน RUN' : '⚒ ENHANCE'}
        </Button>
      </Panel>
    </div>
  );
}

function ItemEnhance({ player, act, setOutcome }) {
  const [slot, setSlot] = useState('all');
  const owner = (uid) => player.heroes.find((h) => Object.values(h.equip).includes(uid));
  const items = player.items.filter((i) => slot === 'all' || i.slot === slot).sort((a, b) => Object.keys(RARITY_COLOR).indexOf(b.rarity) - Object.keys(RARITY_COLOR).indexOf(a.rarity) || b.plus - a.plus);
  const [uid, setUid] = useState(items[0]?.uid);
  const item = player.items.find((i) => i.uid === uid);

  const enhance = async () => {
    const data = await act(() => api.enhanceItem(item.uid));
    if (data) setOutcome({ ...data, id: Math.random() });
  };

  return (
    <div className="flex gap-3 h-full min-h-0">
      <Panel className="flex-1 p-2 flex flex-col min-h-0">
        <div className="flex gap-1 mb-2">
          {['all', ...ITEM_SLOTS].map((s) => <Button key={s} size="sm" color={slot === s ? 'brick' : 'dark'} onClick={() => setSlot(s)}>{s}</Button>)}
          <div className="flex-1" />
          <Currency icon="stone" value={player.stones} className="text-violet-300 text-sm" />
        </div>
        <div className="flex-1 overflow-auto scroll-thin grid grid-cols-2 lg:grid-cols-3 gap-1.5 content-start">
          {items.map((it) => (
            <button key={it.uid} type="button" onClick={() => setUid(it.uid)} className={`text-left text-xs p-1.5 bg-black/40 border-2 ${it.uid === uid ? 'border-white' : 'border-transparent'}`} style={{ color: RARITY_COLOR[it.rarity] }}>
              {itemIcon(it)} {itemName(it)} {it.plus > 0 && <span className="text-amber-300">+{it.plus}</span>}
              {owner(it.uid) && <span className="block text-[10px] text-slate-400">ใส่อยู่: {getHeroDef(owner(it.uid).heroId).name}</span>}
            </button>
          ))}
          {!items.length && <p className="text-sm text-slate-500 p-3 col-span-full">ยังไม่มีไอเทม — ไอเทมดรอปจาก Wave Run (บอสดรอปแน่นอน)</p>}
        </div>
      </Panel>
      <Panel className="w-[400px] shrink-0 p-4 flex flex-col gap-3">
        {item ? (
          <>
            <div className="text-lg" style={{ color: RARITY_COLOR[item.rarity] }}>{itemIcon(item)} {itemName(item)} <span className="font-pixel text-amber-300">+{item.plus}</span></div>
            <div className="text-xs text-slate-300">ตอนนี้: {statText(itemStats(item))}</div>
            {item.plus < MAX_PLUS && <div className="text-xs text-emerald-300">ถ้าสำเร็จ: {statText(itemStats({ ...item, plus: item.plus + 1 }))}</div>}
            <div className="grid grid-cols-2 gap-2 text-sm bg-black/30 p-2">
              <span>โอกาสสำเร็จ</span><span className="font-pixel text-right text-emerald-300">{item.plus >= MAX_PLUS ? '—' : pct(item.plus)}</span>
              <span>Gold</span><span className="text-right"><Currency icon="gold" value={itemEnhanceGold(item.plus)} className="text-amber-300" /></span>
              <span>หินตีบวก</span><span className="text-right"><Currency icon="stone" value={`${itemEnhanceStones(item.plus)} / ${player.stones}`} className="text-violet-300" /></span>
            </div>
            <p className="text-[11px] text-slate-400">ล้มเหลว = ระดับคงเดิม · ใช้วัตถุดิบร่วมชนิดเดียวสำหรับทุกไอเทม</p>
            <Button color="brick" size="lg" onClick={enhance} disabled={item.plus >= MAX_PLUS || player.stones < itemEnhanceStones(item.plus) || player.gold < itemEnhanceGold(item.plus)}>⚒ ENHANCE</Button>
          </>
        ) : <p className="text-sm text-slate-500">เลือกไอเทม</p>}
      </Panel>
    </div>
  );
}

function Equip({ player, act, initialUid }) {
  const heroes = useMemo(() => [...player.heroes].sort((a, b) => Number(b.inTeam) - Number(a.inTeam) || b.power - a.power), [player.heroes]);
  const [uid, setUid] = useState(initialUid ?? player.team[0]);
  const [slot, setSlot] = useState('weapon');
  const hero = player.heroes.find((h) => h.uid === uid) ?? heroes[0];
  const cls = getHeroDef(hero.heroId).class;
  const owner = (itemUid) => player.heroes.find((h) => h.equip[slot] === itemUid);
  const inv = player.items.filter((i) => i.slot === slot);

  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <Panel className="p-2 flex gap-2 overflow-x-auto scroll-thin shrink-0">
        {heroes.map((h) => <HeroPortrait key={h.uid} heroId={h.heroId} size={48} plus={h.plus} selected={h.uid === hero.uid} locked={h.locked} onClick={() => setUid(h.uid)} />)}
      </Panel>
      <div className="flex gap-3 flex-1 min-h-0">
        <Panel className="w-[300px] shrink-0 p-3 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <img src={heroImage(hero.heroId)} alt="" className="pixelated w-16 h-16" />
            <div><div className="font-pixel text-sm">{getHeroDef(hero.heroId).name}</div><div className="text-[11px] text-slate-400">อาวุธที่ใช้ได้: {Object.entries(WEAPON_KINDS).filter(([k]) => canUseWeapon(cls, k)).map(([, v]) => v.label).join(', ')}</div></div>
          </div>
          {ITEM_SLOTS.map((s) => {
            const it = player.items.find((i) => i.uid === hero.equip[s]);
            return (
              <button key={s} type="button" onClick={() => setSlot(s)} className={`text-left p-2 bg-black/40 border-2 ${slot === s ? 'border-amber-300' : 'border-line'}`}>
                <div className="font-pixel text-[10px] text-slate-400 uppercase">{s}</div>
                {it ? <div className="text-xs" style={{ color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)} {it.plus > 0 && `+${it.plus}`}</div> : <div className="text-xs text-slate-600">— ว่าง —</div>}
              </button>
            );
          })}
          <div className="text-xs text-slate-300">Power <span className="font-pixel text-amber-300">{hero.power}</span></div>
          <div className="flex gap-2 mt-auto">
            <Button size="sm" color="green" disabled={hero.locked} onClick={() => act(() => api.autoEquip([hero.uid]))}>Auto ตัวนี้</Button>
            <Button size="sm" color="blue" onClick={() => act(() => api.autoEquip(player.team))}>Auto ทั้งทีม</Button>
          </div>
          {hero.locked && <p className="text-[11px] text-orange-300">อยู่ใน Run — เปลี่ยนอุปกรณ์ไม่ได้</p>}
        </Panel>
        <Panel className="flex-1 p-2 overflow-auto scroll-thin">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5">
            {hero.equip[slot] && <Button size="sm" color="dark" disabled={hero.locked} onClick={() => act(() => api.equip(hero.uid, slot, null))}>ถอด {slot}</Button>}
            {inv.map((it) => {
              const usable = slot !== 'weapon' || canUseWeapon(cls, it.kind);
              const o = owner(it.uid);
              return (
                <button key={it.uid} type="button" disabled={!usable || hero.locked || o?.uid === hero.uid} onClick={() => act(() => api.equip(hero.uid, slot, it.uid))}
                  className={`text-left text-xs p-1.5 bg-black/40 border-2 border-transparent hover:border-white disabled:opacity-40 disabled:hover:border-transparent ${o?.uid === hero.uid ? 'border-amber-300!' : ''}`} style={{ color: RARITY_COLOR[it.rarity] }}>
                  {itemIcon(it)} {itemName(it)} {it.plus > 0 && <span className="text-amber-300">+{it.plus}</span>}
                  <span className="block text-[10px] text-slate-400">{statText(itemStats(it))}</span>
                  {!usable && <span className="block text-[10px] text-rose-400">Class นี้ใช้ไม่ได้</span>}
                  {o && o.uid !== hero.uid && <span className="block text-[10px] text-slate-500">ใส่อยู่: {getHeroDef(o.heroId).name}</span>}
                </button>
              );
            })}
          </div>
          {!inv.length && <p className="text-sm text-slate-500 p-3">ยังไม่มีไอเทมช่องนี้ — ไอเทมดรอปจาก Wave Run</p>}
        </Panel>
      </div>
    </div>
  );
}

export default function BlacksmithPage({ go, arg }) {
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
      <PageHeader title="BLACKSMITH" color="#f87171" onBack={() => go('lobby')} player={player}>
        <Currency icon="stone" value={player.stones} className="text-violet-300 text-sm" />
      </PageHeader>
      <div className="flex gap-1 px-3 pt-3">
        {TABS.map(([id, label]) => <Button key={id} color={tab === id ? 'brick' : 'dark'} onClick={() => setTab(id)}>{label}</Button>)}
        <span className="ml-auto self-center text-xs text-slate-400 flex items-center gap-1"><PixelIcon name="hammer" size={14} /> +1–3: 100% · +4–6: 75% · +7–8: 50% · +9–10: 30%</span>
      </div>
      <div className="flex-1 min-h-0 p-3">
        {tab === 'hero' && <HeroEnhance player={player} act={act} initialUid={arg?.uid} setOutcome={setOutcome} />}
        {tab === 'item' && <ItemEnhance player={player} act={act} setOutcome={setOutcome} />}
        {tab === 'equip' && <Equip player={player} act={act} initialUid={arg?.uid} />}
      </div>
      <Outcome outcome={outcome} />
    </div>
  );
}
