import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, ITEM_SLOTS } from '@pwd/shared/constants';
import { itemName, itemIcon, itemStats, getHeroDef, CLASS_INFO, classesForWeapon, SLOT_LABEL } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, Modal, RarityTag, Confirm, UiIcon } from '../../components/ui.jsx';
import ItemIcon from '../../components/ItemIcon.jsx';
import { statText } from '../heroes/GearPanel.jsx';

/**
 * Bag (UI v5.3 5): 100 slots. Row 1 = 6 category tabs; row 2 = one row of rarity pills. No class filter or sort list
 * (removed at the owner's request): items are always newest first. Epic+ items are NFTs and can go to the Market.
 */
export default function BagWindow({ open }) {
  const { player, act, notify } = usePlayer();
  const [selling, setSelling] = useState(null);
  const sellForGold = async () => {
    const it = selling;
    setSelling(null);
    const data = await act(() => api.sellItem(it.uid));
    if (data) { notify(`Sold ${itemName(it)} for ${data.gold.toLocaleString()} Gold`, 'info'); setUid(null); }
  };
  const [tab, setTab] = useState('all');
  const [rarity, setRarity] = useState('all');
  const [uid, setUid] = useState(null);
  const [expand, setExpand] = useState(false);
  const newOnOpen = useRef(new Set(player.items.filter((i) => i.isNew).map((i) => i.uid)));

  useEffect(() => {
    if (newOnOpen.current.size) act(() => api.markItemsSeen());
  }, [act]);

  const owner = (itemUid) => player.heroes.find((h) => Object.values(h.equip).includes(itemUid));
  // Newest first (items seen for the first time on top).
  const list = useMemo(() => player.items
    .filter((i) => tab === 'all' || i.slot === tab)
    .filter((i) => rarity === 'all' || i.rarity === rarity)
    .sort((a, b) => Number(newOnOpen.current.has(b.uid)) - Number(newOnOpen.current.has(a.uid)) || player.items.indexOf(b) - player.items.indexOf(a)),
  [player.items, tab, rarity]);

  const item = player.items.find((i) => i.uid === uid) ?? list[0];
  const { used, max } = player.bag;
  const fill = used >= max ? 'text-rose-400' : used >= 90 ? 'text-yellow-300' : 'text-slate-200';
  const wearer = item && owner(item.uid);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 px-5 pt-3">
        <span className={`font-pixel text-lg ${fill}`}>BAG {used}/{max}</span>
        <Button size="sm" color="leather" onClick={() => setExpand(true)}>＋Expand</Button>
        {used >= max && <span className="text-[11px] text-rose-300">Bag full — new items are converted to Gold automatically</span>}
      </div>
      <div className="flex-1 min-h-0 flex gap-[clamp(12px,1vw,20px)] p-[clamp(12px,1.25vw,24px)] pt-3">
        <Panel className="flex-1 min-w-0 flex flex-col p-[clamp(10px,1vw,20px)]">
          {/* Row 1: 6 category tabs (UI v5.3 5). */}
          <div className="flex gap-[clamp(6px,0.6vw,12px)] mb-2.5 flex-wrap items-center">
            {['all', ...ITEM_SLOTS].map((t) => <Button key={t} color={tab === t ? 'leather' : 'dark'} onClick={() => setTab(t)}>{t === 'all' ? 'All' : <span className="inline-flex items-center gap-1.5"><UiIcon name={`slot_${t}`} size="1.5em" />{SLOT_LABEL[t]}</span>}</Button>)}
          </div>
          {/* Row 2: one row of rarity pills. */}
          <div className="flex gap-[clamp(6px,0.6vw,12px)] mb-3 items-center">
            {['all', ...RARITIES].map((r) => (
              <Button key={r} size="sm" color={rarity === r ? 'leather' : 'dark'} onClick={() => setRarity(r)}
                style={rarity === r || r === 'all' ? undefined : { color: RARITY_COLOR[r] }}>{r === 'all' ? 'All' : RARITY_LABEL[r]}</Button>
            ))}
          </div>
          <div className="flex-1 overflow-auto scroll-thin">
            {/* 96×96 slots, 64 px icons, 16 px gaps on 1920×1080 (UI v5.3 5). */}
            <div className="grid grid-cols-[repeat(auto-fill,clamp(64px,5vw,96px))] gap-[clamp(10px,0.85vw,16px)] p-1">
              {list.map((it) => (
                <button key={it.uid} type="button" onClick={() => setUid(it.uid)} title={itemName(it)}
                  className={`relative aspect-square bg-black/50 border-3 flex items-center justify-center hover:brightness-125 ${item?.uid === it.uid ? 'outline-2 outline-white' : ''}`}
                  style={{ borderColor: RARITY_COLOR[it.rarity] }}>
                  <ItemIcon item={it} size="72%" />
                  {it.plus > 0 && <span className="absolute top-0 right-0.5 font-pixel text-[9px] text-amber-300">+{it.plus}</span>}
                  {newOnOpen.current.has(it.uid) && <span className="absolute top-0.5 left-0.5 w-2 h-2 rounded-full bg-rose-500" />}
                  {owner(it.uid) && <span className="absolute bottom-0 right-0.5 text-[8px] font-pixel text-emerald-300">E</span>}
                  {it.nft && <span className="absolute bottom-0 left-0.5 text-[7px] font-pixel text-cyan-300">NFT</span>}
                </button>
              ))}
              {Array.from({ length: tab === 'all' && rarity === 'all' ? Math.max(0, max - used) : 0 }, (_, i) => (
                <div key={`empty${i}`} className="aspect-square bg-black/25 border-2 border-line/50" />
              ))}
            </div>
            {!player.items.length && <p className="text-sm text-slate-500 p-3">No items yet — farm Maps 3–5 for weapons and armor (bosses drop more)</p>}
          </div>
        </Panel>
        <Panel className="w-[clamp(220px,15vw,360px)] shrink-0 p-[clamp(10px,1.1vw,22px)] flex flex-col gap-[clamp(6px,1.1vh,12px)] overflow-y-auto scroll-thin">
          {item ? (
            <>
              <div className="flex justify-center py-1.5 bg-black/40 border-2 border-black shrink-0"><ItemIcon item={item} size="min(clamp(56px,5vw,96px),8vh)" /></div>
              <div className="text-lg" style={{ color: RARITY_COLOR[item.rarity] }}>{itemName(item)} {item.plus > 0 && <span className="font-pixel text-amber-300">+{item.plus}</span>}</div>
              <div className="flex gap-1.5 items-center"><RarityTag rarity={item.rarity} />{item.nft && <span className="font-pixel text-[10px] px-1.5 py-0.5 bg-cyan-500 text-cyan-950">NFT</span>}<span className="text-xs text-slate-300"><UiIcon name={`slot_${item.slot}`} size="1.4em" /> {SLOT_LABEL[item.slot]}</span></div>
              <div className="text-sm font-pixel text-emerald-300">{statText(itemStats(item))}</div>
              {item.slot === 'weapon'
                ? <div className="text-xs text-slate-300">Usable by: {classesForWeapon(item.kind).map((c) => CLASS_INFO[c].label).join(', ')}</div>
                : <div className="text-xs text-slate-300">Usable by any Class</div>}
              <div className="text-xs text-slate-400">Equipped by: {wearer ? getHeroDef(wearer.heroId).name : '—'}</div>
              <div className="text-[11px] text-slate-500" title="Also what a drop is worth when the Bag is full">Sell value: {item.sellGold.toLocaleString()} Gold</div>
              {/* Actions: one full-width button per row so the label always stays inside its frame (narrow panel). */}
              <div className="flex flex-col gap-2 mt-auto">
                <Button color="brick" size="sm" className="w-full whitespace-nowrap" onClick={() => open('blacksmith', { tab: 'item', uid: item.uid })}>Enhance →</Button>
                <Button color="blue" size="sm" className="w-full whitespace-nowrap" onClick={() => open('heroes', { uid: wearer?.uid, gear: true, itemSlot: item.slot })}>Equip on Hero →</Button>
                {/* Dual Sell (UI v5.2 5): Gold for any unequipped item; Market for unequipped Epic+ only. */}
                <span className="block" title={item.sellBlock ?? `Sell for ${item.sellGold.toLocaleString()} Gold`}>
                  <Button color={item.sellBlock ? 'gray' : 'gold'} size="sm" className="w-full whitespace-nowrap inline-flex items-center justify-center gap-1.5" disabled={Boolean(item.sellBlock)} onClick={() => setSelling(item)}>
                    Sell for Gold <UiIcon name="gold" size="1.3em" />{item.sellGold.toLocaleString()}
                  </Button>
                </span>
                <span className="block" title={!item.nft ? 'Only Epic+ items can be sold on Market' : item.sellBlock ?? 'List on the Item Market'}>
                  <Button color={item.nft && !item.sellBlock ? 'red' : 'gray'} size="sm" className="w-full whitespace-nowrap" disabled={!item.nft || Boolean(item.sellBlock)}
                    onClick={() => open('market', { tab: 'items', uid: item.uid })}>Sell on Market →</Button>
                </span>
              </div>
              {item.sellBlock && <p className="text-[11px] text-orange-300">⚔ {item.sellBlock}</p>}
            </>
          ) : <p className="text-sm text-slate-500">Select an item</p>}
        </Panel>
      </div>
      <Modal open={expand} onClose={() => setExpand(false)} title="Expand Bag" className="w-full max-w-sm">
        <p className="text-sm text-slate-300">Buy more slots with crypto via Wallet — Phase 3 (price and slots per purchase still open ❓)</p>
        <div className="flex gap-2 mt-4 justify-end">
          <Button color="gold" disabled>Connect Wallet (Phase 3)</Button>
          <Button color="dark" onClick={() => setExpand(false)}>Close</Button>
        </div>
      </Modal>
      <Confirm open={Boolean(selling)} title="Sell for Gold?" okLabel="Sell" okColor="gold" onOk={sellForGold} onCancel={() => setSelling(null)}>
        {selling && (
          <>
            <p>Sell <span style={{ color: RARITY_COLOR[selling.rarity] }}>{itemName(selling)}{selling.plus ? ` +${selling.plus}` : ''}</span> for <span className="font-pixel text-amber-300">{selling.sellGold.toLocaleString()} Gold</span>?</p>
            <p className="text-xs text-slate-400">This cannot be undone.</p>
            {selling.nft && <p className="text-xs text-rose-400">⚠ This is a tradable NFT — selling for Gold burns it. It can no longer be sold on the Market.</p>}
          </>
        )}
      </Confirm>
    </div>
  );
}
