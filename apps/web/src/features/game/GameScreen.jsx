import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HEARTBEAT_EVERY_MS, SUMMARY_SHOW_MS, STAGES_PER_RUN, NIGHTMARE_ENABLED } from '@pwd/shared/constants';
import { HERO_CATALOG, MAPS, canWear, getHeroDef, itemStats } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import PhaserView from '../../game/PhaserView.jsx';
import WaveRunScene from '../../game/scenes/WaveRunScene.js';
import { Button, Modal, Window, MENUS } from '../../components/ui.jsx';
import {
  TopBar, StagePanel, StageTracker, ShopButton, LeftPanel, HeroCards, EpicToast, FarmSummary, useToasts, itemToast, isEpicPlus, summaryText,
} from './Hud.jsx';
import { useWallet, shortAddr } from '../../state/WalletContext.jsx';
import SettingsModal from '../lobby/SettingsModal.jsx';
import HeroesWindow from '../heroes/HeroesPage.jsx';
import BagWindow from '../bag/BagWindow.jsx';
import DungeonWindow from '../dungeon/DungeonPage.jsx';
import BlacksmithWindow from '../blacksmith/BlacksmithPage.jsx';
import ShopWindow from '../shop/ShopPage.jsx';
import MarketWindow from '../market/MarketPage.jsx';

const WINDOWS = { heroes: HeroesWindow, bag: BagWindow, dungeon: DungeonWindow, blacksmith: BlacksmithWindow, shop: ShopWindow, market: MarketWindow };
const SEEN_NM = 'pwd.seenNightmare';
const itemScore = (it) => Object.entries(itemStats(it)).reduce((s, [k, v]) => s + v * ({ hp: 0.1, crit: 2, critRes: 1.5, eva: 4 }[k] ?? 1), 0);

/** Heroes badge: a new hero, or a new item better than what a team hero wears (UI 2.3). */
function betterNewItem(player) {
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const fresh = player.items.filter((i) => i.isNew);
  if (!fresh.length) return false;
  return player.team.some((uid) => {
    const h = player.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    const cls = getHeroDef(h.heroId).class;
    return fresh.some((it) => {
      if (!canWear(cls, it)) return false;
      const cur = items.get(h.equip[it.slot]);
      return !cur || itemScore(it) > itemScore(cur);
    });
  });
}

/** Number of maps whose Nightmare is open (for the Dungeon badge). */
const nightmareCount = (player) => player.nightmareOpen.filter(Boolean).length;

/**
 * The battle is the home screen (UI v5.0 2.1): Top Bar; left = 5 big menu buttons; centre = the 8:3 battle
 * (640×240 ×2) and the hero cards; right = STAGE box and the big SHOP button. Menus open as windows over the
 * centre column. The Run loops Stage 1 → 10 of one map at 1.5x; at the end a farm summary shows for ~4 s.
 * Switching tabs does not pause (GDD v5.0 9); closing the page does (pagehide), and reopening resumes.
 */
