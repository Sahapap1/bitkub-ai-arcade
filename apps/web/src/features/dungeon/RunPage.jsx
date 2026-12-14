import { useCallback, useEffect, useMemo, useState } from 'react';
import { RUN_SPEEDS, WAVES_PER_MAP } from '@pwd/shared/constants';
import { cycleName } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import PhaserView from '../../game/PhaserView.jsx';
import WaveRunScene from '../../game/scenes/WaveRunScene.js';
import { Button, Currency, Bar, Panel } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import ResultModal from './ResultModal.jsx';

/** Wave Run screen (GDD 8.3): battle playback + HUD. */
export default function RunPage({ go }) {
  const { player, act, refresh, serverNow } = usePlayer();
  const [hud, setHud] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = player.run;

  // Resync with the server every 10 s; the scene simulates in between.
  useEffect(() => {
    if (!run) return undefined;
    const id = setInterval(refresh, 10_000);
    return () => clearInterval(id);
  }, [run?.id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const onReady = useCallback((game) => {
    game.events.on('hud', (h) => queueMicrotask(() => setHud(h)));
  }, []);
  const registry = useMemo(() => ({ run, serverNow, quality: player.settings.graphics }), [run, serverNow, player.settings.graphics]);

  const finish = async (fn) => {
    setBusy(true);
    const data = await act(fn);
    setBusy(false);
    if (data?.result) setResult(data.result);
  };

  if (!run && !result) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3">
        <p>ไม่มี Run ที่กำลังวิ่ง</p>
        <Button color="orange" onClick={() => go('dungeon')}>ไป Dungeon</Button>
      </div>
    );
  }

  const speed = run?.speed ?? 1;
  return (
    <div className="h-full relative bg-ink">
      {run && <PhaserView scene={WaveRunScene} registry={registry} onReady={onReady} className="absolute inset-0" />}

      {hud && run && (
        <>
          {/* Top HUD */}
          <div className="absolute top-0 inset-x-0 flex items-start justify-between p-2 gap-2 pointer-events-none">
            <Panel className="px-3 py-1.5 pointer-events-auto bg-black/70">
              <div className="flex items-baseline gap-2">
                <span className="font-pixel text-xl text-white">WAVE {hud.wave}</span>
                {hud.isMapBoss && <span className="font-pixel text-xs text-rose-400 animate-pulse">MAP BOSS</span>}
                {hud.isMiniBoss && <span className="font-pixel text-xs text-amber-400 animate-pulse">MINI BOSS</span>}
              </div>
              <div className="text-xs text-slate-300">{hud.mapName} {hud.cycle > 0 && <span className="text-rose-400">· {cycleName(hud.cycle)}</span>} · {hud.waveInMap}/{WAVES_PER_MAP}</div>
              <Bar value={hud.waveInMap} max={WAVES_PER_MAP} color="#fb923c" className="w-48 mt-1" />
            </Panel>
            <Panel className="px-3 py-1.5 flex flex-col gap-0.5 text-sm pointer-events-auto bg-black/70">
              <Currency icon="gold" value={hud.loot.gold} className="text-amber-300" />
              <Currency icon="token" value={hud.loot.token} digits={3} className="text-cyan-300" />
              <div className="flex gap-3">
                <Currency icon="stone" value={hud.loot.stones} className="text-violet-300 text-xs" />
                <Currency icon="chest" value={hud.loot.items.length} className="text-amber-200 text-xs" />
              </div>
            </Panel>
          </div>

          {/* Bottom HUD: team HP, speed, stop */}
          <div className="absolute bottom-0 inset-x-0 flex items-end justify-between p-2 gap-2">
            <Panel className="px-2 py-1.5 flex gap-1.5 bg-black/70 overflow-x-auto max-w-[60%]">
              {hud.heroes.map((h, i) => (
                <div key={i} className={`w-10 flex flex-col items-center ${h.hp <= 0 ? 'opacity-35 grayscale' : ''}`}>
                  <img src={heroImage(h.heroId)} alt="" className="pixelated w-8 h-8" />
                  <Bar value={h.hp} max={h.maxHp} color={h.hp / h.maxHp > 0.5 ? '#4ade80' : h.hp / h.maxHp > 0.25 ? '#facc15' : '#ef4444'} className="w-full" />
                </div>
              ))}
            </Panel>
            <div className="flex gap-2 items-center">
              <Button size="sm" color="dark" onClick={() => go('lobby')} title="Run ยังวิ่งต่อแม้ออกจากหน้านี้">◀ Lobby</Button>
              <div className="flex">
                {RUN_SPEEDS.map((s) => <Button key={s} size="sm" color={speed === s ? 'gold' : 'dark'} disabled={hud.finished} onClick={() => act(() => api.runSpeed(s))}>x{s}</Button>)}
              </div>
              {hud.finished ? (
                <Button color="green" disabled={busy} onClick={() => finish(() => api.claimRun())} className="animate-pulse">🏆 รับรางวัล</Button>
              ) : (
                <Button size="sm" color="red" disabled={busy} onClick={() => { if (confirm('หยุด Run ตอนนี้? จะได้รางวัลของ Wave ที่เคลียร์แล้ว')) finish(() => api.stopRun()); }}>■ Stop</Button>
              )}
            </div>
          </div>
        </>
      )}

      <ResultModal result={result} onClose={() => { setResult(null); go('dungeon'); }} />
    </div>
  );
}
