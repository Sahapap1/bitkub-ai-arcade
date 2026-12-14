import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFEAT_SCREEN_MS, AUTO_RESTART_MS, HEARTBEAT_EVERY_MS } from '@pwd/shared/constants';
import { HERO_CATALOG, canUseWeapon, getHeroDef, itemStats } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import PhaserView from '../../game/PhaserView.jsx';
import WaveRunScene from '../../game/scenes/WaveRunScene.js';
import { Button, Modal, Window, MENUS } from '../../components/ui.jsx';
import {
  TopBar, StatusRow, WavePanel, ShopButton, LeftPanel, HeroCards, EpicToast, DefeatOverlay, PlayOverlay, PausedModal,
  useToasts, itemToast, isEpicPlus,
} from './Hud.jsx';
import BuffPicker from './BuffPicker.jsx';
import SettingsModal from '../lobby/SettingsModal.jsx';
import HeroesWindow from '../heroes/HeroesPage.jsx';
import BagWindow from '../bag/BagWindow.jsx';
import DungeonWindow from '../dungeon/DungeonPage.jsx';
import CheckpointPicker from '../dungeon/CheckpointPicker.jsx';
import BlacksmithWindow from '../blacksmith/BlacksmithPage.jsx';
import ShopWindow from '../shop/ShopPage.jsx';
import MarketWindow from '../market/MarketPage.jsx';

const WINDOWS = { heroes: HeroesWindow, bag: BagWindow, dungeon: DungeonWindow, blacksmith: BlacksmithWindow, shop: ShopWindow, market: MarketWindow };
const SEEN_CP = 'pwd.seenCheckpoint';
const itemScore = (it) => Object.entries(itemStats(it)).reduce((s, [k, v]) => s + v * ({ hp: 0.1, crit: 2 }[k] ?? 1), 0);

/** Heroes badge: a new hero, or a new item better than what a team hero wears (UI 2.7). */
function betterNewItem(player) {
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const fresh = player.items.filter((i) => i.isNew);
  if (!fresh.length) return false;
  return player.team.some((uid) => {
    const h = player.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    const cls = getHeroDef(h.heroId).class;
    return fresh.some((it) => {
      if (it.slot === 'weapon' && !canUseWeapon(cls, it.kind)) return false;
      const cur = items.get(h.equip[it.slot]);
      return !cur || itemScore(it) > itemScore(cur);
    });
  });
}

/**
 * The battle is the home screen (UI v4.1 2.1): Top Bar; left column = 5 menu buttons + buff panel;
 * centre = status boxes, the 8:3 battle (640×240 ×2) and the hero cards; right column = WAVE box,
 * speed / AUTO and the big SHOP button. Menus open as windows over the centre column (UI 4).
 * The Run only plays while the tab is visible (GDD v4.1 9): a heartbeat every 2 s, pause when hidden.
 */