export default function GameScreen() {
  const { player, act, refresh, serverNow, notify } = usePlayer();
  const [win, setWin] = useState(null); // { id, arg }
  const [hud, setHud] = useState(null);
  const [summary, setSummary] = useState(null);
  const [modal, setModal] = useState(null);
  const [toasts, pushToasts] = useToasts(3000);
  const [winToast, setWinToast] = useState(null);
  const winRef = useRef(win);
  winRef.current = win;
  const playerRef = useRef(player);
  playerRef.current = player;
  const bagWarned = useRef(0);
  const shownSummary = useRef(player.lastSummary?.runId ?? null);

  // Heartbeat every 2 s (background tabs get throttled, which is fine: the server waits 3 min).
  // Opening the page resumes a Run that was paused when the page was closed.
  useEffect(() => {
    if (playerRef.current.run?.paused) api.resumeRun().then(() => refresh()).catch(() => {});
    const id = setInterval(() => refresh(), HEARTBEAT_EVERY_MS);
    const onHide = () => api.pauseRun({ keepalive: true }).catch(() => {});
    const onShow = (e) => { if (e.persisted) api.resumeRun().then(() => refresh()).catch(() => {}); };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('pageshow', onShow);
    return () => { clearInterval(id); window.removeEventListener('pagehide', onHide); window.removeEventListener('pageshow', onShow); };
  }, [refresh]);

  // Farm summary of a Run that just ended (UI v5.0 2.8): a banner over the battle, or a small toast in the open window.
  // The player object is replaced on every heartbeat, so the hide timers live in their own effects (keyed by Run id).
  const last = player.lastSummary;
  useEffect(() => {
    if (!last || shownSummary.current === last.runId) return;
    shownSummary.current = last.runId;
    if (last.reason === 'switch' && last.gold === 0 && last.items.length === 0) return;
    if (winRef.current) setWinToast({ text: summaryText(last), key: last.runId, color: last.reason === 'cleared' ? '#fbbf24' : last.reason === 'wiped' ? '#f87171' : '#93c5fd' });
    else setSummary({ ...last, key: last.runId });
  }, [last]);
  useEffect(() => {
    if (!summary) return undefined;
    const t = setTimeout(() => setSummary(null), SUMMARY_SHOW_MS);
    return () => clearTimeout(t);
  }, [summary?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!winToast) return undefined;
    const t = setTimeout(() => setWinToast(null), SUMMARY_SHOW_MS);
    return () => clearTimeout(t);
  }, [winToast?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const onReady = useCallback((game) => {
    game.events.on('hud', (h) => queueMicrotask(() => setHud(h)));
    game.events.on('loot', ({ loot, quiet }) => queueMicrotask(() => {
      if (quiet) return;
      pushToasts(loot.items.filter(isEpicPlus).map(itemToast));
      const bag = playerRef.current.bag;
      if (loot.items.length && bag.used >= bag.max && Date.now() - (bagWarned.current ?? 0) > 30_000) {
        bagWarned.current = Date.now();
        notify('Bag full — new items are converted to Gold', 'info');
      }
    }));
    // The server keeps the summary and starts Stage 1 right after (RUN_RESTART_MS): fetch it then.
    game.events.on('runEnd', () => { setTimeout(refresh, 300); setTimeout(refresh, 1800); });
  }, [refresh, pushToasts, notify]);

  const idleTeam = useMemo(() => player.team.map((uid) => player.heroes.find((h) => h.uid === uid)?.heroId).filter(Boolean), [player.team, player.heroes]);
  const registry = useMemo(() => ({ run: player.run, idleTeam, serverNow, quality: player.settings.graphics }), [player.run, idleTeam, serverNow, player.settings.graphics]);

  // Minimum 1 Hero Rule (GDD v5.2 4.4): with 0 heroes in the team, Heroes stays open and every other screen is locked.
  const teamEmpty = player.team.length === 0;
  // New player (no heroes yet): the Shop is open so the first hero can be summoned with the free coupons.
  // It stays open until a team exists, so the summon reveal is not cut off by the empty-team lock.
  const [starting, setStarting] = useState(() => player.heroes.length === 0);
  const startingRef = useRef(starting);
  useEffect(() => { if (player.team.length > 0) setStarting(false); }, [player.team.length]);
  startingRef.current = starting;
  const noHeroes = player.heroes.length === 0;
  const shopOpenWhileEmpty = teamEmpty && starting;
  const open = useCallback((id, arg = null) => {
    if (!playerRef.current.team.length) {
      if (id === 'heroes' || (id === 'shop' && startingRef.current)) setWin({ id, arg });
      else notify(playerRef.current.heroes.length === 0 ? 'Summon your first hero to begin.' : 'Assign at least 1 hero to your team before leaving this screen.');
      return;
    }
    setWin((w) => (w?.id === id && !arg ? null : { id, arg }));
    if (id === 'dungeon') localStorage.setItem(SEEN_NM, String(nightmareCount(playerRef.current)));
  }, [notify]);
  const close = useCallback(() => {
    if (!playerRef.current.team.length) { notify(playerRef.current.heroes.length === 0 ? 'Summon your first hero to begin.' : 'Assign at least 1 hero to your team before leaving this screen.'); return; }
    setWin(null);
  }, [notify]);
  // Reopening the game with an empty team (the tab was closed meanwhile) lands in Heroes.
  // A brand-new player lands in the Shop (free coupons); everyone else with an empty team lands in Heroes.
  useEffect(() => {
    if (!teamEmpty) return;
    if (noHeroes && win?.id !== 'shop') setWin({ id: 'shop', arg: null });
    else if (!noHeroes && win?.id !== 'heroes' && !(starting && win?.id === 'shop')) setWin({ id: 'heroes', arg: null });
  }, [teamEmpty, noHeroes, starting, win?.id]);

  const next = player.nextSlot;
  const badges = {
    heroes: player.heroes.some((h) => h.isNew) || betterNewItem(player),
    bag: player.items.some((i) => i.isNew),
    dungeon: NIGHTMARE_ENABLED && nightmareCount(player) > Number(localStorage.getItem(SEEN_NM) ?? 0),
    blacksmith: player.heroes.some((h) => h.duplicates > 0 && h.plus < 10) || Boolean(next && player.gold >= next.cost),
    market: false,
  };

  const sameRun = hud && !hud.idle && hud.runId === player.run?.id;
  const liveHud = sameRun ? hud : null;
  const gold = player.gold + (liveHud?.unsyncedGold ?? 0);
  const alive = liveHud ? `${liveHud.heroes.filter((h) => h.hp > 0).length}/${liveHud.heroes.length}` : `${player.team.length}/${player.team.length}`;
  const runMap = MAPS[player.run?.mapIndex ?? player.map.index];
  const waveTag = `Stage ${liveHud?.wave ?? 1}/${STAGES_PER_RUN} ▶ ${runMap.name} (${(player.run?.nightmare ?? player.map.nightmare) ? 'Nightmare' : 'Normal'})`;

  const menu = win && MENUS.find((m) => m.id === win.id);
  const Content = win && WINDOWS[win.id];

  // Map-themed outer frame (UI v5.3 1.3): follows the Run on screen; Nightmare has its own crimson frame.
  const frameMap = MAPS[liveHud?.mapIndex ?? player.run?.mapIndex ?? player.map.index];
  const frameNm = liveHud?.nightmare ?? player.run?.nightmare ?? player.map.nightmare;
  const frameTheme = frameNm ? 'nightmare' : frameMap.id;

  return (
    <div className="map-frame relative h-full w-full overflow-hidden bg-ink flex flex-col" data-theme={frameTheme}>
      <div className="map-frame-art" aria-hidden="true" />
      <TopBar player={player} gold={gold} onProfile={() => setModal('profile')} onGold={() => open('market', { tab: 'topup' })} onSettings={() => setModal('settings')} />
      <div className="flex-1 min-h-0 flex">
        <LeftPanel open={win?.id} badges={badges} onOpen={open} locked={teamEmpty} />

        <div className="relative flex-1 min-w-0 flex flex-col justify-center gap-2 p-2">
          <StageTracker hud={liveHud} player={player} />
          <div className="relative w-full battle-box bg-black" style={{ aspectRatio: '8 / 3', maxHeight: 'calc(100% - clamp(130px,18.5vh,200px) - clamp(54px,7vh,76px) - 16px)' }}>
            <PhaserView scene={WaveRunScene} mode="fit" registry={registry} onReady={onReady} className="absolute inset-0" />
            <EpicToast toasts={toasts} />
            {!win && <FarmSummary summary={summary} />}
          </div>
          <HeroCards hud={liveHud} player={player} onCard={(uid) => open('heroes', { uid })} onLocked={() => open('blacksmith', { tab: 'slots' })} />

          {menu && (
            <div className="absolute z-30 inset-0">
              <Window menu={menu} onClose={close} waveTag={waveTag} alive={alive} alert={winToast}>
                <Content key={JSON.stringify(win.arg)} arg={win.arg} open={open} close={close} />
              </Window>
            </div>
          )}
        </div>

        <div className="w-[clamp(170px,15.6vw,300px)] shrink-0 flex flex-col gap-2 p-2 bg-[#120f22] border-l-2 border-black">
          <StagePanel hud={liveHud} player={player} />
          <div className="flex-1" />
          <ShopButton active={win?.id === 'shop'} onClick={() => open('shop')} disabled={teamEmpty && !shopOpenWhileEmpty} />
        </div>
      </div>

      <SettingsModal open={modal === 'settings'} onClose={() => setModal(null)} />
      <ProfileModal open={modal === 'profile'} onClose={() => setModal(null)} player={player} />
    </div>
  );
}

/** Profile: farm record, Collection, Wallet. */
function ProfileModal({ open, onClose, player }) {
  const { openWallet } = useWallet();
  const owned = new Set(player.heroes.map((h) => h.heroId)).size;
  return (
    <Modal open={open} onClose={onClose} title={player.name} className="w-full max-w-sm">
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between"><span className="text-slate-400">Stage 10 clears</span><span className="font-pixel text-amber-300">{player.stats.clears}</span></div>
        {NIGHTMARE_ENABLED && <div className="flex justify-between"><span className="text-slate-400">Nightmare unlocked</span><span className="font-pixel text-rose-300">{nightmareCount(player)} / {MAPS.length}</span></div>}
        <div className="flex justify-between"><span className="text-slate-400">Collection</span><span className="font-pixel">{owned} / {HERO_CATALOG.length}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Heroes owned</span><span className="font-pixel">{player.heroes.length}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Team slots</span><span className="font-pixel">{player.teamSlots} / 6</span></div>
        <div className="flex justify-between"><span className="text-slate-400">KUB Wallet</span><span className="font-pixel text-xs">{player.wallets?.kub ? shortAddr(player.wallets.kub.address) : 'Not attached'}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Solana Wallet</span><span className="font-pixel text-xs">{player.wallets?.sol ? shortAddr(player.wallets.sol.address) : 'Not attached'}</span></div>
        <Button color="gold" onClick={() => { onClose(); openWallet(); }}>Manage Wallet</Button>
        <Button color="dark" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
