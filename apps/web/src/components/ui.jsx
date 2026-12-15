import { useEffect, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL } from '@pwd/shared/constants';
import { formatNumber } from '@pwd/shared/utils';
import { getHeroDef, CLASS_INFO } from '@pwd/game-rules';
import { heroImage } from '../game/sprites/pixelArt.js';
import PixelIcon from './PixelIcon.jsx';
import UiIcon from './UiIcon.jsx';

export { PixelIcon, UiIcon };

const BTN = {
  blue: 'bg-sky-600 text-white', orange: 'bg-orange-500 text-white', brick: 'bg-red-700 text-white',
  purple: 'bg-violet-600 text-white', gold: 'bg-amber-400 text-amber-950', green: 'bg-emerald-500 text-emerald-950',
  red: 'bg-rose-600 text-white', gray: 'bg-slate-600 text-white', dark: 'bg-panel-2 text-slate-200',
  leather: 'bg-amber-800 text-amber-50',
};

export function Button({ color = 'blue', size = 'md', className = '', children, ...rest }) {
  // Orange (the main action colour) uses the PixelLab button image; its 7 px frame replaces part of the padding.
  if (color === 'orange') {
    const isz = size === 'lg' ? 'px-5 py-1.5 text-lg' : size === 'sm' ? 'px-1 py-0 text-[11px]' : 'px-3 py-0.5 text-sm';
    return <button type="button" className={`ui-btn uppercase tracking-wide ${isz} ${className}`} {...rest}>{children}</button>;
  }
  const sz = size === 'lg' ? 'px-6 py-3 text-lg' : size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-4 py-2 text-sm';
  return <button type="button" className={`px-btn uppercase tracking-wide ${BTN[color]} ${sz} ${className}`} {...rest}>{children}</button>;
}

/** Large panel: PixelLab stone + brass 9-slice (UI v5.3 8.2). */
export const Panel = ({ className = '', children, ...rest }) => <div className={`pl-panel ${className}`} {...rest}>{children}</div>;

