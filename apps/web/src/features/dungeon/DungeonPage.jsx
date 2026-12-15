import { useState } from 'react';
import { RARITY_COLOR, NIGHTMARE_ENABLED } from '@pwd/shared/constants';
import { MAPS } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PixelIcon, UiIcon } from '../../components/ui.jsx';
import { monsterImage } from '../../game/sprites/pixelArt.js';

const hex = (c, a = '') => `#${c.toString(16).padStart(6, '0')}${a}`;

/**
 * Dungeon (UI v5.3 6): 5 maps, all open, as 3 + 2 large cards. A Normal / 💀 Nightmare switch on top; each map farms something
 * different. [▶ Farm Here] switches at once (no confirm, no cost) and always starts Stage 1.
 * Nightmare of a map opens after its Normal Stage 10 is cleared.
 */
export default function DungeonWindow({ close }) {
  const { player, act } = usePlayer();
  // Nightmare mode is hidden until its assets exist (NIGHTMARE_ENABLED).
  const [nightmare, setNightmare] = useState(NIGHTMARE_ENABLED && player.map.nightmare);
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
      <div className="flex items-center gap-4 px-6 pt-5">
        {NIGHTMARE_ENABLED && <Button color={nightmare ? 'dark' : 'green'} onClick={() => setNightmare(false)}>Normal</Button>}
        {NIGHTMARE_ENABLED && <Button color={nightmare ? 'red' : 'dark'} onClick={() => setNightmare(true)}>💀 Nightmare</Button>}
        <span className={`ml-3 text-sm ${nightmare ? 'text-rose-300' : 'text-slate-300'}`}>
          {nightmare
            ? '⚠ Extreme difficulty — High-end Epic + Legendary/Mythic squad recommended · Drops Epic–Mythic'
            : 'Normal: Equal difficulty across all 5 maps · Drops max Rare · Stage 8 Mini-Boss / Stage 10 Boss'}
        </span>
      </div>

      {/* 3 + 2 centred cards, 360×300 with 24 px gaps on 1920×1080 (UI v5.3 6). */}
      <div className="flex-1 min-h-0 flex flex-wrap justify-center gap-[clamp(14px,1.25vw,24px)] p-5 overflow-y-auto scroll-thin" style={{ alignContent: 'safe center' }}>
        {MAPS.map((m, i) => {
          const open = !nightmare || player.nightmareOpen[i];
          const farming = here.index === i && here.nightmare === nightmare;
          const monsters = [...m.monsters.map((d) => ({ ...d, kind: 'normal', nightmare })), { ...m.miniBoss, kind: 'mini', nightmare }, { ...m.boss, kind: 'boss', nightmare }];
          return (
            <div key={m.id}
              className={`px-panel p-[clamp(12px,1vw,20px)] flex flex-col gap-2 w-[clamp(250px,18.75vw,360px)] basis-[calc((100%-2*clamp(14px,1.25vw,24px))/3.05)] max-w-[360px] min-h-[clamp(200px,22vh,300px)] ${farming ? 'border-amber-300!' : ''} ${open ? '' : 'brightness-75'}`}
              style={{ backgroundColor: '#17142a', backgroundImage: `linear-gradient(180deg, ${hex(m.sky[0], nightmare ? '55' : 'aa')}, #17142a 70%)` }}>
              <div className="flex items-center gap-2">
                <UiIcon name={`map_${m.id}`} size="clamp(40px,3.3vw,64px)" />
                <div className="min-w-0">
                  <div className="font-pixel text-[10px] text-slate-300">MAP {i + 1}</div>
                  <div className="font-pixel text-[clamp(16px,1.25vw,24px)] text-white truncate">{m.name}</div>
                </div>
              </div>
              <div className="text-sm text-amber-200 bg-black/40 px-2 py-1.5 flex items-center gap-2"><UiIcon name={`farm_${m.farm}`} size="clamp(32px,2.5vw,48px)" />{m.farmText}</div>
              <div className="flex items-end gap-1 justify-center flex-wrap min-h-[44px]">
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
              <Button color={nightmare ? 'red' : 'orange'} className="h-[clamp(40px,4.8vh,52px)]" disabled={!open || busy || !player.team.length || farming} onClick={() => enter(i)}>
                ▶ Farm Here
              </Button>
            </div>
          );
        })}
      </div>

      <Panel className="mx-5 mb-4 px-4 py-2 text-sm text-slate-300 shrink-0">
        Switch maps instantly, free · Always starts at Stage 1 with full HP · Stage 10 clear or team wipe → Farm Summary, then Stage 1 again on the same map
      </Panel>
    </div>
  );
}
