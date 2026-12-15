import { useEffect, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL, RARITIES, SUMMON_COST, PITY_LIMIT } from '@pwd/shared/constants';
import { getHeroDef, summonRateTable, CLASS_INFO } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PixelIcon, Bar } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const rank = (r) => RARITIES.indexOf(r);

/** Card-by-card reveal with a Skip button (UI doc 6.2). */
function SummonReveal({ heroes, onDone, onHeroes }) {
  const [shown, setShown] = useState(0);
  const best = heroes.reduce((a, h) => Math.max(a, rank(getHeroDef(h.heroId).rarity)), 0);
  const bestColor = RARITY_COLOR[RARITIES[best]];
  useEffect(() => {
    if (shown >= heroes.length) return undefined;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : 320);
    return () => clearTimeout(t);
  }, [shown, heroes.length]);

  return (
    <div className="absolute inset-0 z-50 bg-black/85 flex flex-col items-center justify-center gap-6 p-4">
      {shown === 0 && <div className="w-40 h-40 rounded-full animate-pulse" style={{ background: `radial-gradient(circle, ${bestColor}, transparent 70%)` }} />}
      <div className={`grid gap-3 ${heroes.length > 1 ? 'grid-cols-5' : 'grid-cols-1'}`}>
        {heroes.slice(0, shown).map((h) => {
          const def = getHeroDef(h.heroId);
          const color = RARITY_COLOR[def.rarity];
          return (
            <div key={h.uid} className="animate-pop w-28 px-panel p-2 flex flex-col items-center gap-1" style={{ borderColor: color, boxShadow: `0 0 ${8 + rank(def.rarity) * 6}px ${color}`, '--glow': color }}>
              <img src={heroImage(h.heroId)} alt={def.name} className={`pixelated w-20 h-20 ${rank(def.rarity) >= 3 ? 'animate-glow' : ''}`} />
              <span className="font-pixel text-[10px]" style={{ color }}>{RARITY_LABEL[def.rarity]}</span>
              <span className="text-xs text-center leading-tight">{def.name}</span>
              <span className="text-[10px] text-slate-400">{CLASS_INFO[def.class].label}{h.duplicate ? ' · Dupe → Use to Enhance' : ' · New!'}</span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        {shown < heroes.length ? <Button color="dark" onClick={() => setShown(heroes.length)}>Skip ▶▶</Button> : (
          <>
            <Button color="purple" onClick={onDone}>Summon Again</Button>
            <Button color="blue" onClick={onHeroes}>Go to Heroes</Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Shop (UI 9): Gold only (v3.0). Every summoned hero is an NFT. */
export default function ShopWindow({ open }) {
  const { player, act } = usePlayer();
  const [reveal, setReveal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('standard');

  const pull = async (count) => {
    setBusy(true);
    const data = await act(() => api.summon(count));
    setBusy(false);
    if (data) setReveal(data.heroes);
  };
  const short = player.gold < SUMMON_COST[1];

  return (
    <div className="h-full flex gap-3 p-3">
      <Panel className="w-40 shrink-0 p-2 flex flex-col gap-1.5">
        {[['standard', 'Standard'], ['event', 'Event 🔥'], ['rateup', 'Rate-Up']].map(([id, label]) => (
          <Button key={id} size="sm" color={banner === id ? 'purple' : 'dark'} disabled={id !== 'standard'} title={id !== 'standard' ? 'Coming soon' : ''} onClick={() => setBanner(id)}>▸ {label}</Button>
        ))}
      </Panel>
      <Panel className="flex-1 p-4 flex flex-col items-center justify-center gap-3 relative overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 40%, #6d28d9aa, #17142a 70%)' }}>
        <div className="flex -space-x-4">
          {['void_empress', 'phoenix_saint', 'eclipse_reaper'].map((id, i) => <img key={id} src={heroImage(id)} alt="" className="pixelated w-24 h-24 animate-bob" style={{ animationDelay: `${i * 0.3}s` }} />)}
        </div>
        <div className="text-center">
          <div className="font-pixel text-2xl text-violet-200 drop-shadow-[2px_2px_0_#000]">HERO SUMMON</div>
          <div className="text-sm text-slate-300">Epic+ heroes are NFTs and can be traded · higher enhance = more value</div>
        </div>
        <div className="w-72">
          <div className="flex justify-between text-xs mb-1"><span>{PITY_LIMIT - player.pity} pulls until guaranteed Epic+</span><span className="font-pixel">{player.pity}/{PITY_LIMIT}</span></div>
          <Bar value={player.pity} max={PITY_LIMIT} color="#c084fc" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button color="purple" size="lg" disabled={busy || player.gold < SUMMON_COST[1]} onClick={() => pull(1)}><span className="flex flex-col items-center"><span>Summon 1</span><span className="flex items-center gap-1 text-sm"><PixelIcon name="gold" size={14} />{SUMMON_COST[1].toLocaleString()}</span></span></Button>
          <Button color="purple" size="lg" disabled={busy || player.gold < SUMMON_COST[10]} onClick={() => pull(10)}><span className="flex flex-col items-center"><span>Summon 10</span><span className="flex items-center gap-1 text-sm"><PixelIcon name="gold" size={14} />{SUMMON_COST[10].toLocaleString()}</span></span></Button>
        </div>
        {player.gold < SUMMON_COST[10] && <Button size="sm" color="gold" onClick={() => open('market', { tab: 'topup' })}>{short ? 'Not enough Gold — ' : ''}Top Up Gold</Button>}
        <p className="text-[11px] text-slate-400">Summon 10 guarantees at least 1 Rare+ · Duplicates → use to enhance at the Blacksmith</p>
      </Panel>
      <Panel className="w-56 shrink-0 p-3">
        <div className="font-pixel text-sm text-violet-300 mb-2">Drop Rates</div>
        {summonRateTable().map(({ rarity, rate }) => (
          <div key={rarity} className="flex justify-between text-sm py-1 border-b border-line/50">
            <span style={{ color: RARITY_COLOR[rarity] }}>{RARITY_LABEL[rarity]}</span>
            <span className="font-pixel text-xs">{(rate * 100).toFixed(1)}%</span>
          </div>
        ))}
        <p className="text-[11px] text-slate-500 mt-3">Gold only · {PITY_LIMIT} pulls without an Epic+ guarantees one on the next pull</p>
      </Panel>
      {reveal && <SummonReveal heroes={reveal} onDone={() => setReveal(null)} onAgain={() => { setReveal(null); }} onHeroes={() => { setReveal(null); open('heroes'); }} />}
    </div>
  );
}
