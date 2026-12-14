import { useEffect, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL, RARITIES, SUMMON_COST, PITY_LIMIT } from '@pwd/shared/constants';
import { getHeroDef, summonRateTable, CLASS_INFO } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, Currency, PixelIcon, Bar } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const rank = (r) => RARITIES.indexOf(r);

/** Card-by-card reveal with a Skip button (UI doc 6.2). */
function SummonReveal({ heroes, onDone }) {
  const [shown, setShown] = useState(0);
  const best = heroes.reduce((a, h) => Math.max(a, rank(getHeroDef(h.heroId).rarity)), 0);
  const bestColor = RARITY_COLOR[RARITIES[best]];
  useEffect(() => {
    if (shown >= heroes.length) return undefined;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : 320);
    return () => clearTimeout(t);
  }, [shown, heroes.length]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center gap-6 p-4">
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
              <span className="text-[10px] text-slate-400">{CLASS_INFO[def.class].label}{h.duplicate ? ' · ซ้ำ' : ' · ใหม่!'}</span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        {shown < heroes.length ? <Button color="dark" onClick={() => setShown(heroes.length)}>Skip ▶▶</Button> : <Button color="purple" onClick={onDone}>ตกลง</Button>}
      </div>
    </div>
  );
}

export default function ShopPage({ go }) {
  const { player, act } = usePlayer();
  const [reveal, setReveal] = useState(null);
  const [busy, setBusy] = useState(false);

  const pull = async (count, currency) => {
    setBusy(true);
    const data = await act(() => api.summon(count, currency));
    setBusy(false);
    if (data) setReveal(data.heroes);
  };

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="SHOP" color="#c084fc" onBack={() => go('lobby')} player={player}>
        <Currency icon="ticket" value={player.tickets} className="text-pink-300 text-sm" />
      </PageHeader>
      <div className="flex-1 min-h-0 flex gap-4 p-4">
        <Panel className="flex-1 p-5 flex flex-col items-center justify-center gap-4 relative overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 40%, #6d28d9aa, #17142a 70%)' }}>
          <div className="flex -space-x-4">
            {['void_empress', 'phoenix_saint', 'eclipse_reaper'].map((id, i) => <img key={id} src={heroImage(id)} alt="" className="pixelated w-28 h-28 animate-bob" style={{ animationDelay: `${i * 0.3}s` }} />)}
          </div>
          <div className="text-center">
            <div className="font-pixel text-2xl text-violet-200 drop-shadow-[2px_2px_0_#000]">HERO SUMMON</div>
            <div className="text-sm text-slate-300">ฮีโร่จากการสุ่มเป็น NFT Hero (Stat เต็ม · ได้ Token)</div>
          </div>
          <div className="w-72">
            <div className="flex justify-between text-xs mb-1"><span>Pity (การันตี Epic+)</span><span className="font-pixel">{player.pity}/{PITY_LIMIT}</span></div>
            <Bar value={player.pity} max={PITY_LIMIT} color="#c084fc" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button color="gold" disabled={busy || player.gold < SUMMON_COST.gold[1]} onClick={() => pull(1, 'gold')}><span className="flex items-center gap-1">x1 <PixelIcon name="gold" size={14} />{SUMMON_COST.gold[1].toLocaleString()}</span></Button>
            <Button color="gold" disabled={busy || player.gold < SUMMON_COST.gold[10]} onClick={() => pull(10, 'gold')}><span className="flex items-center gap-1">x10 <PixelIcon name="gold" size={14} />{SUMMON_COST.gold[10].toLocaleString()}</span></Button>
            <Button color="blue" disabled={busy || player.token < SUMMON_COST.token[1]} onClick={() => pull(1, 'token')}><span className="flex items-center gap-1">x1 <PixelIcon name="token" size={14} />{SUMMON_COST.token[1]}</span></Button>
            <Button color="blue" disabled={busy || player.token < SUMMON_COST.token[10]} onClick={() => pull(10, 'token')}><span className="flex items-center gap-1">x10 <PixelIcon name="token" size={14} />{SUMMON_COST.token[10]}</span></Button>
            <Button color="purple" className="col-span-2" disabled={busy || player.tickets < 1} onClick={() => pull(1, 'ticket')}><span className="flex items-center gap-1 justify-center">ใช้ตั๋วสุ่ม x1 <PixelIcon name="ticket" size={14} />({player.tickets})</span></Button>
          </div>
          <p className="text-[11px] text-slate-400">สุ่ม 10 ครั้ง การันตี Rare ขึ้นไปอย่างน้อย 1 ตัว · ตั๋วได้จากการชนะ Map Boss</p>
        </Panel>
        <Panel className="w-64 shrink-0 p-4">
          <div className="font-pixel text-sm text-violet-300 mb-2">อัตราการได้ (Rates)</div>
          {summonRateTable().map(({ rarity, rate }) => (
            <div key={rarity} className="flex justify-between text-sm py-1 border-b border-line/50">
              <span style={{ color: RARITY_COLOR[rarity] }}>{RARITY_LABEL[rarity]}</span>
              <span className="font-pixel text-xs">{(rate * 100).toFixed(1)}%</span>
            </div>
          ))}
          <p className="text-[11px] text-slate-500 mt-3">ไม่มี Gem ในเกม — ใช้ Gold หรือ Token เท่านั้น · Pity: ไม่ได้ Epic+ ครบ {PITY_LIMIT} ครั้ง ครั้งถัดไปได้ Epic+ แน่นอน</p>
        </Panel>
      </div>
      {reveal && <SummonReveal heroes={reveal} onDone={() => setReveal(null)} />}
    </div>
  );
}
