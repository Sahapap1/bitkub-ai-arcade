import { useCallback, useEffect, useRef, useState } from 'react';
import { WAVES_PER_MAP, BUFF_MAX, RUN_SPEEDS, MINI_BOSS_EVERY, RARITY_COLOR } from '@pwd/shared/constants';
import { formatNumber } from '@pwd/shared/utils';
import { getHeroDef, cycleName, itemName, itemIcon, BUFF_RARITY_COLOR } from '@pwd/game-rules';
import { Button, Panel, PixelIcon, MENUS } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const shortNum = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1)}K` : formatNumber(n));

/** Top Bar (UI 2.2): profile left; Gold and Settings right. No INVITE in v3.0. */
export function TopBar({ player, gold, onProfile, onGold, onSettings }) {
  const leader = player.heroes.find((h) => h.uid === player.team[0]) ?? player.heroes[0];
  return (
    <div className="absolute top-0 inset-x-0 z-40 flex items-start justify-between p-2 gap-2 pointer-events-none">
      <button type="button" onClick={onProfile} className="pointer-events-auto px-panel flex items-center gap-2 p-1 pr-3 hover:brightness-110">
        <img src={heroImage(leader.heroId)} alt="" className="pixelated w-9 h-9 bg-black/40" />
        <div className="text-left">
          <div className="font-pixel text-xs text-white">{player.name}</div>
          <div className="text-[10px] text-slate-400">Best Wave <span className="font-pixel text-amber-300">{player.bestWave}</span></div>
        </div>
      </button>
      <div className="flex items-center gap-2 pointer-events-auto">
        <button type="button" onClick={onGold} title="เติม Gold" className="px-panel px-3 py-1.5 flex items-center gap-1.5 font-pixel text-amber-300 hover:brightness-110">
          <PixelIcon name="gold" size={16} />{formatNumber(gold)}
        </button>
        <Button color="dark" size="sm" onClick={onSettings} aria-label="Settings"><PixelIcon name="gear" size={16} /></Button>
      </div>
    </div>
  );
}

/** WAVE frame, top centre (UI 2.3) + speed and AUTO (UI 2.4). */
export function WaveFrame({ hud, player, onSpeed, onAuto }) {
  const wave = hud?.idle ? 1 : hud?.wave ?? 1;
  const [pop, setPop] = useState(0);
  useEffect(() => { setPop((n) => n + 1); }, [wave]);
  const lastCleared = hud?.lastCleared ?? 0;
  const best = Math.max(player.bestWave, lastCleared);
  const newBest = Boolean(player.run) && lastCleared > (player.run.bestAtStart ?? 0) && lastCleared >= player.bestWave && lastCleared > 0;
  const toBoss = wave % MINI_BOSS_EVERY === 0 ? 0 : MINI_BOSS_EVERY - (wave % MINI_BOSS_EVERY);
  const cycle = hud?.cycle ?? 0;
  const next = RUN_SPEEDS[(RUN_SPEEDS.indexOf(player.speed) + 1) % RUN_SPEEDS.length];
  return (
    <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 pointer-events-none">
      <Panel className="px-5 py-1.5 text-center bg-black/70 min-w-56">
        <div key={pop} className="font-pixel text-2xl text-white animate-pop leading-tight">WAVE {wave}</div>
        <div className="text-[11px] font-pixel flex justify-center gap-3">
          <span className={newBest ? 'text-amber-300 animate-glow' : 'text-slate-300'} style={{ '--glow': '#fbbf24' }}>BEST {best}{newBest && ' NEW BEST!'}</span>
          <span className={toBoss === 0 ? 'text-rose-400 animate-pulse' : 'text-slate-300'}>{toBoss === 0 ? 'BOSS!' : `BOSS IN ${toBoss}`}</span>
        </div>
        <div className="text-[11px] text-slate-300">
          {cycle > 0 && <span className="text-rose-400 font-pixel">💀 {cycleName(cycle)} · </span>}
          {hud?.mapName ?? 'ป่าแห่งเงา'} · {hud?.waveInMap ?? 1}/{WAVES_PER_MAP}
        </div>
      </Panel>
      <div className="flex gap-2 pointer-events-auto">
        <Button size="sm" color="dark" onClick={() => onSpeed(next)} title="กดเพื่อเปลี่ยนความเร็ว">≫ x{player.speed}</Button>
        <Button size="sm" color={player.auto ? 'green' : 'gray'} onClick={() => onAuto(!player.auto)} title="AUTO เปิด = ทีมแพ้แล้วเล่นต่อที่ Wave 1 ทันที">
          AUTO {player.auto ? '●ON' : '○OFF'}
        </Button>
      </div>
    </div>
  );
}

/** Left menu (UI 2.9): 6 buttons, colour per menu, red-dot badges. */
export function LeftMenu({ open, badges, onOpen }) {
  return (
    <div className="absolute left-2 top-[64px] z-40 flex flex-col gap-1.5">
      {MENUS.map((m) => (
        <button
          key={m.id} type="button" onClick={() => onOpen(m.id)}
          className={`relative w-[108px] px-2 py-1.5 flex items-center gap-2 border-3 font-pixel text-[11px] text-white transition-transform hover:translate-x-1 ${open === m.id ? 'translate-x-1 brightness-125' : ''}`}
          style={{ background: `linear-gradient(90deg, ${m.color}, ${m.color}88)`, borderColor: open === m.id ? '#fff' : '#0008', boxShadow: '0 3px 0 #000a' }}
        >
          <PixelIcon name={m.icon} size={18} />
          <span className="drop-shadow-[1px_1px_0_#000]">{m.title}</span>
          {badges[m.id] && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 border-2 border-black animate-pulse" />}
        </button>
      ))}
    </div>
  );
}

/** Buff bar (UI 2.5): 8 slots above the hero cards, frame colour by rarity, tooltip. */
export function BuffBar({ held = [], shattering }) {
  return (
    <div className={`flex items-center gap-1 ${shattering ? 'animate-shake' : ''}`}>
      <span className="font-pixel text-[10px] text-slate-300 mr-1">BUFF</span>
      {Array.from({ length: BUFF_MAX }, (_, i) => {
        const b = held[i];
        return (
          <div key={i} title={b ? `${b.name} — ${b.text}` : ''} className="w-7 h-7 border-2 bg-black/60 flex items-center justify-center text-sm"
            style={{ borderColor: b ? BUFF_RARITY_COLOR[b.rarity] : '#3b3463', opacity: shattering && b ? 0.3 : 1 }}>
            {b?.icon}
          </div>
        );
      })}
      <span className="font-pixel text-[10px] text-slate-300 ml-1">{held.length}/{BUFF_MAX}</span>
    </div>
  );
}

/** Hero cards along the bottom (UI 2.5): one per hero in the Run. */
export function HeroCards({ hud, player, onCard }) {
  const heroesById = new Map(player.heroes.map((h) => [h.uid, h]));
  const cards = hud?.heroes?.length ? hud.heroes : player.team.map((uid) => {
    const h = heroesById.get(uid);
    return h && { uid, heroId: h.heroId, plus: h.plus, hp: h.stats.hp, maxHp: h.stats.hp, skill: 0, idle: true };
  }).filter(Boolean);
  const nextSlot = player.nextSlot;
  return (
    <div className="flex gap-1.5 items-end">
      {cards.map((c) => {
        const hero = heroesById.get(c.uid);
        const dead = c.hp <= 0;
        const def = getHeroDef(c.heroId);
        return (
          <button key={c.uid} type="button" onClick={() => onCard(c.uid)}
            className={`relative w-[118px] px-panel p-1 text-left hover:brightness-110 ${dead ? 'grayscale opacity-60' : ''}`}
            style={{ borderColor: RARITY_COLOR[def.rarity] }}>
            <div className="flex items-center gap-1">
              <img src={heroImage(c.heroId)} alt="" className="pixelated w-7 h-7 bg-black/40 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-pixel truncate text-white">{def.name.split(' ')[0]}{c.plus > 0 && <span className="text-amber-300"> +{c.plus}</span>}</div>
                <div className="text-[9px] font-pixel text-slate-300">{dead ? '👻 DOWN' : `${shortNum(c.hp)}/${shortNum(c.maxHp)}`}</div>
              </div>
            </div>
            <div className="h-1.5 bg-black/70 mt-1"><div className="h-full bg-emerald-400" style={{ width: `${Math.max(0, Math.min(1, c.hp / c.maxHp)) * 100}%` }} /></div>
            <div className="h-1 bg-black/70 mt-0.5"><div className={`h-full ${c.skill >= 1 ? 'bg-amber-300' : 'bg-violet-400'}`} style={{ width: `${c.skill * 100}%` }} /></div>
            {c.revived && <span className="absolute -top-2 left-1 font-pixel text-[8px] bg-sky-400 text-black px-1 animate-pulse">REVIVE 25%</span>}
            {hero?.pending && (
              <span className="absolute -top-2 -right-1 text-xs bg-black/80 px-0.5 border border-amber-300" title={`Run ถัดไป: ${Object.entries(hero.pending).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ')}`}>⏳</span>
            )}
          </button>
        );
      })}
      {nextSlot && player.teamSlots < 12 && (
        <div className="w-[70px] h-[52px] border-2 border-dashed border-slate-500 bg-black/40 flex flex-col items-center justify-center text-[9px] font-pixel text-slate-400" title={`ช่องทีมถัดไปปลดล็อกที่ Best Wave ${nextSlot.wave}`}>
          <PixelIcon name="lock" size={12} />@W{nextSlot.wave}
        </div>
      )}
    </div>
  );
}

