import { useCallback, useEffect, useRef, useState } from 'react';
import { STAGES_PER_RUN, GAME_SPEED, RARITY_COLOR, RARITY_LABEL, ITEM_SLOTS, RARITIES } from '@pwd/shared/constants';
import { formatNumber } from '@pwd/shared/utils';
import { getHeroDef, itemName, itemIcon, CLASS_INFO, MAPS, SLOT_ICON, SLOT_LABEL } from '@pwd/game-rules';
import { Button, PixelIcon, MENUS } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import WalletChip from '../wallet/WalletChip.jsx';

export const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : formatNumber(n));
/** Top Bar (UI 2.1): profile left; Wallets, Gold and Settings right. */
export function TopBar({ player, gold, onProfile, onGold, onSettings }) {
  const leader = player.heroes.find((h) => h.uid === player.team[0]) ?? player.heroes[0];
  return (
    <div className="h-[56px] shrink-0 flex items-center justify-between px-2 gap-2 bg-[#120f22] border-b-2 border-black">
      <button type="button" onClick={onProfile} className="hov flex items-center gap-2 p-1 pr-3 bg-panel border-2 border-line">
        {leader ? <img src={heroImage(leader.heroId)} alt="" className="pixelated w-9 h-9 bg-black/40" /> : <span className="w-9 h-9 bg-black/40 flex items-center justify-center text-lg" aria-hidden="true">?</span>}
        <div className="text-left leading-tight">
          <div className="font-pixel text-sm text-white">{player.name}</div>
          <div className="text-[11px] text-slate-400">Team <span className="font-pixel text-amber-300">{player.team.length}/{player.teamSlots}</span></div>
        </div>
      </button>
      <div className="flex items-center gap-2">
        <WalletChip />
        <button type="button" onClick={onGold} title="Top Up Gold" className="hov px-3 py-1.5 bg-panel border-2 border-line flex items-center gap-1.5 font-pixel text-lg text-amber-300">
          <PixelIcon name="gold" size={20} />{formatNumber(gold)}
        </button>
        <button type="button" onClick={onSettings} aria-label="Settings" className="hov w-10 h-10 bg-panel border-2 border-line flex items-center justify-center"><PixelIcon name="gear" size={20} /></button>
      </div>
    </div>
  );
}

/** STAGE box, top right (UI v5.0 2.2): STAGE x/10 in 48 px, map + mode, farm goal, boss state, 1.5x (locked). */
export function StagePanel({ hud, player }) {
  const local = hud && !hud.idle ? hud : null;
  const stage = local?.wave ?? 1;
  const mapIndex = local?.mapIndex ?? player.map.index;
  const nightmare = local?.nightmare ?? player.map.nightmare;
  const map = MAPS[mapIndex];
  return (
    <div className="flex flex-col gap-2">
      <div className={`bg-panel border-2 ${nightmare ? 'border-rose-600' : 'border-line'} flex flex-col items-center justify-center py-2`}>
        <span className="font-pixel text-[clamp(11px,1vw,16px)] text-slate-400">STAGE</span>
        <span key={stage} className="font-pixel text-[clamp(28px,2.6vw,48px)] leading-none text-white animate-pop">
          {stage}<span className="text-slate-400 text-[0.55em]">/{STAGES_PER_RUN}</span>
        </span>
      </div>
      <div className="flex flex-col gap-1.5 px-1 text-[clamp(11px,0.85vw,14px)]">
        <span className="text-slate-100 font-pixel">{map.icon} {map.name}</span>
        <span className={`self-start font-pixel px-1.5 py-0.5 ${nightmare ? 'bg-rose-700 text-white' : 'bg-emerald-800 text-emerald-100'}`}>{nightmare ? '💀 Nightmare' : 'Normal'}</span>
        <span className="text-amber-200">🎯 Farm: {map.farmLabel}</span>
        {local?.isMiniBoss && <span className="font-pixel text-orange-400 animate-pulse">⚔ MINI-BOSS!</span>}
        {local?.isMapBoss && <span className="font-pixel text-rose-400 animate-pulse">💀 BOSS!</span>}
        <span className="text-slate-400 text-[0.9em]" title="Game speed is locked at 1.5x">⏱ {GAME_SPEED}x (Locked)</span>
      </div>
    </div>
  );
}

const bestRarity = (items) => items.reduce((b, i) => (RARITIES.indexOf(i.rarity) > RARITIES.indexOf(b) ? i.rarity : b), 'common');

