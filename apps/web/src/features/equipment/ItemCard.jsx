import { RARITY_COLOR, RARITY_LABEL, STAT_LABEL } from '@pwd/shared/constants';
import { itemName, itemIcon, itemMainStats, AFFIXES, getSet, AREAS } from '@pwd/game-rules';

/** One equipment item: main stats, affixes, set. Shows only this item (no comparison, GDD 8.9). */
export default function ItemCard({ item, owner, selected, checked, onClick, onLock, salvageMode, disabled }) {
  const color = RARITY_COLOR[item.rarity];
  const set = item.set && getSet(item.set);
  return (
    <div
      role="button" tabIndex={0} onClick={disabled ? undefined : onClick}
      className={`relative text-left text-[11px] p-1.5 bg-black/45 border-2 ${selected ? 'border-white' : 'border-transparent'} ${disabled ? 'opacity-40' : 'cursor-pointer hover:border-white/60'}`}
      style={{ boxShadow: `inset 3px 0 0 ${color}` }}
    >
      <div className="flex items-start gap-1 pr-5">
        {salvageMode && <input type="checkbox" readOnly checked={checked} disabled={disabled} className="mt-0.5" />}
        <span style={{ color }} className="leading-tight">{itemIcon(item)} {itemName(item)}</span>
      </div>
      <div className="flex gap-2 text-[10px] text-slate-500"><span style={{ color }}>{RARITY_LABEL[item.rarity]}</span><span>{AREAS[item.area]?.nameEn}</span>{set && <span className="text-amber-300">◆ SET {set.name}</span>}</div>
      <div className="text-slate-200">{Object.entries(itemMainStats(item)).map(([k, v]) => `${STAT_LABEL[k]} +${v}`).join(' · ')}</div>
      {item.affixes.map((a) => (
        <div key={a.id} className={AFFIXES[a.id].category === 'utility' ? 'text-emerald-300' : AFFIXES[a.id].category === 'combat' ? 'text-sky-300' : 'text-slate-300'}>
          · {AFFIXES[a.id].name} +{a.value}%{a.fixed ? ' (set)' : ''}
        </div>
      ))}
      {owner && <div className="text-[10px] text-slate-400 mt-0.5">ใส่อยู่: {owner}</div>}
      <button type="button" onClick={(e) => { e.stopPropagation(); onLock?.(); }} className="absolute top-1 right-1 text-xs" title={item.locked ? 'ปลดล็อก' : 'ล็อก'}>{item.locked ? '🔒' : '🔓'}</button>
    </div>
  );
}
