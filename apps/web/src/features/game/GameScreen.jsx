import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFEAT_SCREEN_MS } from '@pwd/shared/constants';
import { formatNumber } from '@pwd/shared/utils';
import { HERO_CATALOG } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import PhaserView from '../../game/PhaserView.jsx';
import WaveRunScene from '../../game/scenes/WaveRunScene.js';
import { Button, Modal, Window, MENUS } from '../../components/ui.jsx';
import {
  TopBar, WaveFrame, LeftMenu, BuffBar, HeroCards, LootToasts, DefeatOverlay, PlayOverlay, BuffBell, useToasts, itemToast,
} from './Hud.jsx';
import BuffPicker from './BuffPicker.jsx';
import SettingsModal from '../lobby/SettingsModal.jsx';
import HeroesWindow from '../heroes/HeroesPage.jsx';
import BagWindow from '../bag/BagWindow.jsx';
import DungeonWindow from '../dungeon/DungeonPage.jsx';
import BlacksmithWindow from '../blacksmith/BlacksmithPage.jsx';
import ShopWindow from '../shop/ShopPage.jsx';
import MarketWindow from '../market/MarketPage.jsx';

const WINDOWS = { heroes: HeroesWindow, bag: BagWindow, dungeon: DungeonWindow, blacksmith: BlacksmithWindow, shop: ShopWindow, market: MarketWindow };
const SEEN_CP = 'pwd.seenCheckpoint';

/**
 * The battle is the home screen (UI 2): it never stops. Menus open as windows over it (UI 4),
 * the buff choice pops up every 12 waves (UI 3) and a wipe shows "ทีมพ่ายแพ้" for 1 s (UI 2.10).
 */
export default function GameScreen() {
  const { player, act, refresh, serverNow } = usePlayer();
  const [win, setWin] = useState(null); // { id, arg }
  const [hud, setHud] = useState(null);
  const [defeat, setDefeat] = useState(null);
  const [defeatAlert, setDefeatAlert] = useState(false);
  const [buffShown, setBuffShown] = useState(true);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toasts, pushToasts] = useToasts();
  const winRef = useRef(win);
  winRef.current = win;
  const playerRef = useRef(player);
  playerRef.current = player;
  const hudRef = useRef(hud);
  hudRef.current = hud;

  // Stay in sync with the server (also keeps the player "online" for AUTO, GDD 5.3).
  useEffect(() => {
    const id = setInterval(refresh, 10_000);
    return () => clearInterval(id);
  }, [refresh]);

  const onReady = useCallback((game) => {
    game.events.on('hud', (h) => queueMicrotask(() => setHud(h)));
    game.events.on('loot', ({ loot }) => queueMicrotask(() => pushToasts([
      ...(loot.gold ? [{ text: `+🪙 ${formatNumber(loot.gold)}`, color: '#fbbf24' }] : []),
      ...loot.items.map(itemToast),
    ])));
    game.events.on('buffWave', () => setTimeout(refresh, 400));
    game.events.on('defeat', ({ wave }) => {
      const p = playerRef.current;
      const t = p.run?.totals ?? { gold: 0, weapons: 0, armors: 0 };
      queueMicrotask(() => {
        if (winRef.current) {
          setDefeatAlert(true);
          setTimeout(() => setDefeatAlert(false), 3000);
        } else {
          setDefeat({ wave, gold: t.gold + (hudRef.current?.unsyncedGold ?? 0), weapons: t.weapons, armors: t.armors });
        }
      });
      // The server ends the Run 1 s after the wipe; AUTO then starts Wave 1 (GDD 4.3).
      setTimeout(async () => { await refresh(); setDefeat(null); }, DEFEAT_SCREEN_MS + 200);
    });
  }, [refresh, pushToasts]);

  const idleTeam = useMemo(() => player.team.map((uid) => player.heroes.find((h) => h.uid === uid)?.heroId).filter(Boolean), [player.team, player.heroes]);
  const registry = useMemo(() => ({ run: player.run, idleTeam, serverNow, quality: player.settings.graphics }), [player.run, idleTeam, serverNow, player.settings.graphics]);

  // A new buff choice pops up again even if the previous one was minimized.
  const offer = player.run?.offer ?? null;
  useEffect(() => { if (offer) setBuffShown(true); }, [offer?.wave]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = useCallback((id, arg = null) => {
    setWin((w) => (w?.id === id && !arg ? null : { id, arg }));
    if (id === 'dungeon') localStorage.setItem(SEEN_CP, String(playerRef.current.latestCheckpoint));
  }, []);
  const close = useCallback(() => setWin(null), []);

  const badges = {
    heroes: player.heroes.some((h) => h.isNew),
    bag: player.items.some((i) => i.isNew),
    dungeon: player.latestCheckpoint > Number(localStorage.getItem(SEEN_CP) ?? 1),
    blacksmith: player.heroes.some((h) => h.duplicates > 0 && h.plus < 10),
    shop: false,
    market: false,
  };

  const sameRun = hud && !hud.idle && hud.runId === player.run?.id;
  const gold = player.gold + (sameRun ? hud.unsyncedGold : 0);
  const waveTag = `W${sameRun ? hud.wave : 1} ▶ ${sameRun ? hud.mapName : 'ป่าแห่งเงา'}`;

  const pick = (buffId, replace) => act(() => api.pickBuff(buffId, replace));
  const play = async (startWave = 1) => {
    setBusy(true);
    await act(() => api.startRun(startWave));
    setBusy(false);
  };

  const menu = win && MENUS.find((m) => m.id === win.id);
  const Content = win && WINDOWS[win.id];

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink">
      <PhaserView scene={WaveRunScene} registry={registry} onReady={onReady} className="absolute inset-0" />

      <TopBar player={player} gold={gold} onProfile={() => setModal('profile')} onGold={() => open('market', { tab: 'topup' })} onSettings={() => setModal('settings')} />
      <WaveFrame hud={sameRun ? hud : null} player={player} onSpeed={(s) => act(() => api.runSpeed(s))} onAuto={(a) => act(() => api.setAuto(a))} />
      <LeftMenu open={win?.id} badges={badges} onOpen={open} />

      <div className="absolute bottom-2 left-[124px] right-2 z-10 flex flex-col gap-1.5">
        <BuffBar held={player.run?.held ?? []} shattering={Boolean(defeat)} />
        <HeroCards hud={sameRun ? hud : null} player={player} onCard={(uid) => open('heroes', { uid })} />
      </div>
      <LootToasts toasts={toasts} />

      {!player.run && !defeat && <PlayOverlay busy={busy} onPlay={() => play(1)} onCheckpoint={() => open('dungeon')} />}
      <DefeatOverlay defeat={defeat} />

      {menu && (
        <Window menu={menu} onClose={close} waveTag={waveTag} alert={defeatAlert ? 'พ่ายแพ้ → Wave 1' : null}>
          <Content key={JSON.stringify(win.arg)} arg={win.arg} open={open} close={close} />
        </Window>
      )}

      {offer && (buffShown && !win
        ? <BuffPicker offer={offer} held={player.run.held} onPick={pick} onSkip={() => pick(null)} onClose={() => setBuffShown(false)} />
        : <BuffBell onClick={() => { setWin(null); setBuffShown(true); }} />)}

      <SettingsModal open={modal === 'settings'} onClose={() => setModal(null)} />
      <ProfileModal open={modal === 'profile'} onClose={() => setModal(null)} player={player} />
      <AwayModal away={player.lastAway} onClose={() => act(() => api.awaySeen())} />
    </div>
  );
}