/** One-line text of a farm summary (for the toast when a menu window is open). */
export function summaryText(sum) {
  const map = MAPS[sum.mapIndex];
  const head = sum.reason === 'cleared' ? `🏆 ${map.name} Stage 10 Cleared!` : sum.reason === 'wiped' ? `💀 Team Wiped at Stage ${sum.stage}` : `🗺 Left ${map.name} at Stage ${sum.stage}`;
  return `${head} · 🪙 +${short(sum.gold)} · ✨ +${short(sum.exp)} · 🎒 x${sum.items.length}`;
}

/**
 * Farm summary banner (UI v5.0 2.8): shown 3–4 s at the top of the battle when a Run ends (Stage 10 cleared or
 * the team wiped), then fades. It never blocks play; Stage 1 is already starting behind it.
 */
export function FarmSummary({ summary }) {
  if (!summary) return null;
  const map = MAPS[summary.mapIndex];
  const mode = summary.nightmare ? '💀 Nightmare' : 'Normal';
  const cleared = summary.reason === 'cleared';
  const color = cleared ? '#fbbf24' : summary.reason === 'wiped' ? '#f87171' : '#93c5fd';
  const shown = summary.items.slice(0, 8);
  return (
    <div key={summary.key} className="absolute top-3 left-1/2 -translate-x-1/2 z-[12] pointer-events-none animate-summary">
      <div className="px-panel px-5 py-2.5 text-center" style={{ borderColor: color, boxShadow: `0 0 18px ${color}66` }}>
        <div className="font-pixel text-[clamp(13px,1.1vw,18px)]" style={{ color }}>
          {cleared ? `🏆 ${map.name} (${mode}) Stage 10 Cleared!` : summary.reason === 'wiped' ? `💀 Team Wiped at Stage ${summary.stage}!` : `🗺 ${map.name} Stage ${summary.stage}`}
          <span className="text-slate-200">  →  Stage 1</span>
        </div>
        <div className="mt-1.5 flex justify-center items-center gap-4 font-pixel text-[clamp(11px,0.9vw,15px)]">
          <span className="text-amber-300">🪙 +{formatNumber(summary.gold)} Gold</span>
          <span className="text-sky-300">✨ +{formatNumber(summary.exp)} EXP</span>
          <span className="text-slate-200">🎒 Items Dropped: x{summary.items.length}</span>
          {shown.length > 0 && (
            <span className="flex gap-0.5">
              {shown.map((it, i) => <span key={i} title={RARITY_LABEL[it.rarity]} className="px-0.5 border" style={{ borderColor: RARITY_COLOR[it.rarity] }}>{SLOT_ICON[it.slot]}</span>)}
            </span>
          )}
          {summary.items.length > 0 && <span style={{ color: RARITY_COLOR[bestRarity(summary.items)] }}>★ {RARITY_LABEL[bestRarity(summary.items)]}</span>}
        </div>
      </div>
    </div>
  );
}

/** SHOP: big button bottom right (UI 2.5). */
export function ShopButton({ onClick, active, disabled }) {
  const shop = MENUS.find((m) => m.id === 'shop');
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={disabled ? 'Assign at least 1 hero to your team first' : undefined}
      className={`hov btn-3d shop-sparkle relative w-full h-[clamp(120px,18.5vh,200px)] flex flex-col items-center justify-center gap-1 text-white disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed ${active ? 'outline-2 outline-amber-300' : ''}`}
      style={{ background: shop.bg }}>
      <span className="text-[clamp(26px,2.4vw,44px)]">🃏</span>
      <span className="font-pixel text-[clamp(16px,1.5vw,26px)] drop-shadow-[2px_2px_0_#000]">✨ SHOP</span>
      <span className="text-[clamp(11px,0.9vw,15px)] text-violet-200">Summon Hero</span>
    </button>
  );
}

