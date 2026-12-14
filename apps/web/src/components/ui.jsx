import { useEffect, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL } from '@pwd/shared/constants';
import { formatNumber } from '@pwd/shared/utils';
import { getHeroDef, CLASS_INFO } from '@pwd/game-rules';
import { heroImage } from '../game/sprites/pixelArt.js';
import PixelIcon from './PixelIcon.jsx';

export { PixelIcon };

const BTN = {
  blue: 'bg-sky-600 text-white', orange: 'bg-orange-500 text-white', brick: 'bg-red-700 text-white',
  purple: 'bg-violet-600 text-white', gold: 'bg-amber-400 text-amber-950', green: 'bg-emerald-500 text-emerald-950',
  red: 'bg-rose-600 text-white', gray: 'bg-slate-600 text-white', dark: 'bg-panel-2 text-slate-200',
};

export function Button({ color = 'blue', size = 'md', className = '', children, ...rest }) {
  const sz = size === 'lg' ? 'px-6 py-3 text-lg' : size === 'sm' ? 'px-2 py-1 text-[11px]' : 'px-4 py-2 text-sm';
  return <button type="button" className={`px-btn uppercase tracking-wide ${BTN[color]} ${sz} ${className}`} {...rest}>{children}</button>;
}

export const Panel = ({ className = '', children, ...rest }) => <div className={`px-panel ${className}`} {...rest}>{children}</div>;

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
export function HeroPortrait({ heroId, size = 64, silhouette = false, star = 1, level, isNew, locked, dim, selected, onClick, children }) {
  const def = getHeroDef(heroId);
  const color = silhouette ? '#3b3463' : RARITY_COLOR[def.rarity];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative shrink-0 bg-black/40 border-[3px] ${onClick ? 'cursor-pointer hover:brightness-125' : 'cursor-default'} ${selected ? 'outline-3 outline-white' : ''} ${dim ? 'opacity-40' : ''}`}
      style={{ width: size, height: size, borderColor: color, boxShadow: `inset 0 0 ${size / 4}px ${color}55` }}
    >
      <img src={heroImage(heroId, silhouette)} alt={silhouette ? '???' : def.name} className="pixelated w-full h-full" draggable={false} />
      {!silhouette && star > 1 && <span className="absolute top-0 right-0.5 font-pixel text-[9px] text-amber-300 drop-shadow-[1px_1px_0_#000]">{star}★</span>}
      {!silhouette && level !== undefined && <span className="absolute bottom-0 left-0.5 font-pixel text-[9px] text-white drop-shadow-[1px_1px_0_#000]">Lv{level}</span>}
      {isNew && <span className="absolute -top-2 -left-2 font-pixel text-[8px] bg-rose-500 text-white px-1 animate-pulse">NEW</span>}
      {locked && <span className="absolute inset-0 flex items-center justify-center bg-black/50"><PixelIcon name="sword" size={18} /></span>}
      {children}
    </button>
  );
}

/** ★★☆ display: filled up to star, empty up to max. */
export function Stars({ star, max, className = '' }) {
  return (
    <span className={`font-pixel tracking-tight ${className}`} title={`${star}/${max} ★`}>
      <span className="text-amber-300">{'★'.repeat(star)}</span><span className="text-slate-600">{'★'.repeat(Math.max(0, max - star))}</span>
    </span>
  );
}

export function ClassBadge({ heroId }) {
  const def = getHeroDef(heroId);
  return <span className="font-pixel text-[10px] text-slate-300">{CLASS_INFO[def.class].label}</span>;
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

/** Title bar used by every sub page: back button, title, currencies. */
export function PageHeader({ title, color, onBack, player, children }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-black/50 border-b-3 border-line">
      <Button color="dark" size="sm" onClick={onBack}>◀ Lobby</Button>
      <h1 className="font-pixel text-xl drop-shadow-[2px_2px_0_#000]" style={{ color }}>{title}</h1>
      <div className="flex-1" />
      {children}
      {player && (
        <div className="flex items-center gap-4 text-sm">
          <Currency icon="gold" value={player.gold} className="text-amber-300" />
        </div>
      )}
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div key={toast.id} className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] animate-pop px-panel px-4 py-2 font-sans text-sm ${toast.kind === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>
      {toast.message}
    </div>
  );
}

export function RotateOverlay() {
  return (
    <div className="rotate-overlay fixed inset-0 z-[100] bg-ink flex-col items-center justify-center gap-4 text-center p-6">
      <div className="text-5xl" style={{ animation: 'spin-slow 2s linear infinite' }}>📱</div>
      <p className="font-pixel text-amber-300">กรุณาหมุนจอ</p>
      <p className="text-sm text-slate-400">เกมนี้เล่นในแนวนอน (Landscape) เท่านั้น</p>
    </div>
  );
}