/** Loot toasts, bottom-right (UI 2.7): Gold and items only. */
export function LootToasts({ toasts }) {
  return (
    <div className="absolute right-3 bottom-24 z-10 flex flex-col items-end gap-1 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className={`px-panel px-2 py-0.5 font-pixel animate-pop ${t.big ? 'text-sm' : 'text-[11px]'}`} style={{ color: t.color, borderColor: t.big ? t.color : undefined }}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export const itemToast = (item) => ({ text: `+${itemIcon(item)} ${itemName(item)}`, color: RARITY_COLOR[item.rarity], big: ['epic', 'legendary', 'mythic'].includes(item.rarity) });

/** "ทีมพ่ายแพ้" screen for 1 s (UI 2.10). */
export function DefeatOverlay({ defeat }) {
  if (!defeat) return null;
  return (
    <div className="absolute inset-0 z-[25] bg-black/70 flex items-center justify-center pointer-events-none">
      <Panel className="px-8 py-4 text-center animate-pop border-rose-500">
        <div className="font-pixel text-2xl text-rose-400">💀 ทีมพ่ายแพ้ — ไปถึง Wave {defeat.wave}</div>
        <div className="mt-2 flex justify-center gap-4 font-pixel text-sm">
          <span className="text-amber-300 flex items-center gap-1"><PixelIcon name="gold" size={14} />+{formatNumber(defeat.gold)}</span>
          <span className="text-slate-200">🗡 x{defeat.weapons}</span>
          <span className="text-slate-200">🛡 x{defeat.armors}</span>
        </div>
      </Panel>
    </div>
  );
}

/** AUTO off: the team waits at Wave 1 for PLAY (UI 2.10). */
export function PlayOverlay({ onPlay, onCheckpoint, busy }) {
  return (
    <div className="absolute inset-0 z-[15] flex flex-col items-center justify-center gap-3 pointer-events-none">
      <Button color="orange" size="lg" className="pointer-events-auto text-2xl! px-12! animate-pop" disabled={busy} onClick={onPlay}>▶ PLAY</Button>
      <button type="button" className="pointer-events-auto text-xs underline text-slate-200 drop-shadow-[1px_1px_0_#000]" onClick={onCheckpoint}>เลือก Checkpoint</button>
    </div>
  );
}

/** Blinking 🎁 at the screen edge when a buff choice waits while a menu is open (UI 3.2). */
export function BuffBell({ onClick }) {
  return (
    <button type="button" onClick={onClick} title="เลือกบัฟ" className="absolute right-3 top-1/2 z-40 px-panel p-2 text-2xl animate-pulse border-green-400">🎁</button>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const id = useRef(0);
  const push = useCallback((list) => {
    const stamped = list.map((t) => ({ ...t, id: (id.current += 1) }));
    setToasts((prev) => [...prev, ...stamped].slice(-6));
    setTimeout(() => setToasts((prev) => prev.filter((t) => !stamped.includes(t))), 2600);
  }, []);
  return [toasts, push];
}

export { MENUS };
