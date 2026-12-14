import { useState } from 'react';
import { WAVES_PER_MAP, WAVES_PER_CYCLE, RARITY_COLOR } from '@pwd/shared/constants';
import { MAPS, cycleName, rewardMultiplier, buildWave } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, HeroPortrait, PixelIcon, Countdown } from '../../components/ui.jsx';
import { monsterImage } from '../../game/sprites/pixelArt.js';

export default function DungeonPage({ go }) {
  const { player, act } = usePlayer();
  const latest = player.latestCheckpoint;
  const [cycle, setCycle] = useState(Math.floor((latest - 1) / WAVES_PER_CYCLE));
  const [startWave, setStartWave] = useState(latest);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    const ok = await act(() => api.startRun(startWave));
    setBusy(false);
    if (ok) go('run');
  };

  const sel = (startWave - 1) % WAVES_PER_CYCLE;
  const selMap = MAPS[Math.floor(sel / WAVES_PER_MAP)];
  const preview = [...new Map([...buildWave(startWave, 1), ...buildWave(startWave + 9, 1), ...buildWave(startWave + 49, 1)].map((m) => [m.id + m.kind, m])).values()].slice(0, 7);
  const team = player.team.map((uid) => player.heroes.find((h) => h.uid === uid)).filter(Boolean);

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="DUNGEON" color="#fb923c" onBack={() => go('lobby')} player={player}>
        {/* Normal / Nightmare toggle (UI doc 4.3) */}
        <div className="flex gap-1">
          {Array.from({ length: Math.max(2, player.cycles) }, (_, c) => (
            <Button key={c} size="sm" color={cycle === c ? (c ? 'red' : 'orange') : 'dark'} disabled={c >= player.cycles} onClick={() => setCycle(c)} title={c >= player.cycles ? 'ปลดล็อกเมื่อผ่าน Wave 250' : ''}>
              {c >= player.cycles && <PixelIcon name="lock" size={10} className="mr-1" />}{cycleName(c)}
            </Button>
          ))}
        </div>
      </PageHeader>

      {player.run && (
        <div className="mx-4 mt-3 px-panel p-2 flex items-center gap-3 border-orange-400">
          <span className="font-pixel text-orange-300 animate-pulse">● RUN กำลังวิ่ง</span>
          <span className="text-sm">Wave {player.run.currentWave} · เคลียร์แล้ว {player.run.wavesCleared} Wave</span>
          <div className="flex-1" />
          <Button color="orange" size="sm" onClick={() => go('run')}>ดู Run ▶</Button>
        </div>
      )}

      {/* World map (UI doc 4.2) */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-6">
        <div className="relative w-full max-w-5xl">
          <div className="absolute left-8 right-8 top-1/2 h-1.5 bg-[repeating-linear-gradient(90deg,#fde68a_0_10px,transparent_10px_18px)] opacity-50" />
          <div className="relative grid grid-cols-5 gap-4">
            {MAPS.map((m, i) => {
              const first = cycle * WAVES_PER_CYCLE + i * WAVES_PER_MAP + 1;
              const cleared = player.bestWave >= first + WAVES_PER_MAP - 1;
              const unlocked = player.checkpoints.includes(first);
              const current = first === latest;
              const chosen = first === startWave;
              const status = cleared ? '✅' : current ? '📍' : unlocked ? '🚩' : '🔒';
              return (
                <button
                  key={m.id} type="button" disabled={!unlocked || Boolean(player.run)} onClick={() => setStartWave(first)}
                  className={`px-panel p-2 flex flex-col items-center gap-1 transition-transform ${chosen ? '-translate-y-2 border-amber-300' : ''} ${unlocked ? 'hover:-translate-y-1' : 'brightness-50 grayscale'}`}
                  style={{ backgroundColor: '#17142a', backgroundImage: `linear-gradient(180deg, #${m.sky[0].toString(16).padStart(6, '0')}${cycle ? '55' : 'aa'}, #${m.ground.toString(16).padStart(6, '0')}${cycle ? '66' : 'cc'})` }}
                >
                  <span className="text-3xl">{m.icon}</span>
                  <span className="font-pixel text-[10px] text-white drop-shadow-[1px_1px_0_#000]">MAP {i + 1}</span>
                  <span className="text-sm font-bold text-white drop-shadow-[1px_1px_0_#000]">{m.name}</span>
                  <span className="text-[11px] text-white/90 drop-shadow-[1px_1px_0_#000]">Wave {first}–{first + WAVES_PER_MAP - 1}</span>
                  <span className="text-lg">{status}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-4 flex items-end gap-2 justify-center pb-1">
        <span className="text-xs text-slate-400 mr-2 self-center">ศัตรูใน {selMap.name}:</span>
        {preview.map((m) => (
          <div key={m.id + m.kind} className="flex flex-col items-center" title={m.name}>
            <img src={monsterImage(m)} alt={m.name} className="pixelated" style={{ width: m.kind === 'boss' ? 56 : m.kind === 'mini' ? 46 : 36 }} />
            <span className="text-[9px] font-pixel" style={{ color: m.kind === 'boss' ? RARITY_COLOR.mythic : m.kind === 'mini' ? RARITY_COLOR.legendary : '#cbd5e1' }}>{m.kind === 'normal' ? '' : m.kind === 'boss' ? 'BOSS' : 'MINI'}</span>
          </div>
        ))}
      </div>

      {/* START RUN bar (UI doc 4.4) */}
      <div className="bg-black/70 border-t-3 border-line px-4 py-3 flex items-center gap-4">
        <div className="flex gap-1">
          {team.map((h) => <HeroPortrait key={h.uid} heroId={h.heroId} size={40} plus={h.plus} />)}
          <Button size="sm" color="dark" onClick={() => go('heroes')} className="ml-1">จัดทีม</Button>
        </div>
        <div className="text-sm">
          <div>เริ่มที่ <span className="font-pixel text-amber-300">Wave {startWave}</span> <span className="text-slate-400">({cycleName(cycle)})</span></div>
          <div className="text-slate-300 text-xs">รางวัล x{rewardMultiplier(startWave).toFixed(1)} · แพ้ = จบ Run แต่ได้รางวัลที่เก็บมาครบ 100%</div>
        </div>
        <div className="flex-1" />
        <div className="font-pixel text-sm text-yellow-200 flex items-center gap-1">
          <PixelIcon name="stamina" size={18} />{player.stamina.value}/{player.stamina.max}
          {player.stamina.nextAt && <span className="text-[10px] text-slate-400 ml-1"><Countdown to={player.stamina.nextAt} prefix="+1 in " /></span>}
        </div>
        <Button color="orange" size="lg" disabled={busy || Boolean(player.run) || player.stamina.value < 1 || !team.length} onClick={start}>
          ▶ START RUN <span className="text-xs opacity-80">(-1 ⚡)</span>
        </Button>
      </div>
    </div>
  );
}
