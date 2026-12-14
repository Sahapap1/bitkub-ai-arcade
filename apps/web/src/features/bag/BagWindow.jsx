import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, CLASSES, ITEM_GOLD_VALUE } from '@pwd/shared/constants';
import { itemName, itemIcon, itemStats, getHeroDef, CLASS_INFO, classesForWeapon, SLOT_LABEL, canUseWeapon } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, Modal, RarityTag } from '../../components/ui.jsx';

const statText = (s) => Object.entries(s).map(([k, v]) => `${k.toUpperCase()} +${v}${k === 'crit' ? '%' : ''}`).join('  ');

/** Bag (UI 6): every item from the fight lands here at once. Weapons and armor only (v3.0). */
export default function BagWindow({ open }) {
  const { player, act } = usePlayer();
  const [tab, setTab] = useState('all');
  const [rarity, setRarity] = useState('all');
  const [cls, setCls] = useState('all');
  const [sort, setSort] = useState('new');
  const [uid, setUid] = useState(null);
  const [expand, setExpand] = useState(false);
  const newOnOpen = useRef(new Set(player.items.filter((i) => i.isNew).map((i) => i.uid)));

  useEffect(() => {
    if (newOnOpen.current.size) act(() => api.markItemsSeen());
  }, [act]);

  const owner = (itemUid) => player.heroes.find((h) => Object.values(h.equip).includes(itemUid));
  const list = useMemo(() => player.items
    .filter((i) => tab === 'all' || i.slot === tab)
    .filter((i) => rarity === 'all' || i.rarity === rarity)
    .filter((i) => cls === 'all' || i.slot !== 'weapon' || canUseWeapon(cls, i.kind))
    .sort(sort === 'new'
      ? (a, b) => Number(newOnOpen.current.has(b.uid)) - Number(newOnOpen.current.has(a.uid)) || player.items.indexOf(b) - player.items.indexOf(a)
      : (a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.plus - a.plus), [player.items, tab, rarity, cls, sort]);

  const item = player.items.find((i) => i.uid === uid) ?? list[0];
  const { used, max } = player.bag;
  const fill = used >= max ? 'text-rose-400' : used >= max - 5 ? 'text-yellow-300' : 'text-slate-200';
  const wearer = item && owner(item.uid);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-3 pt-2">
        <span className={`font-pixel text-sm ${fill}`}>({used} / {max})</span>
        <Button size="sm" color="leather" onClick={() => setExpand(true)}>＋ขยาย</Button>
        {used >= max && <span className="text-[11px] text-rose-300">Bag เต็ม — ไอเทมใหม่จะถูกแปลงเป็น Gold อัตโนมัติ</span>}
      </div>
      <div className="flex-1 min-h-0 flex gap-3 p-3">
        <Panel className="flex-1 min-w-0 flex flex-col p-2">
          <div className="flex gap-1 mb-2 flex-wrap items-center">
            {['all', 'weapon', 'armor'].map((t) => <Button key={t} size="sm" color={tab === t ? 'leather' : 'dark'} onClick={() => setTab(t)}>{t === 'all' ? 'ทั้งหมด' : SLOT_LABEL[t]}</Button>)}
            <div className="flex-1" />
            <select value={rarity} onChange={(e) => setRarity(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
              <option value="all">ทุก Rarity</option>
              {RARITIES.map((r) => <option key={r} value={r}>{RARITY_LABEL[r]}</option>)}
            </select>
            <select value={cls} onChange={(e) => setCls(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
              <option value="all">ทุก Class</option>
              {CLASSES.map((c) => <option key={c} value={c}>{CLASS_INFO[c].label}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
              <option value="new">ใหม่ก่อน</option><option value="rarity">Rarity</option>
            </select>
          </div>
          <div className="flex-1 overflow-auto scroll-thin">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5 p-1">
              {list.map((it) => (
                <button key={it.uid} type="button" onClick={() => setUid(it.uid)} title={itemName(it)}
                  className={`relative aspect-square bg-black/50 border-3 flex items-center justify-center text-2xl hover:brightness-125 ${item?.uid === it.uid ? 'outline-2 outline-white' : ''}`}
                  style={{ borderColor: RARITY_COLOR[it.rarity] }}>
                  {itemIcon(it)}
                  {it.plus > 0 && <span className="absolute top-0 right-0.5 font-pixel text-[9px] text-amber-300">+{it.plus}</span>}
                  {newOnOpen.current.has(it.uid) && <span className="absolute top-0.5 left-0.5 w-2 h-2 rounded-full bg-rose-500" />}
                  {owner(it.uid) && <span className="absolute bottom-0 right-0.5 text-[8px] font-pixel text-emerald-300">E</span>}
                </button>
              ))}
              {Array.from({ length: tab === 'all' && rarity === 'all' && cls === 'all' ? Math.max(0, max - used) : 0 }, (_, i) => (
                <div key={`empty${i}`} className="aspect-square bg-black/25 border-2 border-line/50" />
              ))}
            </div>
            {!player.items.length && <p className="text-sm text-slate-500 p-3">ยังไม่มีไอเทม — ไอเทมดรอปจากการสู้ (บอสดรอปบ่อยกว่า)</p>}
          </div>
        </Panel>
        <Panel className="w-[320px] shrink-0 p-3 flex flex-col gap-2">
          {item ? (
            <>
              <div className="text-lg" style={{ color: RARITY_COLOR[item.rarity] }}>{itemIcon(item)} {itemName(item)} {item.plus > 0 && <span className="font-pixel text-amber-300">+{item.plus}</span>}</div>
              <div className="flex gap-1.5 items-center"><RarityTag rarity={item.rarity} /><span className="text-xs text-slate-300">{SLOT_LABEL[item.slot]}</span></div>
              <div className="text-sm font-pixel text-emerald-300">{statText(itemStats(item))}</div>
              {item.slot === 'weapon'
                ? <div className="text-xs text-slate-300">ใช้ได้กับ: {classesForWeapon(item.kind).map((c) => CLASS_INFO[c].label).join(', ')}</div>
                : <div className="text-xs text-slate-300">ใช้ได้ทุก Class</div>}
              <div className="text-xs text-slate-400">ใส่อยู่: {wearer ? getHeroDef(wearer.heroId).name : '—'}</div>
              <div className="text-[11px] text-slate-500">มูลค่าเมื่อ Bag เต็ม: {ITEM_GOLD_VALUE[item.rarity]} Gold</div>
              <div className="flex gap-2 mt-auto">
                <Button color="brick" size="sm" className="flex-1" onClick={() => open('blacksmith', { tab: 'item', uid: item.uid })}>ตีบวก →</Button>
                <Button color="blue" size="sm" className="flex-1" onClick={() => open('heroes', { uid: wearer?.uid, gear: true, itemSlot: item.slot })}>ใส่ให้ฮีโร่ →</Button>
              </div>
            </>
          ) : <p className="text-sm text-slate-500">เลือกไอเทม</p>}
        </Panel>
      </div>
      <Modal open={expand} onClose={() => setExpand(false)} title="ขยาย Bag" className="w-full max-w-sm">
        <p className="text-sm text-slate-300">ซื้อช่องเพิ่มด้วยเงิน crypto ผ่าน Wallet — เปิดใน Phase 3 (ราคาและจำนวนช่องต่อครั้งยังไม่สรุป ❓)</p>
        <div className="flex gap-2 mt-4 justify-end">
          <Button color="gold" disabled>เชื่อม Wallet (Phase 3)</Button>
          <Button color="dark" onClick={() => setExpand(false)}>ปิด</Button>
        </div>
      </Modal>
    </div>
  );
}
