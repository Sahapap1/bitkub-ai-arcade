import { useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, ITEM_SLOTS } from '@pwd/shared/constants';
import { getHeroDef, itemName, itemIcon, itemStats, canUseWeapon, WEAPON_KINDS, heroStats, SLOT_LABEL, SLOT_ICON } from '@pwd/game-rules';
import { api } from '../../services/api.js';
import { Button, Panel, Confirm, UiIcon } from '../../components/ui.jsx';
import ItemIcon from '../../components/ItemIcon.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const STAT_NAME = { hp: 'HP', atk: 'ATK', def: 'DEF', spd: 'SPD', crit: 'CRIT', critRes: 'CRIT RES', eva: 'EVA' };
export const statText = (s) => Object.entries(s).map(([k, v]) => `${STAT_NAME[k] ?? k.toUpperCase()} +${v}${['crit', 'critRes', 'eva'].includes(k) ? '%' : ''}`).join(' · ');
const rank = (r) => RARITIES.indexOf(r);

/**
 * Gear (UI v5.0 4): 5 slots per hero — ⚔ weapon (class-limited) · 🪖 hat · 🛡 shirt · 👖 pants · 🥾 shoes.
 * Click an item to wear it, ✕ on a slot to take it off. "Usable only" hides weapons the class cannot use.
 * A hero in the running team gets the change in the next Run (⏳).
 */
