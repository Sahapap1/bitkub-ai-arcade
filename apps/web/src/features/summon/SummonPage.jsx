import { useEffect, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL, RARITIES, PROTOTYPE, MAX_STARS } from '@pwd/shared/constants';
import { getHeroDef, summonRateTable, CLASS_INFO } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const rank = (r) => RARITIES.indexOf(r);

function SummonReveal({ heroes, onDone }) {
  const [shown, setShown] = useState(0);
  const best = heroes.reduce((a, h) => Math.max(a, rank(getHeroDef(h.heroId).rarity)), 0);
  useEffect(() => {
    if (shown >= heroes.length) return undefined;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : 320);
    return () => clearTimeout(t);
  }, [shown, heroes.length]);
  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center gap-6 p-4">
      {shown === 0 && <div className="w-40 h-40 rounded-full animate-pulse" style={{ background: `radial-gradient(circle, ${RARITY_COLOR[RARITIES[best]]}, transparent 70%)` }} />}
      <div className={`grid gap-3 ${heroes.length > 1 ? 'grid-cols-5' : 'grid-cols-1'}`}>
        {heroes.slice(0, shown).map((h) => {
          const def = getHeroDef(h.heroId);
          const color = RARITY_COLOR[def.rarity];
          return (
            <div key={h.uid} className="animate-pop w-28 px-panel p-2 flex flex-col items-center gap-1" style={{ borderColor: color, boxShadow: `0 0 ${8 + rank(def.rarity) * 8}px ${color}`, '--glow': color }}>
              <img src={heroImage(h.heroId)} alt={def.name} className={`pixelated w-20 h-20 ${rank(def.rarity) >= 2 ? 'animate-glow' : ''}`} />
              <span className="font-pixel text-[10px]" style={{ color }}>{RARITY_LABEL[def.rarity]}</span>
              <span className="text-xs text-center leading-tight">{def.name}</span>
              <span className="text-[10px] text-slate-400">{CLASS_INFO[def.class].label}{h.duplicate ? (MAX_STARS[def.rarity] > 1 ? ' · ซ้ำ (ใช้อัป Star)' : ' · ซ้ำ') : ' · ใหม่!'}</span>
            </div>
          );
        })}
      </div>
      {shown < heroes.length ? <Button color="dark" onClick={() => setShown(heroes.length)}>Skip ▶▶</Button> : <Button color="purple" onClick={onDone}>ตกลง</Button>}
    </div>
  );
}

export default function SummonPage({ go }) {
  const { player, act } = usePlayer();
  const [reveal, setReveal] = useState(null);
  const [busy, setBusy] = useState(false);
  const pull = async (count) => {
    setBusy(true);
    const data = await act(() => api.summon(count));
    setBusy(false);
    if (data) setReveal(data.heroes);
  };
  return (
    <div className="h-full flex flex-col">
      <PageHeader title="SUMMON" color="#c084fc" onBack={() => go('lobby')} player={player} />
      <div className="flex-1 min-h-0 flex gap-4 p-4">
        <Panel className="flex-1 p-5 flex flex-col items-center justify-center gap-4" style={{ background: 'radial-gradient(circle at 50% 40%, #6d28d9aa, #17142a 70%)' }}>
          <div className="flex -space-x-4">
            {['void_empress', 'dragon_lancer', 'eclipse_reaper'].map((id, i) => <img key={id} src={heroImage(id)} alt="" className="pixelated w-28 h-28 animate-bob" style={{ animationDelay: `${i * 0.3}s` }} />)}
          </div>
          <div className="text-center">
            <div className="font-pixel text-2xl text-violet-200 drop-shadow-[2px_2px_0_#000]">HERO SUMMON</div>
            <div className="text-sm text-slate-300">ได้ตัวซ้ำ = ใช้ทำ Star Upgrade</div>
          </div>
          <div className="flex gap-3">
            {[1, 10].map((n) => (
              <Button key={n} color="gold" size="lg" disabled={busy || player.gold < PROTOTYPE.SUMMON_COST[n]} onClick={() => pull(n)}>
                <span className="flex items-center gap-1">x{n} <PixelIcon name="gold" size={16} />{PROTOTYPE.SUMMON_COST[n].toLocaleString()}</span>
              </Button>
            ))}
          </div>
        </Panel>
        <Panel className="w-64 shrink-0 p-4">
          <div className="font-pixel text-sm text-violet-300 mb-2">อัตราการได้</div>
          {summonRateTable().map(({ rarity, rate }) => (
            <div key={rarity} className="flex justify-between text-sm py-1 border-b border-line/50">
              <span style={{ color: RARITY_COLOR[rarity] }}>{RARITY_LABEL[rarity]}</span>
              <span className="font-pixel text-xs">{(rate * 100).toFixed(1)}%</span>
            </div>
          ))}
          <p className="text-[11px] text-slate-500 mt-3">อัตราและราคาเป็นค่าชั่วคราวของ Prototype (GDD ยังไม่สรุป)</p>
        </Panel>
      </div>
      {reveal && <SummonReveal heroes={reveal} onDone={() => setReveal(null)} />}
    </div>
  );
}
