import { useCallback, useEffect, useRef, useState } from 'react';
import { WAVES_PER_MAP, BUFF_MAX, RUN_SPEEDS, MINI_BOSS_EVERY, RARITY_COLOR, RARITY_LABEL } from '@pwd/shared/constants';
import { formatNumber } from '@pwd/shared/utils';
import { getHeroDef, cycleName, itemName, itemIcon, BUFF_RARITY_COLOR, CLASS_INFO, MAPS, getBuff } from '@pwd/game-rules';
import { Button, PixelIcon, MENUS } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

export const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : formatNumber(n));
/** Top Bar (UI 2.1): profile left; Gold and Settings right. */
export function TopBar({ player, gold, onProfile, onGold, onSettings }) {
  const leader = player.heroes.find((h) => h.uid === player.team[0]) ?? player.heroes[0];
  return (
    <div className="h-[56px] shrink-0 flex items-center justify-between px-2 gap-2 bg-[#120f22] border-b-2 border-black">
      <button type="button" onClick={onProfile} className="hov flex items-center gap-2 p-1 pr-3 bg-panel border-2 border-line">
        <img src={heroImage(leader.heroId)} alt="" className="pixelated w-9 h-9 bg-black/40" />
        <div className="text-left leading-tight">
          <div className="font-pixel text-sm text-white">{player.name}</div>
          <div className="text-[11px] text-slate-400">Best Wave <span className="font-pixel text-amber-300">{player.bestWave}</span></div>
        </div>
      </button>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onGold} title="เติม Gold" className="hov px-3 py-1.5 bg-panel border-2 border-line flex items-center gap-1.5 font-pixel text-lg text-amber-300">
          <PixelIcon name="gold" size={20} />{formatNumber(gold)}
        </button>
        <button type="button" onClick={onSettings} aria-label="Settings" className="hov w-10 h-10 bg-panel border-2 border-line flex items-center justify-center"><PixelIcon name="gear" size={20} /></button>
      </div>
    </div>
  );
}

/** One status box (UI 2.2, v4.0): icon on top, a big number in the middle, "+N" floats up from the centre. */
function StatBox({ icon, value, title, color = 'text-white', children }) {
  const last = useRef(value);
  const [pops, setPops] = useState([]);
  useEffect(() => {
    const gain = value - last.current;
    last.current = value;
    if (gain <= 0) return undefined;
    const id = Math.random();
    setPops((p) => [...p.slice(-2), { id, gain }]);
    const t = setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1100);
    return () => clearTimeout(t);
  }, [value]);
  return (
    <div title={title} className="relative flex-1 min-w-0 h-full bg-panel border-2 border-line flex flex-col items-center justify-center leading-none">
      <span className="text-[clamp(12px,1.1vw,18px)]">{icon}</span>
      <span className={`font-pixel text-[clamp(16px,1.7vw,32px)] mt-1 ${color}`}>{children ?? (typeof value === 'number' ? short(value) : value)}</span>
      {pops.map((p) => <span key={p.id} className="absolute top-1/3 left-1/2 -translate-x-1/2 font-pixel text-sm text-emerald-300 animate-plus drop-shadow-[1px_1px_0_#000]">+{short(p.gain)}</span>)}
    </div>
  );
}

/** Status row above the battle (UI 2.2): Gold, weapons, armour this Run, heroes alive. */
export function StatusRow({ player, hud }) {
  const t = player.run?.totals ?? { gold: 0, weapons: 0, armors: 0 };
  const local = hud && !hud.idle ? hud : null;
  const heroes = local?.heroes ?? [];
  const size = heroes.length || player.team.length;
  const aliveN = heroes.length ? heroes.filter((h) => h.hp > 0).length : size;
  return (
    <div className="h-[clamp(52px,7.4vh,80px)] shrink-0 flex gap-2">
      <StatBox icon="🪙" value={t.gold + (local?.unsyncedGold ?? 0)} color="text-amber-300" title="Gold ที่ได้ใน Run นี้" />
      <StatBox icon="⚔" value={t.weapons + (local?.unsyncedWeapons ?? 0)} title="อาวุธที่ได้ใน Run นี้" />
      <StatBox icon="🛡" value={t.armors + (local?.unsyncedArmors ?? 0)} title="เกราะที่ได้ใน Run นี้" />
      <StatBox icon="👥" value={aliveN} title="ฮีโร่ที่ยังมีชีวิต / ขนาดทีม">
        <span className={aliveN <= 1 ? 'text-rose-400' : ''}>{aliveN}</span>/{size}
      </StatBox>
    </div>
  );
}