export default function GearPanel({ player, act, hero, initialSlot, onBack }) {
  const [slot, setSlot] = useState(initialSlot ?? 'weapon');
  const [usableOnly, setUsableOnly] = useState(true);
  const [rarity, setRarity] = useState('all');
  const [move, setMove] = useState(null); // { item, from }
  const cls = getHeroDef(hero.heroId).class;
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const owner = (itemUid) => player.heroes.find((h) => h.equip[slot] === itemUid);
  const inv = player.items
    .filter((i) => i.slot === slot && (rarity === 'all' || i.rarity === rarity))
    .filter((i) => !usableOnly || slot !== 'weapon' || canUseWeapon(cls, i.kind))
    .sort((a, b) => rank(b.rarity) - rank(a.rarity) || b.plus - a.plus);
  const statsWith = (itemUid) => heroStats({ ...hero, equip: { ...hero.equip, [slot]: itemUid } }, items);

  const equip = (it) => {
    const o = owner(it.uid);
    if (o && o.uid !== hero.uid) setMove({ item: it, from: o });
    else act(() => api.equip(hero.uid, slot, it.uid));
  };

  return (
    <div className="flex gap-3 h-full min-h-0">
      <Panel className="w-[270px] shrink-0 p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <img src={heroImage(hero.heroId)} alt="" className="pixelated w-16 h-16" />
          <div>
            <div className="font-pixel text-sm">{getHeroDef(hero.heroId).name}{hero.plus > 0 && <span className="text-amber-300"> +{hero.plus}</span>}</div>
            <div className="text-[11px] text-slate-400">Usable weapons: {Object.entries(WEAPON_KINDS).filter(([k]) => canUseWeapon(cls, k)).map(([, v]) => v.label).join(', ')}</div>
          </div>
        </div>
        {ITEM_SLOTS.map((s) => {
          const it = items.get(hero.equip[s]);
          return (
            <div key={s} className={`flex items-center gap-1 p-2 bg-black/40 border-2 ${slot === s ? 'border-amber-300' : 'border-line'}`}>
              <button type="button" onClick={() => setSlot(s)} className="flex-1 text-left">
                <div className="font-pixel text-[10px] text-slate-400"><UiIcon name={`slot_${s}`} size="1.4em" /> {SLOT_LABEL[s]}</div>
                {it ? <div className="text-xs" style={{ color: RARITY_COLOR[it.rarity] }}><ItemIcon item={it} size="2em" /> {itemName(it)} {it.plus > 0 && `+${it.plus}`}</div> : <div className="text-xs text-slate-600">— Empty —</div>}
              </button>
              {it && <Button size="sm" color="dark" title="Unequip to Bag" onClick={() => act(() => api.equip(hero.uid, s, null))}>✕</Button>}
            </div>
          );
        })}
        <div className="text-[11px] text-slate-300 grid grid-cols-2 gap-x-2">
          <span>HP <span className="font-pixel">{hero.stats.hp}</span></span><span>ATK <span className="font-pixel">{hero.stats.atk}</span></span>
          <span>DEF <span className="font-pixel">{hero.stats.def}</span></span><span>SPD <span className="font-pixel">{hero.stats.spd}</span></span>
          <span>CRIT <span className="font-pixel">{hero.stats.crit}%</span></span><span>CRIT RES <span className="font-pixel">{hero.stats.critRes}%</span></span>
          <span>EVA <span className="font-pixel">{hero.stats.eva}%</span></span>
        </div>
        {hero.inRun && <p className="text-[11px] text-amber-300">ⓘ This hero is fighting — gear changes apply next Run ⏳</p>}
        <div className="flex flex-col gap-1.5 mt-auto">
          <div className="flex gap-1.5">
            <Button size="sm" color="dark" className="flex-1" onClick={() => ITEM_SLOTS.forEach((s) => hero.equip[s] && act(() => api.equip(hero.uid, s, null)))}>Unequip All</Button>
            <Button size="sm" color="green" className="flex-1" onClick={() => act(() => api.autoEquip([hero.uid]))}>Auto-Equip</Button>
          </div>
          {onBack && <Button size="sm" color="dark" onClick={onBack}>◀ Back to details</Button>}
        </div>
      </Panel>
      <Panel className="flex-1 p-2 flex flex-col min-h-0">
        <div className="flex gap-1 mb-2 items-center flex-wrap">
          <span className="text-xs text-slate-400 mr-1">Item picker</span>
          {ITEM_SLOTS.map((s) => <Button key={s} size="sm" color={slot === s ? 'blue' : 'dark'} onClick={() => setSlot(s)}><UiIcon name={`slot_${s}`} size="1.4em" /> {SLOT_LABEL[s]}</Button>)}
          <label className="ml-2 text-xs flex items-center gap-1"><input type="checkbox" checked={usableOnly} onChange={(e) => setUsableOnly(e.target.checked)} />Usable only</label>
          <select value={rarity} onChange={(e) => setRarity(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
            <option value="all">All Rarities</option>
            {RARITIES.map((r) => <option key={r} value={r}>{RARITY_LABEL[r]}</option>)}
          </select>
          <div className="flex-1" />
          <Button size="sm" color="blue" onClick={() => act(() => api.autoEquip(player.team))}>Auto-Equip Team</Button>
        </div>
        <div className="flex-1 overflow-auto scroll-thin grid grid-cols-2 xl:grid-cols-3 gap-1.5 content-start">
          {inv.map((it) => {
            const usable = slot !== 'weapon' || canUseWeapon(cls, it.kind);
            const o = owner(it.uid);
            const mine = o?.uid === hero.uid;
            const after = statsWith(it.uid);
            const delta = after.atk - hero.stats.atk + (after.hp - hero.stats.hp) / 10 + (after.def - hero.stats.def) + (after.spd - hero.stats.spd)
              + 2 * (after.crit - hero.stats.crit) + 1.5 * (after.critRes - hero.stats.critRes) + 4 * (after.eva - hero.stats.eva);
            const diff = ['hp', 'atk', 'def', 'spd', 'crit', 'critRes', 'eva'].filter((k) => after[k] !== hero.stats[k]).map((k) => `${STAT_NAME[k]} ${hero.stats[k]} → ${after[k]}`).join(' · ');
            return (
              <button key={it.uid} type="button" disabled={!usable || mine} onClick={() => equip(it)}
                title={diff || 'No change'}
                className={`text-left text-xs p-1.5 bg-black/40 border-2 hover:border-white disabled:hover:border-transparent ${!usable ? 'grayscale opacity-50' : ''} ${mine ? 'border-amber-300' : 'border-transparent'}`} style={{ color: RARITY_COLOR[it.rarity] }}>
                <ItemIcon item={it} size="2em" /> {itemName(it)} {it.plus > 0 && <span className="text-amber-300">+{it.plus}</span>} {!usable && '🚫'}
                <span className="block text-[10px] text-slate-400">{statText(itemStats(it))}</span>
                {usable && !mine && <span className={`block text-[10px] ${delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{delta >= 0 ? '▲ Better' : '▼ Worse'}</span>}
                {mine && <span className="block text-[10px] text-amber-300">Equipped</span>}
                {o && !mine && <span className="block text-[10px] text-slate-500">Worn by: {getHeroDef(o.heroId).name}</span>}
              </button>
            );
          })}
          {!inv.length && <p className="text-sm text-slate-500 p-3 col-span-full">No usable {SLOT_LABEL[slot]} yet — items drop from combat</p>}
        </div>
      </Panel>
      <Confirm open={Boolean(move)} title="Move item?" okLabel="Move" okColor="blue"
        onOk={() => { act(() => api.equip(hero.uid, slot, move.item.uid)); setMove(null); }} onCancel={() => setMove(null)}>
        {move && <p>Move {itemName(move.item)} from {getHeroDef(move.from.heroId).name}?</p>}
      </Confirm>
    </div>
  );
}