export function Currency({ icon, value, className = '', digits }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-pixel ${className}`}>
      <PixelIcon name={icon} size={16} />
      {typeof value === 'number' ? (digits ? value.toFixed(digits) : formatNumber(value)) : value}
    </span>
  );
}

export function RarityTag({ rarity, className = '' }) {
  return <span className={`font-pixel text-[10px] px-1.5 py-0.5 border-2 ${className}`} style={{ color: RARITY_COLOR[rarity], borderColor: RARITY_COLOR[rarity] }}>{RARITY_LABEL[rarity]}</span>;
}

/** Square hero portrait with a rarity frame. */
export function HeroPortrait({ heroId, size = 64, silhouette = false, plus = 0, level, isNew, locked, dim, selected, onClick, children, ...rest }) {
  const def = getHeroDef(heroId);
  const color = silhouette ? '#3b3463' : RARITY_COLOR[def.rarity];
  return (
    <button
      type="button"
      onClick={onClick}
      {...rest}
      className={`relative shrink-0 bg-black/40 border-[3px] ${onClick ? 'cursor-pointer hover:brightness-125' : 'cursor-default'} ${selected ? 'outline-3 outline-white' : ''} ${dim ? 'opacity-40' : ''}`}
      style={{ width: size, height: size, borderColor: color, boxShadow: `inset 0 0 ${size / 4}px ${color}55` }}
    >
      <img src={heroImage(heroId, silhouette)} alt={silhouette ? '???' : def.name} className="pixelated w-full h-full" draggable={false} />
      {!silhouette && plus > 0 && <span className="absolute top-0 right-0.5 font-pixel text-[10px] text-amber-300 drop-shadow-[1px_1px_0_#000]">+{plus}</span>}
      {!silhouette && level !== undefined && <span className="absolute bottom-0 left-0.5 font-pixel text-[9px] text-white drop-shadow-[1px_1px_0_#000]">Lv{level}</span>}
      {isNew && <span className="absolute -top-2 -left-2 font-pixel text-[8px] bg-rose-500 text-white px-1 animate-pulse">NEW</span>}
      {locked && <span className="absolute inset-0 flex items-center justify-center bg-black/50"><PixelIcon name="sword" size={18} /></span>}
      {children}
    </button>
  );
}

/** Class icon from the PixelLab set (UI v5.3 8.2). */
export const ClassIcon = ({ cls, size = '1.3em' }) => <UiIcon name={`class_${cls}`} size={size} title={CLASS_INFO[cls].label} />;

export function ClassBadge({ heroId }) {
  const def = getHeroDef(heroId);
  return <span className="font-pixel text-[10px] text-slate-300 inline-flex items-center gap-1"><ClassIcon cls={def.class} /> {CLASS_INFO[def.class].label}</span>;
}

export function Bar({ value, max, color = '#4ade80', className = '' }) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <div className={`h-2 bg-black/60 border border-black ${className}`}>
      <div className="h-full transition-[width] duration-300" style={{ width: `${pct * 100}%`, background: color }} />
    </div>
  );
}

export function Modal({ open, onClose, title, children, className = '' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <Panel className={`animate-pop max-h-full overflow-auto scroll-thin p-5 ${className}`} onClick={(e) => e.stopPropagation()}>
        {title && <h2 className="font-pixel text-lg text-amber-300 mb-3">{title}</h2>}
        {children}
      </Panel>
    </div>
  );
}

export function Countdown({ to, prefix = '' }) {
  const [, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  if (!to) return null;
  const s = Math.max(0, Math.floor((to - Date.now()) / 1000));
  return <span>{prefix}{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>;
}

// One colour per menu (UI 1.1, v4.0 darker tones): `bg` fills the menu button and window header,
// `color` is the lighter accent for text and edges on the dark UI.
export const MENUS = [
  { id: 'heroes', title: 'HEROES', icon: 'hero', bg: '#1e4a8a', color: '#60a5fa', btn: 'blue' },
  { id: 'bag', title: 'BAG', icon: 'bag', bg: '#5a3a22', color: '#d6a06a', btn: 'leather' },
  { id: 'dungeon', title: 'DUNGEON', icon: 'map', bg: '#9a4a12', color: '#fb923c', btn: 'orange' },
  { id: 'blacksmith', title: 'BLACKSMITH', icon: 'hammer', bg: '#7f1d1d', color: '#f87171', btn: 'brick' },
  { id: 'market', title: 'MARKET', icon: 'chest', bg: '#8a6a12', color: '#fbbf24', btn: 'gold' },
  { id: 'shop', title: 'SHOP', icon: 'orb', bg: '#4c1d95', color: '#c084fc', btn: 'purple' },
];

/**
 * Menu window (UI 4.1): one at a time, filling the battle area (status bar and hero cards included),
 * never the left panel or the Top Bar. Closes with ✕, Esc, the same menu button, or a click on the margin.
 * The header shows "Stage x/10 ▶ map (mode)" and heroes alive, so the player knows the fight goes on.
 * `alert` = { text, color }: the farm summary toast at the top of the window when a Run ended (UI v5.0 2.8).
 */
export function Window({ menu, onClose, waveTag, alive, alert, headerExtra, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="absolute inset-1 flex flex-col pl-panel animate-pop">
        {/* Window header (UI v5.3 3): 64 px, 40 px icon, 28–32 px title, category colour. */}
        <div className="flex items-center gap-3 px-4 h-[clamp(46px,5.9vh,64px)] border-b-3 shrink-0" style={{ background: menu.bg ?? `${menu.color}33`, borderColor: '#141013', boxShadow: 'inset 0 -2px 0 #d4a23866' }}>
          <PixelIcon name={menu.icon} size={30} />
          <h1 className="font-pixel text-[clamp(20px,1.6vw,32px)] text-white">{menu.title}</h1>
          {headerExtra}
          <div className="flex-1" />
          <span className="font-pixel text-[clamp(11px,0.8vw,16px)] px-2 py-1 bg-black/50 text-slate-200">{waveTag}</span>
          {alive && <span className="font-pixel text-[clamp(11px,0.8vw,16px)] px-2 py-1 bg-black/50 text-slate-200" title="Heroes alive / team size">👥 {alive}</span>}
          <button type="button" onClick={onClose} aria-label="Close" className="px-btn bg-panel-2 text-slate-100 hover:text-rose-300 w-9 h-9 flex items-center justify-center text-lg">✕</button>
        </div>
        <div className="menu-body flex-1 min-h-0 overflow-hidden relative">
          {children}
          {alert && (
            <div key={alert.key} className="absolute top-2 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-panel px-3 py-1.5 font-pixel text-xs animate-summary whitespace-nowrap"
              style={{ color: alert.color, borderColor: alert.color }}>{alert.text}</div>
          )}
        </div>
      </div>
    </>
  );
}

/** Confirm popup (UI 11). */
export function Confirm({ open, title, children, okLabel = 'Confirm', okColor = 'orange', onOk, onCancel }) {
  return (
    <Modal open={open} onClose={onCancel} title={title} className="w-full max-w-md">
      <div className="text-sm text-slate-200 flex flex-col gap-2">{children}</div>
      <div className="flex gap-2 justify-end mt-4">
        <Button color="dark" onClick={onCancel}>Cancel</Button>
        <Button color={okColor} onClick={onOk}>{okLabel}</Button>
      </div>
    </Modal>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div key={toast.id} className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] animate-pop ui-frame px-3 py-1 font-sans text-sm ${toast.kind === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
      {toast.message}
    </div>
  );
}
