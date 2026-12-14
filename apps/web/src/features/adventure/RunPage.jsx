import { useCallback, useEffect, useMemo, useState } from 'react';
import { BATTLE_SPEEDS, PROTOTYPE } from '@pwd/shared/constants';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import PhaserView from '../../game/PhaserView.jsx';
import BattleScene from '../../game/scenes/BattleScene.js';
import { Button, Currency, Bar, Panel, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import ResultModal from './ResultModal.jsx';

/** Battle view + HUD (GDD 5.2). */
export default function RunPage({ go }) {
  const { player, act, refresh, serverNow } = usePlayer();
  const [hud, setHud] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = player.run;

  useEffect(() => {
    if (!run) return undefined;
    const id = setInterval(refresh, 10_000);
    return () => clearInterval(id);
  }, [run?.id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const onReady = useCallback((game) => {
    game.events.on('hud', (h) => queueMicrotask(() => setHud(h)));
  }, []);
  const registry = useMemo(() => ({ run, serverNow, quality: player.settings.graphics }), [run, serverNow, player.settings.graphics]);

  const collect = async () => {
    setBusy(true);
    const data = await act(() => api.collectRun());
    setBusy(false);
    if (data?.result) setResult(data.result);
  };

  if (!run && !result) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3">
        <p>ไม่มี Run ที่กำลังเล่น</p>
        <Button color="orange" onClick={() => go('adventure')}>ไป Adventure</Button>
      </div>
    );
  }

  return (
    <div className="h-full relative bg-ink">
      {run && <PhaserView scene={BattleScene} registry={registry} onReady={onReady} className="absolute inset-0" />}

      {hud && run && (
        <>
          <div className="absolute top-0 inset-x-0 flex items-start justify-between p-2 gap-2 pointer-events-none">
            <Panel className="px-3 py-1.5 pointer-events-auto bg-black/70">
              <div className="flex items-baseline gap-2">
                <span className="font-pixel text-xl text-white">STAGE {hud.stage}</span>
                {hud.boss && <span className="font-pixel text-xs text-rose-400 animate-pulse">{hud.boss === 'area' ? 'AREA BOSS' : 'BOSS'}</span>}
                {hud.attempt > 0 && <span className="font-pixel text-xs text-orange-300">RETRY #{hud.attempt}</span>}
              </div>
              <div className="text-xs text-slate-300">{hud.areaName} · {hud.stageInArea}/{PROTOTYPE.STAGES_PER_AREA} · Wave {hud.wave}/{hud.waves}</div>
              <Bar value={hud.wave} max={hud.waves} color="#fb923c" className="w-48 mt-1" />
            </Panel>
            <Panel className="px-3 py-1.5 flex flex-col gap-0.5 text-sm pointer-events-auto bg-black/70 min-w-44">
              <div className="text-[10px] text-slate-400">รางวัลที่ยังไม่เก็บ</div>
              <Currency icon="gold" value={hud.pending.gold} className="text-amber-300" />
              <span className="text-xs text-blue-300 font-pixel">+{hud.pending.exp} EXP</span>
              <Currency icon="chest" value={`${hud.pending.items} ชิ้น`} className="text-amber-200 text-xs" />
              <span className="text-[11px] text-slate-400">ชนะ {hud.pending.victories} · แพ้ {hud.pending.defeats}</span>
              {(run.farm.goldGain > 0 || run.farm.expGain > 0 || run.farm.dropRate > 0) && (
                <span className="text-[10px] text-emerald-300">Gold +{run.farm.goldGain}% · EXP +{run.farm.expGain}% · Drop +{run.farm.dropRate}%</span>
              )}
            </Panel>
          </div>

          <div className="absolute bottom-0 inset-x-0 flex items-end justify-between p-2 gap-2">
            <Panel className="px-2 py-1.5 flex gap-1.5 bg-black/70 overflow-x-auto max-w-[55%]">
              {hud.heroes.map((h, i) => (
                <div key={i} className={`w-10 flex flex-col items-center ${h.hp <= 0 ? 'opacity-35 grayscale' : ''}`} title={h.hp <= 0 ? 'Knocked Out' : `${h.hp}/${h.maxHp}`}>
                  <img src={heroImage(h.heroId)} alt="" className="pixelated w-8 h-8" />
                  <Bar value={h.hp} max={h.maxHp} color={h.hp / h.maxHp > 0.5 ? '#4ade80' : h.hp / h.maxHp > 0.25 ? '#facc15' : '#ef4444'} className="w-full" />
                </div>
              ))}
            </Panel>
            <div className="flex gap-2 items-center">
              <Button size="sm" color="dark" onClick={() => go('lobby')} title="Run เล่นต่อแม้ออกจากหน้านี้">◀ Lobby</Button>
              <div className="flex">
                {BATTLE_SPEEDS.map((s) => <Button key={s} size="sm" color={hud.speed === s ? 'gold' : 'dark'} disabled={hud.finished} onClick={() => act(() => api.runSpeed(s))}>{s}x</Button>)}
              </div>
              {hud.finished ? (
                <Button color="green" disabled={busy} onClick={collect} className="animate-pulse">🏆 เก็บรางวัล & จบ Run</Button>
              ) : (
                <>
                  <Button size="sm" color="blue" disabled={busy} onClick={collect} title="ย้ายรางวัลเข้ากระเป๋า Run ยังเล่นต่อ"><span className="flex items-center gap-1"><PixelIcon name="chest" size={12} />Collect</span></Button>
                  {hud.stopping
                    ? <span className="font-pixel text-[10px] text-orange-300 bg-black/70 px-2 py-1">หยุดหลังจบ STAGE นี้...</span>
                    : <Button size="sm" color="red" disabled={busy} onClick={() => act(() => api.stopRun())}>■ Stop</Button>}
                </>
              )}
            </div>
          </div>
        </>
      )}

      <ResultModal result={result} onClose={() => { const ended = result.ended; setResult(null); if (ended) go('adventure'); }} />
    </div>
  );
}