/** WAVE box, top right (UI 2.2): wave 48 px, then BEST, map x/50, BOSS IN, speed and AUTO. */
export function WavePanel({ hud, player, onSpeed, onAuto }) {
  const local = hud && !hud.idle ? hud : null;
  const wave = local?.wave ?? 1;
  const lastCleared = local?.lastCleared ?? 0;
  const best = Math.max(player.bestWave, lastCleared);
  const newBest = Boolean(player.run) && lastCleared > (player.run.bestAtStart ?? 0) && lastCleared >= player.bestWave && lastCleared > 0;
  const toBoss = wave % MINI_BOSS_EVERY === 0 ? 0 : MINI_BOSS_EVERY - (wave % MINI_BOSS_EVERY);
  const next = RUN_SPEEDS[(RUN_SPEEDS.indexOf(player.speed) + 1) % RUN_SPEEDS.length];
  return (
    <div className="flex flex-col gap-2">
      <div className={`bg-panel border-2 ${local?.nightmare ? 'border-rose-600' : 'border-line'} flex flex-col items-center justify-center py-2`}>
        <span className="font-pixel text-[clamp(11px,1vw,16px)] text-slate-400">WAVE</span>
        <span key={wave} className="font-pixel text-[clamp(28px,2.6vw,48px)] leading-none text-white animate-pop">{wave}</span>
      </div>
      <div className="flex flex-col gap-1 px-1 text-[clamp(10px,0.8vw,13px)]">
        <span className={`font-pixel ${newBest ? 'text-amber-300 animate-glow' : 'text-slate-300'}`} style={{ '--glow': '#fbbf24' }}>BEST {best}{newBest && ' · NEW BEST!'}</span>
        <span className="text-slate-200">{local?.mapName ?? MAPS[0].name} {local?.waveInMap ?? 1}/{WAVES_PER_MAP}</span>
        {local?.cycle > 0 && <span className="self-start font-pixel text-white bg-rose-700 px-1">💀 {cycleName(local.cycle)}</span>}
        <span className={`font-pixel ${toBoss === 0 ? 'text-rose-400 animate-pulse' : 'text-slate-200'}`}>💀 {toBoss === 0 ? 'BOSS!' : `BOSS IN ${toBoss}`}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" className="hov btn-3d font-pixel text-xs py-2 bg-[#2a2547] text-white" onClick={() => onSpeed(next)} title="กดเพื่อเปลี่ยนความเร็ว">≫ x{player.speed}</button>
        <button type="button" className={`hov btn-3d font-pixel text-xs py-2 ${player.auto ? 'bg-emerald-700 text-white' : 'bg-slate-600 text-slate-200'}`} onClick={() => onAuto(!player.auto)} title="AUTO เปิด = ทีมแพ้แล้วเริ่ม Wave 1 ใหม่ใน 2 วินาที และเลือกบัฟให้อัตโนมัติ">
          AUTO {player.auto ? '●ON' : '○OFF'}
        </button>
      </div>
    </div>
  );
}

/** SHOP: big button bottom right (UI 2.5). */
export function ShopButton({ onClick, active }) {
  const shop = MENUS.find((m) => m.id === 'shop');
  return (
    <button type="button" onClick={onClick}
      className={`hov btn-3d shop-sparkle relative w-full h-[clamp(120px,18.5vh,200px)] flex flex-col items-center justify-center gap-1 text-white ${active ? 'outline-2 outline-amber-300' : ''}`}
      style={{ background: shop.bg }}>
      <span className="text-[clamp(26px,2.4vw,44px)]">🃏</span>
      <span className="font-pixel text-[clamp(16px,1.5vw,26px)] drop-shadow-[2px_2px_0_#000]">✨ SHOP</span>
      <span className="text-[clamp(11px,0.9vw,15px)] text-violet-200">สุ่มฮีโร่</span>
    </button>
  );
}

const CATEGORY_LABEL = { attack: 'โจมตี', defense: 'ป้องกัน', recovery: 'ฟื้นฟู', speed: 'ความเร็ว', reward: 'รางวัล', special: 'พิเศษ' };

/** Left panel (UI 2.3, v4.0): 5 big menu buttons, buff panel 2×4 at the bottom. */
export function LeftPanel({ open, badges, onOpen, held = [], shattering, bell, onBell }) {
  return (
    <div className="w-[clamp(170px,15.6vw,300px)] shrink-0 flex flex-col gap-2 p-2 bg-[#120f22] border-r-2 border-black">
      <div className="flex flex-col gap-2">
        {MENUS.filter((m) => m.id !== 'shop').map((m) => (
          <button
            key={m.id} type="button" onClick={() => onOpen(m.id)}
            className={`hov btn-3d relative h-[clamp(48px,7.4vh,80px)] px-3 flex items-center gap-3 text-white ${open === m.id ? 'is-open' : ''}`}
            style={{ background: m.bg }}
          >
            <PixelIcon name={m.icon} size={28} />
            <span className="font-pixel text-[clamp(13px,1.05vw,20px)] drop-shadow-[2px_2px_0_#000]">{m.title}</span>
            {badges[m.id] && <span className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-black animate-pulse" />}
          </button>
        ))}
      </div>
      <div className="flex-1" />
      <div className="relative bg-panel border-2 border-line p-2">
        <div className="flex justify-between items-center font-pixel text-[clamp(11px,0.85vw,14px)] mb-1.5">
          <span className="text-violet-300">✨ BUFF {held.length}/{BUFF_MAX}</span>
          {bell && <button type="button" onClick={onBell} title="มีบัฟให้เลือก" className="text-lg animate-pulse hover:scale-110">🎁</button>}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: BUFF_MAX }, (_, i) => {
            const b = held[i];
            const def = b && getBuff(b.id);
            return (
              <div key={i} className={`group relative aspect-square max-w-[40px] w-full justify-self-center bg-black/60 flex items-center justify-center text-[clamp(14px,1.1vw,20px)] ${b ? 'border-2' : 'border-2 border-dashed border-slate-600'} ${shattering && b ? 'animate-shatter' : ''}`}
                style={b ? { borderColor: BUFF_RARITY_COLOR[b.rarity] } : undefined}>
                {b?.icon}
                {b && (
                  <div className="pointer-events-none absolute z-[80] bottom-full left-0 mb-1 w-48 hidden group-hover:block bg-panel border-2 p-2 text-left text-xs leading-snug" style={{ borderColor: BUFF_RARITY_COLOR[b.rarity] }}>
                    <div className="font-pixel" style={{ color: BUFF_RARITY_COLOR[b.rarity] }}>{b.icon} {b.name}</div>
                    <div className="text-[10px] uppercase text-slate-400">{b.rarity} · {CATEGORY_LABEL[def?.category] ?? ''}</div>
                    <div className="text-slate-200 mt-0.5">{b.text}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Hero card ~150×200 (UI 2.4): portrait, name +N, Lv, rarity frame, HP, skill, stats, gear. */
function HeroCard({ card, hero, items, onClick }) {
  const def = getHeroDef(card.heroId);
  const dead = card.hp <= 0;
  const hpPct = Math.max(0, Math.min(1, card.hp / card.maxHp));
  const s = card.stats ?? hero?.stats ?? {};
  const buffed = card.buffed ?? {};
  const gear = hero ? ['weapon', 'armor'].map((slot) => hero.equip[slot] && items.get(hero.equip[slot])).filter(Boolean) : [];
  const tip = [
    `${def.name} +${card.plus ?? 0} · Lv${card.level ?? hero?.level} ${CLASS_INFO[def.class].label} · ${RARITY_LABEL[def.rarity]}`,
    `HP ${card.hp}/${card.maxHp} · ATK ${s.atk} · DEF ${s.def} · SPD ${s.spd} · CRIT ${s.crit}% · CRIT DMG ${s.critDmg}%`,
    `สกิล: ${CLASS_INFO[def.class].skill.name} — ${CLASS_INFO[def.class].skill.text}`,
    hero?.pending ? `⏳ Run ถัดไป: ${Object.entries(hero.pending).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ')}` : '',
  ].filter(Boolean).join('\n');
  const statCls = (k) => (buffed[k] ? 'text-emerald-300' : 'text-slate-200');
  return (
    <button type="button" onClick={onClick} title={tip}
      className={`hov relative w-[clamp(118px,8vw,152px)] shrink-0 h-full min-h-0 px-panel p-1.5 flex flex-col gap-0.5 text-left text-[10px] leading-tight hover:brightness-110 ${dead ? 'grayscale opacity-60' : ''}`}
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
      <div className="text-right font-pixel text-[8px] text-slate-300">{dead ? '👻 ไม่ฟื้นจนจบ Run' : `${short(card.hp)}/${short(card.maxHp)}`}</div>
      <div className="flex items-center gap-1"><span className="font-pixel text-[8px] w-4">SK</span>
        <div className="flex-1 h-1.5 bg-black/70 border border-black"><div className={`h-full ${card.skill >= 1 ? 'bg-amber-300' : 'bg-violet-400'}`} style={{ width: `${(card.skill ?? 0) * 100}%` }} /></div>
        <span className="font-pixel text-[8px] w-7 text-right">{Math.round((card.skill ?? 0) * 100)}%</span>
      </div>
      <div className="grid grid-cols-2 gap-x-1 font-pixel text-[8px]">
        <span className={statCls('atk')}>⚔ATK {s.atk}</span><span className={statCls('def')}>🛡DEF {s.def}</span>
        <span className={statCls('spd')}>💨SPD {s.spd}</span><span className={statCls('crit')}>💥CRIT {s.crit}%</span>
      </div>
      <div className="truncate text-[9px] text-slate-300">Gear: {gear.length ? gear.map((g) => `${itemIcon(g)}+${g.plus}`).join(' ') : '—'}</div>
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
        <button type="button" onClick={onLocked} title="Blacksmith > ขยายช่องทีม"
          className="hov w-[clamp(96px,7vw,130px)] shrink-0 border-2 border-dashed border-slate-500 bg-black/40 flex flex-col items-center justify-center gap-1 text-[10px] font-pixel text-slate-300 hover:border-amber-300">
          <PixelIcon name="lock" size={14} />
          <span>ช่อง {next.slots}</span>
          <span className={player.bestWave >= next.wave ? 'text-emerald-300' : ''}>W{next.wave}</span>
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

/** "ทีมพ่ายแพ้" (UI 2.8): AUTO on counts down 2…1 to the next Run; AUTO off shows it for 1 s. */
export function DefeatOverlay({ defeat }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!defeat?.restartAt) return undefined;
    const id = setInterval(() => tick((x) => x + 1), 200);
    return () => clearInterval(id);
  }, [defeat?.restartAt]);
  if (!defeat) return null;
  const left = defeat.restartAt ? Math.max(1, Math.ceil((defeat.restartAt - Date.now()) / 1000)) : 0;
  return (
    <div className="absolute inset-0 z-[25] bg-black/70 flex items-center justify-center pointer-events-none">
      <div className="px-panel px-8 py-4 text-center animate-pop border-rose-500">
        <div className="font-pixel text-xl text-rose-400">💀 ทีมพ่ายแพ้ — ไปถึง Wave {defeat.wave}</div>
        <div className="mt-2 flex justify-center gap-4 font-pixel text-sm">
          <span className="text-amber-300">🪙 +{formatNumber(defeat.gold)}</span>
          <span className="text-slate-200">🗡 x{defeat.weapons}</span>
          <span className="text-slate-200">🛡 x{defeat.armors}</span>
        </div>
        {defeat.restartAt && <div className="mt-2 font-pixel text-sm text-emerald-300">AUTO: เริ่มใหม่ใน {left}…</div>}
      </div>
    </div>
  );
}

/** AUTO off: the team waits at Wave 1 — PLAY (main) and Checkpoint (secondary) (UI 2.8). */
export function PlayOverlay({ onPlay, onCheckpoint, busy }) {
  return (
    <div className="absolute inset-0 z-[15] flex items-center justify-center gap-3 pointer-events-none">
      <Button color="orange" size="lg" className="pointer-events-auto text-xl! px-8! animate-pop" disabled={busy} onClick={onPlay}>▶ PLAY (Wave 1)</Button>
      <Button color="dark" size="lg" className="pointer-events-auto animate-pop" onClick={onCheckpoint}>🗺 เลือก Checkpoint</Button>
    </div>
  );
}

/** "⏸ เกมหยุดชั่วคราว" (UI 2.9): shown when the player comes back to the tab or reopens the game. */
export function PausedModal({ run, onResume, busy }) {
  if (!run?.paused) return null;
  return (
    <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-4">
      <div className="px-panel px-8 py-5 text-center animate-pop max-w-md">
        <div className="font-pixel text-xl text-amber-300">⏸ เกมหยุดชั่วคราว</div>
        <p className="mt-3 text-sm text-slate-200">คุณออกจากหน้าเกม Run หยุดที่ Wave <span className="font-pixel text-white">{run.paused.wave}</span></p>
        <p className="text-sm text-slate-200">บัฟ {run.held.length} ตัวและ HP ทีมยังอยู่ครบ</p>
        <Button color="green" size="lg" className="mt-4" disabled={busy} onClick={onResume}>▶ เล่นต่อ</Button>
      </div>
    </div>
  );
}

/** Desktop only for now (UI 1.5, v4.1). */
export function DesktopOnly() {
  return (
    <div className="desktop-only fixed inset-0 z-[100] bg-ink flex-col items-center justify-center gap-4 text-center p-6">
      <div className="text-5xl">🖥</div>
      <p className="font-pixel text-amber-300">ตอนนี้รองรับเฉพาะคอมพิวเตอร์</p>
      <p className="text-sm text-slate-400">กรุณาเปิดเกมบนคอมพิวเตอร์ (Desktop)</p>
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