/** Profile (UI 2.2): Best Wave, Collection, Wallet. */
function ProfileModal({ open, onClose, player }) {
  const owned = new Set(player.heroes.map((h) => h.heroId)).size;
  return (
    <Modal open={open} onClose={onClose} title={player.name} className="w-full max-w-sm">
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between"><span className="text-slate-400">Best Wave</span><span className="font-pixel text-amber-300">{player.bestWave}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Collection</span><span className="font-pixel">{owned} / {HERO_CATALOG.length}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">ฮีโร่ทั้งหมด</span><span className="font-pixel">{player.heroes.length}</span></div>
        <Button color="gold" disabled title="Phase 3">เชื่อม Wallet (Phase 3)</Button>
        <Button color="dark" onClick={onClose}>ปิด</Button>
      </div>
    </Modal>
  );
}

/** Back after being away: Best Wave, defeats, Gold and items (GDD 5.3). */
function AwayModal({ away, onClose }) {
  if (!away) return null;
  const hours = Math.max(0, (away.at - away.since) / 3_600_000);
  return (
    <Modal open onClose={onClose} title="ระหว่างที่คุณไม่อยู่" className="w-full max-w-sm">
      <div className="flex flex-col gap-2 text-sm">
        <div className="text-slate-400">ห่างไป {hours >= 1 ? `${hours.toFixed(1)} ชั่วโมง` : `${Math.round(hours * 60)} นาที`}</div>
        <div className="flex justify-between"><span>Best Wave</span><span className="font-pixel text-amber-300">{away.bestWave}{away.newBest && ' ★ NEW'}</span></div>
        <div className="flex justify-between"><span>ทีมพ่ายแพ้</span><span className="font-pixel">{away.defeats} ครั้ง</span></div>
        <div className="flex justify-between"><span>Gold</span><span className="font-pixel text-amber-300">+{formatNumber(away.gold)}</span></div>
        <div className="flex justify-between"><span>ไอเทม</span><span className="font-pixel">+{away.items}</span></div>
        <Button color="orange" onClick={onClose}>ตกลง</Button>
      </div>
    </Modal>
  );
}
