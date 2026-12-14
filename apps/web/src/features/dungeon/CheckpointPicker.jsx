import { useEffect, useState } from 'react';
import { WAVES_PER_MAP, WAVES_PER_CYCLE } from '@pwd/shared/constants';
import { MAPS, cycleName, rewardMultiplier } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, PixelIcon } from '../../components/ui.jsx';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

/** Small picture of a map, drawn from its palette (dark for Nightmare). */
function MapThumb({ map, nightmare, locked }) {
  if (locked) return <div className="h-20 bg-black flex items-center justify-center text-3xl text-slate-700">?</div>;
  return (
    <div className="h-20 relative overflow-hidden" style={{ background: `linear-gradient(180deg, ${hex(map.sky[0])}, ${hex(map.sky[1])} 55%, ${hex(map.ground)} 55%)`, filter: nightmare ? 'brightness(0.45) saturate(1.4) hue-rotate(-15deg)' : undefined }}>
      <div className="absolute left-0 right-0" style={{ top: '38%', height: '17%', background: hex(map.mid), clipPath: 'polygon(0 100%,10% 30%,22% 80%,35% 10%,50% 70%,63% 20%,78% 75%,90% 25%,100% 60%,100% 100%)' }} />
      <span className="absolute bottom-1 right-1 text-2xl drop-shadow-[2px_2px_0_#000]">{map.icon}</span>
      {nightmare && <span className="absolute top-1 left-1 text-sm">💀</span>}
    </div>
  );
}

/**
 * Checkpoint picker (UI 2.12, v3.3): map cards with picture, start wave, status and reward multiplier.
 * Opened from the PLAY screen or the Dungeon window. Starting ends the current Run (warned only if one runs).
 */
export default function CheckpointPicker({ initialWave, onClose }) {
  const { player, act } = usePlayer();
  const latest = player.latestCheckpoint;
  const [wave, setWave] = useState(initialWave ?? latest);
  const [cycle, setCycle] = useState(Math.floor(((initialWave ?? latest) - 1) / WAVES_PER_CYCLE));
  const [busy, setBusy] = useState(false);
  const run = player.run;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const start = async () => {
    setBusy(true);
    const ok = await act(() => api.startRun(wave));
    setBusy(false);
    if (ok) onClose();
  };
  const sel = (wave - 1) % WAVES_PER_CYCLE;
  const selMap = MAPS[Math.floor(sel / WAVES_PER_MAP)];
  const maxCycle = player.cycles - 1;

  return (
    <div className="absolute inset-0 z-[48] bg-black/70 flex items-center justify-center p-3" onClick={onClose}>
      <div className="px-panel w-full max-w-4xl flex flex-col animate-pop border-orange-400" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-3 py-1.5 border-b-3 border-orange-400 bg-orange-400/20">
          <span className="font-pixel text-orange-300">🗺 เลือก CHECKPOINT</span>
          <div className="flex">
            <Button size="sm" color={cycle === 0 ? 'orange' : 'dark'} onClick={() => setCycle(0)}>Normal</Button>
            <Button size="sm" color={cycle > 0 ? 'red' : 'dark'} disabled={maxCycle < 1} onClick={() => setCycle(Math.max(1, cycle))} title={maxCycle < 1 ? 'ปลดล็อกเมื่อผ่าน Wave 250' : ''}>
              {maxCycle < 1 && <PixelIcon name="lock" size={10} className="mr-1" />}Nightmare
            </Button>
          </div>
          <div className="flex-1" />
          <span className="font-pixel text-xs text-slate-300">Best: <span className="text-amber-300">{player.bestWave}</span></span>
          <Button size="sm" color="dark" onClick={onClose}>✕</Button>
        </div>

        <div className="flex items-center gap-2 p-3">
          <Button size="sm" color="dark" disabled={cycle === 0} onClick={() => setCycle(cycle - 1)} title="Cycle ก่อนหน้า">◄</Button>
          <div className="flex-1 grid grid-cols-5 gap-2">
            {MAPS.map((m, i) => {
              const first = cycle * WAVES_PER_CYCLE + i * WAVES_PER_MAP + 1;
              const unlocked = player.checkpoints.includes(first);
              const cleared = player.bestWave >= first + WAVES_PER_MAP - 1;
              const picked = first === wave;
              return (
                <button key={m.id} type="button" disabled={!unlocked} onClick={() => setWave(first)}
                  className={`px-panel p-0 overflow-hidden text-left transition-transform ${picked ? 'border-amber-300! -translate-y-1' : 'hover:-translate-y-0.5'} ${unlocked ? '' : 'opacity-70'}`}>
                  <MapThumb map={m} nightmare={cycle > 0} locked={!unlocked} />
                  <div className="p-1.5 text-[11px] leading-snug">
                    <div className="font-bold text-white truncate">{unlocked ? m.name : '???'}</div>
                    <div className="font-pixel text-[10px] text-slate-300">Wave {first}</div>
                    <div className="text-[10px]">{!unlocked ? `🔒 W${first - 1}` : first === latest ? '📍 ล่าสุด' : cleared ? '✅ ผ่านแล้ว' : '✅'}</div>
                    <div className="font-pixel text-[10px] text-amber-300">{unlocked ? `x${rewardMultiplier(first).toFixed(1)}` : ''}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <Button size="sm" color="dark" disabled={cycle >= maxCycle} onClick={() => setCycle(cycle + 1)} title={`Cycle ถัดไป (${cycleName(cycle + 1)})`}>►</Button>
        </div>

        <div className="border-t-3 border-line px-3 py-2 flex items-center gap-3">
          <div className="text-sm flex-1">
            <div>{selMap.icon} {selMap.name}{cycle > 0 ? ` (${cycleName(Math.floor((wave - 1) / WAVES_PER_CYCLE))})` : ''} · เริ่มที่ <span className="font-pixel text-amber-300">Wave {wave}</span> · ตัวคูณรางวัล x{rewardMultiplier(wave).toFixed(1)}</div>
            <div className="text-xs text-slate-400">ค่าใช้จ่าย: — (ยังไม่กำหนด)</div>
            {run && <div className="text-xs text-rose-300">⚠ Run ปัจจุบัน (Wave {run.current.wave}) จะจบ{run.held.length ? ` และบัฟ ${run.held.length} ตัวจะหาย` : ''}</div>}
          </div>
          <Button color="dark" onClick={onClose}>ยกเลิก</Button>
          <Button color="orange" disabled={busy || !player.checkpoints.includes(wave)} onClick={start}>▶ เริ่มที่ Checkpoint นี้</Button>
        </div>
      </div>
    </div>
  );
}