/** Left panel (UI v5.0 2.3): 5 big menu buttons, no buff panel. `locked` (empty team, v5.2) disables all but Heroes. */
export function LeftPanel({ open, badges, onOpen, locked }) {
  return (
    <div className="w-[clamp(170px,15.6vw,300px)] shrink-0 flex flex-col gap-2.5 p-2 bg-[#120f22] border-r-2 border-black">
      {MENUS.filter((m) => m.id !== 'shop').map((m) => (
        <button
          key={m.id} type="button" onClick={() => onOpen(m.id)} disabled={locked && m.id !== 'heroes'}
          title={locked && m.id !== 'heroes' ? 'Assign at least 1 hero to your team first' : undefined}
          className={`hov btn-3d relative h-[clamp(64px,10vh,110px)] px-3 flex items-center gap-3 text-white disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed ${open === m.id ? 'is-open' : ''}`}
          style={{ background: m.bg }}
        >
          <PixelIcon name={m.icon} size={32} />
          <span className="font-pixel text-[clamp(14px,1.15vw,22px)] drop-shadow-[2px_2px_0_#000]">{m.title}</span>
          {badges[m.id] && <span className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-black animate-pulse" />}
        </button>
      ))}
    </div>
  );
}

/** Hero card ~180×200 (UI v5.2 2.4, max 6): portrait, name +N, Lv, rarity frame, HP, skill, stats, gear. */
function HeroCard({ card, hero, items, onClick }) {
  const def = getHeroDef(card.heroId);
  const dead = card.hp <= 0;
  const hpPct = Math.max(0, Math.min(1, card.hp / card.maxHp));
  const s = card.stats ?? hero?.stats ?? {};
  const gear = ITEM_SLOTS.map((slot) => ({ slot, item: hero?.equip?.[slot] ? items.get(hero.equip[slot]) : null }));
  const tip = [
    `${def.name} +${card.plus ?? 0} · Lv${card.level ?? hero?.level} ${CLASS_INFO[def.class].label} · ${RARITY_LABEL[def.rarity]}`,
    `HP ${card.hp}/${card.maxHp} · ATK ${s.atk} · DEF ${s.def} · SPD ${s.spd}`,
    `CRIT ${s.crit}% · CRIT DMG ${s.critDmg}% · CRIT RES ${s.critRes ?? 0}% · EVA ${s.eva ?? 0}%`,
    `Gear: ${gear.map(({ slot, item }) => `${SLOT_LABEL[slot]} ${item ? `${itemName(item)} +${item.plus}` : '—'}`).join(' · ')}`,
    `Skill: ${CLASS_INFO[def.class].skill.name} — ${CLASS_INFO[def.class].skill.text}`,
    hero?.pending ? `⏳ Next Run: ${Object.entries(hero.pending).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ')}` : '',
  ].filter(Boolean).join('\n');
  const statCls = () => 'text-slate-200';
  return (
    <button type="button" onClick={onClick} title={tip}
      className={`hov relative w-[clamp(140px,9.4vw,180px)] shrink-0 h-full min-h-0 px-panel p-1.5 flex flex-col gap-0.5 text-left text-[10px] leading-tight hover:brightness-110 ${dead ? 'grayscale opacity-60' : ''}`}
      style={{ borderColor: RARITY_COLOR[def.rarity] }}>
      <div className="flex gap-1.5 items-start">
        <img src={heroImage(card.heroId)} alt="" className="pixelated w-9 h-9 bg-black/40 shrink-0 border border-black" />
        <div className="min-w-0 flex-1">
          <div className="font-pixel text-white truncate">{def.name}{(card.plus ?? 0) > 0 && <span className="text-amber-300"> +{card.plus}</span>}{hero?.pending && ' ⏳'}</div>
          <div className="text-slate-400 truncate">Lv{card.level ?? hero?.level} · {CLASS_INFO[def.class].label}</div>
          <div style={{ color: RARITY_COLOR[def.rarity] }}>★ {RARITY_LABEL[def.rarity]}</div>
        </div>
      </div>
      <div className="flex items-center gap-1"><span className="font-pixel text-[8px] w-4">HP</span>
        <div className="flex-1 h-2 bg-black/70 border border-black"><div className={`h-full ${hpPct < 0.3 && !dead ? 'animate-blink-red' : 'bg-emerald-400'}`} style={{ width: `${hpPct * 100}%` }} /></div>
      </div>
      <div className="text-right font-pixel text-[8px] text-slate-300">{dead ? '👻 Back at Stage 1' : `${short(card.hp)}/${short(card.maxHp)}`}</div>
      <div className="flex items-center gap-1"><span className="font-pixel text-[8px] w-4">SK</span>
        <div className="flex-1 h-1.5 bg-black/70 border border-black"><div className={`h-full ${card.skill >= 1 ? 'bg-amber-300' : 'bg-violet-400'}`} style={{ width: `${(card.skill ?? 0) * 100}%` }} /></div>
        <span className="font-pixel text-[8px] w-7 text-right">{Math.round((card.skill ?? 0) * 100)}%</span>
      </div>
      <div className="grid grid-cols-2 gap-x-1 font-pixel text-[8px]">
        <span className={statCls('atk')}>⚔ATK {s.atk}</span><span className={statCls('def')}>🛡DEF {s.def}</span>
        <span className={statCls('spd')}>💨SPD {s.spd}</span><span className={statCls('crit')}>💥CRIT {s.crit}%</span>
      </div>
      <div className="flex gap-0.5">
        {gear.map(({ slot, item }) => (
          <span key={slot} className="flex-1 h-4 flex items-center justify-center text-[9px] bg-black/50 border" style={{ borderColor: item ? RARITY_COLOR[item.rarity] : '#334155', opacity: item ? 1 : 0.35 }}>
            {SLOT_ICON[slot]}
          </span>
        ))}
      </div>
      {card.revived && <span className="absolute -top-2 left-1 font-pixel text-[8px] bg-amber-300 text-black px-1 animate-pulse">REVIVE!</span>}
      {dead && <span className="absolute inset-0 flex items-center justify-center text-4xl pointer-events-none">👻</span>}
    </button>
  );
}

/** Hero cards under the battle (UI 2.4): one per hero in the Run, then the next locked slot. */
export function HeroCards({ hud, player, onCard, onLocked }) {
  const heroesById = new Map(player.heroes.map((h) => [h.uid, h]));
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const cards = hud?.heroes?.length ? hud.heroes : player.team.map((uid) => {
    const h = heroesById.get(uid);
    return h && { uid, heroId: h.heroId, plus: h.plus, level: h.level, hp: h.stats.hp, maxHp: h.stats.hp, stats: h.stats, skill: 0 };
  }).filter(Boolean);
  const next = player.nextSlot;
  return (
    <div className="h-[clamp(130px,18.5vh,200px)] shrink-0 flex gap-1.5 overflow-x-auto scroll-thin">
      {cards.map((c) => <HeroCard key={c.uid} card={c} hero={heroesById.get(c.uid)} items={items} onClick={() => onCard(c.uid)} />)}
      {next && (
        <button type="button" onClick={onLocked} title="Blacksmith > Team Slots (Gold only)"
          className="hov w-[clamp(96px,7vw,130px)] shrink-0 border-2 border-dashed border-slate-500 bg-black/40 flex flex-col items-center justify-center gap-1 text-[10px] font-pixel text-slate-300 hover:border-amber-300">
          <PixelIcon name="lock" size={14} />
          <span>Slot {next.slots}</span>
          <span className={player.gold >= next.cost ? 'text-amber-300' : 'text-slate-400'}>{short(next.cost)} 🪙</span>
        </button>
      )}
    </div>
  );
}

/** Only Epic+ items get a toast now: big, bottom-centre of the battle (UI 2.4, v3.1). */
export function EpicToast({ toasts }) {
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="px-panel px-4 py-1.5 font-pixel text-sm animate-pop" style={{ color: t.color, borderColor: t.color, boxShadow: `0 0 16px ${t.color}` }}>
          ✨ {t.text}
        </div>
      ))}
    </div>
  );
}

export const itemToast = (item) => ({ text: `${itemIcon(item)} ${itemName(item)} (${RARITY_LABEL[item.rarity]})`, color: RARITY_COLOR[item.rarity] });
export const isEpicPlus = (item) => ['epic', 'legendary', 'mythic'].includes(item.rarity);

/** Desktop only for now (UI 1.5, v4.1). */
export function DesktopOnly() {
  return (
    <div className="desktop-only fixed inset-0 z-[100] bg-ink flex-col items-center justify-center gap-4 text-center p-6">
      <div className="text-5xl">🖥</div>
      <p className="font-pixel text-amber-300">Currently supported on Desktop only.</p>
      <p className="text-sm text-slate-400">Please open the game on a desktop computer.</p>
    </div>
  );
}

export function useToasts(ms = 2600) {
  const [toasts, setToasts] = useState([]);
  const id = useRef(0);
  const push = useCallback((list) => {
    const stamped = list.map((t) => ({ ...t, id: (id.current += 1) }));
    setToasts((prev) => [...prev, ...stamped].slice(-3));
    setTimeout(() => setToasts((prev) => prev.filter((t) => !stamped.includes(t))), ms);
  }, [ms]);
  return [toasts, push];
}