export default function GameScreen() {
  const { player, act, refresh, serverNow, notify } = usePlayer();
  const [win, setWin] = useState(null); // { id, arg }
  const [hud, setHud] = useState(null);
  const [defeat, setDefeat] = useState(null);
  const [defeatAlert, setDefeatAlert] = useState(false);
  const [buffShown, setBuffShown] = useState(true);
  const [checkpoint, setCheckpoint] = useState(null); // { wave } when the picker is open
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toasts, pushToasts] = useToasts(3000);
  const winRef = useRef(win);
  winRef.current = win;
  const playerRef = useRef(player);
  playerRef.current = player;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const bagWarned = useRef(0);
  const seenAutoPick = useRef(null);

  // Heartbeat: every request tells the server the tab is open; a hidden tab pauses the Run at once.
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, HEARTBEAT_EVERY_MS);
    const onVis = () => {
      if (document.visibilityState === 'hidden') api.pauseRun({ keepalive: true }).catch(() => {});
      else refresh();
    };
    const onHide = () => api.pauseRun({ keepalive: true }).catch(() => {});
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onHide); };
  }, [refresh]);

  // AUTO picked a buff (GDD v4.0 4.5): a small toast "AUTO เลือก: …" (UI 3).
  const autoPicks = player.run?.autoPicks ?? [];
  const lastPick = autoPicks.at(-1);
  useEffect(() => {
    if (!lastPick) return;
    const key = `${player.run.id}:${lastPick.wave}`;
    if (seenAutoPick.current === null) { seenAutoPick.current = key; return; }
    if (seenAutoPick.current === key) return;
    seenAutoPick.current = key;
    pushToasts([{ text: `AUTO เลือก: ${lastPick.buff.icon} ${lastPick.buff.name}`, color: '#4ade80' }]);
  }, [lastPick, player.run?.id, pushToasts]);

  const onReady = useCallback((game) => {
    game.events.on('hud', (h) => queueMicrotask(() => setHud(h)));
    game.events.on('loot', ({ loot, quiet }) => queueMicrotask(() => {
      if (quiet) return;
      pushToasts(loot.items.filter(isEpicPlus).map(itemToast));
      const bag = playerRef.current.bag;
      if (loot.items.length && bag.used >= bag.max && Date.now() - (bagWarned.current ?? 0) > 30_000) {
        bagWarned.current = Date.now();
        notify('Bag เต็ม — ไอเทมใหม่ถูกแปลงเป็น Gold', 'info');
      }
    }));
    game.events.on('buffWave', () => setTimeout(refresh, 400));
    game.events.on('defeat', ({ wave }) => {
      const p = playerRef.current;
      const t = p.run?.totals ?? { gold: 0, weapons: 0, armors: 0 };
      const h = hudRef.current;
      const wait = p.auto ? AUTO_RESTART_MS : DEFEAT_SCREEN_MS;
      queueMicrotask(() => {
        if (winRef.current) {
          setDefeatAlert(true);
          setTimeout(() => setDefeatAlert(false), 3000);
        }
        setDefeat({
          wave,
          gold: t.gold + (h?.unsyncedGold ?? 0),
          weapons: t.weapons + (h?.unsyncedWeapons ?? 0),
          armors: t.armors + (h?.unsyncedArmors ?? 0),
          restartAt: p.auto ? Date.now() + wait : null,
        });
      });
      // The server ends the Run after the defeat screen; AUTO starts Wave 1 two seconds after the wipe (GDD v4.0 4.1).
      setTimeout(async () => { await refresh(); setDefeat(null); }, wait + 200);
    });
  }, [refresh, pushToasts, notify]);

  const idleTeam = useMemo(() => player.team.map((uid) => player.heroes.find((h) => h.uid === uid)?.heroId).filter(Boolean), [player.team, player.heroes]);
  const registry = useMemo(() => ({ run: player.run, idleTeam, serverNow, quality: player.settings.graphics }), [player.run, idleTeam, serverNow, player.settings.graphics]);

  // A new buff choice (AUTO off) pops up again even if the previous one was minimized.
  const offer = player.run?.offer ?? null;
  useEffect(() => { if (offer) setBuffShown(true); }, [offer?.wave]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = useCallback((id, arg = null) => {
    if (id === 'checkpoint') { setWin(null); setCheckpoint({ wave: arg?.wave }); return; }
    setWin((w) => (w?.id === id && !arg ? null : { id, arg }));
    if (id === 'dungeon') localStorage.setItem(SEEN_CP, String(playerRef.current.latestCheckpoint));
  }, []);
  const close = useCallback(() => setWin(null), []);

  const next = player.nextSlot;
  const badges = {
    heroes: player.heroes.some((h) => h.isNew) || betterNewItem(player),
    bag: player.items.some((i) => i.isNew),
    dungeon: player.latestCheckpoint > Number(localStorage.getItem(SEEN_CP) ?? 1),
    blacksmith: player.heroes.some((h) => h.duplicates > 0 && h.plus < 10) || Boolean(next && player.bestWave >= next.wave && player.gold >= next.cost),
    market: false,
  };

  const sameRun = hud && !hud.idle && hud.runId === player.run?.id;
  const liveHud = sameRun ? hud : null;
  const gold = player.gold + (liveHud?.unsyncedGold ?? 0);
  const alive = liveHud ? `${liveHud.heroes.filter((h) => h.hp > 0).length}/${liveHud.heroes.length}` : `${player.team.length}/${player.team.length}`;
  const waveTag = `W${liveHud?.wave ?? 1} ▶ ${liveHud?.mapName ?? 'ป่าแห่งเงา'}`;

  const pick = (buffId, replace) => act(() => api.pickBuff(buffId, replace));
  const play = async () => {
    setBusy(true);
    await act(() => api.startRun(1));
    setBusy(false);
  };
  const resume = async () => {
    setBusy(true);
    await act(() => api.resumeRun());
    setBusy(false);
  };

  const menu = win && MENUS.find((m) => m.id === win.id);
  const Content = win && WINDOWS[win.id];
  const showPicker = offer && buffShown && !win;

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink flex flex-col">
      <TopBar player={player} gold={gold} onProfile={() => setModal('profile')} onGold={() => open('market', { tab: 'topup' })} onSettings={() => setModal('settings')} />
      <div className="flex-1 min-h-0 flex">
        <LeftPanel open={win?.id} badges={badges} onOpen={open} held={player.run?.held ?? []} shattering={Boolean(defeat)}
          bell={Boolean(offer) && !showPicker} onBell={() => { setWin(null); setBuffShown(true); }} />

        <div className="relative flex-1 min-w-0 flex flex-col gap-2 p-2">
          <StatusRow player={player} hud={liveHud} />
          <div className="relative w-full battle-box bg-black" style={{ aspectRatio: '8 / 3', maxHeight: 'calc(100% - clamp(52px,7.4vh,80px) - clamp(130px,18.5vh,200px) - 16px)' }}>
            <PhaserView scene={WaveRunScene} mode="fit" registry={registry} onReady={onReady} className="absolute inset-0" />
            <EpicToast toasts={toasts} />
            {!player.run && !defeat && <PlayOverlay busy={busy} onPlay={play} onCheckpoint={() => open('checkpoint')} />}
            {!win && <DefeatOverlay defeat={defeat} />}
          </div>
          <HeroCards hud={liveHud} player={player} onCard={(uid) => open('heroes', { uid })} onLocked={() => open('blacksmith', { tab: 'slots' })} />

          {menu && (
            <div className="absolute z-30 inset-0">
              <Window menu={menu} onClose={close} waveTag={waveTag} alive={alive} alert={defeatAlert ? 'พ่ายแพ้ → Wave 1' : null}>
                <Content key={JSON.stringify(win.arg)} arg={win.arg} open={open} close={close} />
              </Window>
            </div>
          )}
          {showPicker && <BuffPicker offer={offer} held={player.run.held} onPick={pick} onSkip={() => pick(null)} onClose={() => setBuffShown(false)} />}
        </div>

        <div className="w-[clamp(170px,15.6vw,300px)] shrink-0 flex flex-col gap-2 p-2 bg-[#120f22] border-l-2 border-black">
          <WavePanel hud={liveHud} player={player} onSpeed={(s) => act(() => api.runSpeed(s))} onAuto={(a) => act(() => api.setAuto(a))} />
          <div className="flex-1" />
          <ShopButton active={win?.id === 'shop'} onClick={() => open('shop')} />
        </div>
      </div>

      {checkpoint && <CheckpointPicker initialWave={checkpoint.wave} onClose={() => setCheckpoint(null)} />}
      <SettingsModal open={modal === 'settings'} onClose={() => setModal(null)} />
      <ProfileModal open={modal === 'profile'} onClose={() => setModal(null)} player={player} />
      <PausedModal run={player.run} busy={busy} onResume={resume} />
    </div>
  );
}

/** Profile (UI 2.3): Best Wave, Collection, Wallet. */
function ProfileModal({ open, onClose, player }) {
  const owned = new Set(player.heroes.map((h) => h.heroId)).size;
  return (
    <Modal open={open} onClose={onClose} title={player.name} className="w-full max-w-sm">
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between"><span className="text-slate-400">Best Wave</span><span className="font-pixel text-amber-300">{player.bestWave}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Collection</span><span className="font-pixel">{owned} / {HERO_CATALOG.length}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">ฮีโร่ทั้งหมด</span><span className="font-pixel">{player.heroes.length}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">ช่องทีม</span><span className="font-pixel">{player.teamSlots} / 8</span></div>
        <Button color="gold" disabled title="Phase 3">เชื่อม Wallet (Phase 3)</Button>
        <Button color="dark" onClick={onClose}>ปิด</Button>
      </div>
    </Modal>
  );
}
