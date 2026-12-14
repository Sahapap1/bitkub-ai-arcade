import { useState } from 'react';
import { WAVES_PER_MAP, WAVES_PER_CYCLE, RARITY_COLOR } from '@pwd/shared/constants';
import { MAPS, cycleName, rewardMultiplier, buildWave } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PixelIcon, Confirm } from '../../components/ui.jsx';
import { monsterImage } from '../../game/sprites/pixelArt.js';

const hex = (c, a = '') => `#${c.toString(16).padStart(6, '0')}${a}`;

/** Dungeon (UI 7): world map and Checkpoint start. Starting ends the current Run and its buffs. */
export default function DungeonWindow({ close }) {
  const { player, act } = usePlayer();
  const latest = player.latestCheckpoint;
  const here = player.run ? Math.floor((player.run.current.wave - 1) / WAVES_PER_MAP) * WAVES_PER_MAP + 1 : 1;
  const [cycle, setCycle] = useState(Math.floor((latest - 1) / WAVES_PER_CYCLE));
  const [startWave, setStartWave] = useState(latest);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setConfirm(false);
    setBusy(true);
    const ok = await act(() => api.startRun(startWave));
    setBusy(false);
    if (ok) close();
  };

  const sel = (startWave - 1) % WAVES_PER_CYCLE;
  const selMap = MAPS[Math.floor(sel / WAVES_PER_MAP)];
  const preview = [...new Map([...buildWave(startWave, 1), ...buildWave(startWave + 9, 1), ...buildWave(startWave + 49, 1)].map((m) => [m.id + m.kind, m])).values()].slice(0, 7);
  const run = player.run;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-3 pt-2">
        {Array.from({ length: Math.max(2, player.cycles) }, (_, c) => (
          <Button key={c} size="sm" color={cycle === c ? (c ? 'red' : 'orange') : 'dark'} disabled={c >= player.cycles} onClick={() => setCycle(c)} title={c >= player.cycles ? 'ปลดล็อกเมื่อผ่าน Wave 250' : ''}>
            {c >= player.cycles && <PixelIcon name="lock" size={10} className="mr-1" />}{cycleName(c)}
          </Button>
        ))}
        <span className="ml-auto font-pixel text-xs text-slate-300">Best: Wave <span className="text-amber-300">{player.bestWave}</span></span>
      </div>

      {/* World map (UI 7.1) */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-6">
        <div className="relative w-full max-w-4xl">
          <div className="absolute left-8 right-8 top-1/2 h-1.5 bg-[repeating-linear-gradient(90deg,#fde68a_0_10px,transparent_10px_18px)] opacity-50" />
          <div className="relative grid grid-cols-5 gap-3">
            {MAPS.map((m, i) => {
              const first = cycle * WAVES_PER_CYCLE + i * WAVES_PER_MAP + 1;
              const cleared = player.bestWave >= first + WAVES_PER_MAP - 1;
              const unlocked = player.checkpoints.includes(first);
              const icons = `${cleared ? '✅' : first === latest ? '📍' : unlocked ? '🚩' : '🔒'}${first === here && run ? '🚶' : ''}`;
              return (
                <button
                  key={m.id} type="button" disabled={!unlocked} onClick={() => setStartWave(first)}
                  className={`px-panel p-2 flex flex-col items-center gap-1 transition-transform ${first === startWave ? '-translate-y-2 border-amber-300!' : ''} ${unlocked ? 'hover:-translate-y-1' : 'brightness-50 grayscale'}`}
                  style={{ backgroundColor: '#17142a', backgroundImage: `linear-gradient(180deg, ${hex(m.sky[0], cycle ? '55' : 'aa')}, ${hex(m.ground, cycle ? '66' : 'cc')})` }}
                >
                  <span className="text-3xl">{m.icon}</span>
                  <span className="text-sm font-bold text-white drop-shadow-[1px_1px_0_#000]">{m.name}</span>
                  <span className="font-pixel text-[10px] text-white drop-shadow-[1px_1px_0_#000]">W{first}</span>
                  <span className="text-lg">{icons}</span>
                </button>
              );
            })}
          </div>
          <p className="text-center text-[10px] text-slate-400 mt-2">✅ ผ่านแล้ว · 📍 Checkpoint ล่าสุด · 🔒 ยังไม่ปลดล็อก · 🚶 ทีมอยู่ตรงนี้</p>
        </div>
      </div>

      <div className="px-4 flex items-end gap-2 justify-center pb-1">
        <span className="text-xs text-slate-400 mr-2 self-center">มอนสเตอร์ใน {selMap.name}:</span>
        {preview.map((m) => (
          <div key={m.id + m.kind} className="flex flex-col items-center" title={m.name}>
            <img src={monsterImage(m)} alt={m.name} className="pixelated" style={{ width: m.kind === 'boss' ? 52 : m.kind === 'mini' ? 42 : 32 }} />
            <span className="text-[9px] font-pixel" style={{ color: m.kind === 'boss' ? RARITY_COLOR.mythic : m.kind === 'mini' ? RARITY_COLOR.legendary : '#cbd5e1' }}>{m.kind === 'normal' ? '' : m.kind === 'boss' ? 'BOSS' : 'MINI'}</span>
          </div>
        ))}
      </div>

      <Panel className="m-3 mt-1 px-4 py-2 flex items-center gap-4">
        <div className="text-sm">
          <div>เลือก: {selMap.icon} {selMap.name} <span className="font-pixel text-amber-300">(Wave {startWave})</span> · ตัวคูณรางวัล x{rewardMultiplier(startWave).toFixed(1)}</div>
          {run && <div className="text-xs text-rose-300">⚠ Run ปัจจุบันจะจบ และบัฟทั้งหมดจะหาย</div>}
        </div>
        <div className="flex-1" />
        <Button color="orange" size="lg" disabled={busy || !player.team.length} onClick={() => (run ? setConfirm(true) : start())}>▶ เริ่มที่นี่</Button>
      </Panel>

      <Confirm open={confirm} title="เริ่มจาก Checkpoint?" okLabel="เริ่มที่นี่" onOk={start} onCancel={() => setConfirm(false)}>
        <p>Run ปัจจุบัน (Wave {run?.current.wave}) จะจบ{run?.held.length ? ` บัฟ ${run.held.length} ตัวจะหาย` : ''}</p>
        <p>ทีมจะไปเริ่มที่ Wave {startWave} ด้วย HP เต็ม · ไม่ได้บัฟย้อนหลังของ Wave ที่ข้ามไป</p>
      </Confirm>
    </div>
  );
}
