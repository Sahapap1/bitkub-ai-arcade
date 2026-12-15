import { useState } from 'react';
import { RARITY_COLOR } from '@pwd/shared/constants';
import { MAPS } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PixelIcon } from '../../components/ui.jsx';
import { monsterImage } from '../../game/sprites/pixelArt.js';

const hex = (c, a = '') => `#${c.toString(16).padStart(6, '0')}${a}`;

/**
 * Dungeon (UI v5.0 6): 5 maps, all open. A Normal / 💀 Nightmare switch on top; each map farms something
 * different. [▶ Farm Here] switches at once (no confirm, no cost) and always starts Stage 1.
 * Nightmare of a map opens after its Normal Stage 10 is cleared.
 */
export default function DungeonWindow({ close }) {
  const { player, act } = usePlayer();
  const [nightmare, setNightmare] = useState(player.map.nightmare);
  const [busy, setBusy] = useState(false);
  const here = player.map;

  const enter = async (mapIndex) => {
    setBusy(true);
    const ok = await act(() => api.startRun(mapIndex, nightmare));
    setBusy(false);
    if (ok) close();
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-3 pt-3">
        <Button size="sm" color={nightmare ? 'dark' : 'green'} onClick={() => setNightmare(false)}>Normal</Button>
        <Button size="sm" color={nightmare ? 'red' : 'dark'} onClick={() => setNightmare(true)}>💀 Nightmare</Button>
        <span className={`ml-3 text-xs ${nightmare ? 'text-rose-300' : 'text-slate-300'}`}>
          {nightmare
            ? '⚠ Extreme difficulty — High-end Epic + Legendary/Mythic squad recommended · Drops Epic–Mythic'
            : 'Normal: Equal difficulty across all 5 maps · Drops max Rare · Stage 8 Mini-Boss / Stage 10 Boss'}
        </span>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-5 gap-3 p-3 overflow-y-auto scroll-thin">
        {MAPS.map((m, i) => {
          const open = !nightmare || player.nightmareOpen[i];
          const farming = here.index === i && here.nightmare === nightmare;
          const monsters = [...m.monsters.map((d) => ({ ...d, kind: 'normal', nightmare })), { ...m.miniBoss, kind: 'mini', nightmare }, { ...m.boss, kind: 'boss', nightmare }];
          return (
            <div key={m.id}
              className={`px-panel p-2.5 flex flex-col gap-2 ${farming ? 'border-amber-300!' : ''} ${open ? '' : 'brightness-75'}`}
              style={{ backgroundColor: '#17142a', backgroundImage: `linear-gradient(180deg, ${hex(m.sky[0], nightmare ? '55' : 'aa')}, #17142a 70%)` }}>
              <div className="flex items-center gap-2">
                <span className="text-3xl">{m.icon}</span>
                <div className="min-w-0">
                  <div className="font-pixel text-[10px] text-slate-300">MAP {i + 1}</div>
                  <div className="text-sm font-bold text-white drop-shadow-[1px_1px_0_#000] truncate">{m.name}</div>
                </div>
              </div>
              <div className="text-xs text-amber-200 bg-black/40 px-2 py-1">{m.farmIcon} {m.farmText}</div>
              <div className="flex items-end gap-1 justify-center flex-wrap min-h-[52px]">
                {monsters.map((d) => (
                  <img key={d.id + d.kind} src={monsterImage(d)} alt={d.name} title={`${d.name}${d.kind === 'boss' ? ' (Stage 10 Boss)' : d.kind === 'mini' ? ' (Stage 8 Mini-Boss)' : ''}`} className="pixelated"
                    style={{ width: d.kind === 'boss' ? 44 : d.kind === 'mini' ? 36 : 26 }} />
                ))}
              </div>
              <div className="text-[10px] font-pixel" style={{ color: RARITY_COLOR[nightmare ? 'epic' : 'rare'] }}>
                Drops: {nightmare ? 'Rare – Mythic' : 'Common – Rare'}
              </div>
              {nightmare && (
                <div className={`text-[11px] flex items-center gap-1 ${open ? 'text-emerald-300' : 'text-slate-400'}`}>
                  {open ? '✅ Nightmare unlocked' : <><PixelIcon name="lock" size={10} />Clear Normal Stage 10 first</>}
                </div>
              )}
              <div className="flex-1" />
              {farming && <div className="text-center font-pixel text-[11px] text-amber-300 animate-pulse">🚶 Farming Here</div>}
              <Button color={nightmare ? 'red' : 'orange'} disabled={!open || busy || !player.team.length || farming} onClick={() => enter(i)}>
                ▶ Farm Here
              </Button>
            </div>
          );
        })}
      </div>

      <Panel className="m-3 mt-0 px-4 py-2 text-xs text-slate-300">
        Switch maps instantly, free · Always starts at Stage 1 with full HP · Stage 10 clear or team wipe → Farm Summary, then Stage 1 again on the same map
      </Panel>
    </div>
  );
}
