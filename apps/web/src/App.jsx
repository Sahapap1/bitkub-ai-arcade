import { useEffect, useMemo, useState } from 'react';
import { usePlayer } from './state/PlayerContext.jsx';
import PhaserView from './game/PhaserView.jsx';
import MenuBackgroundScene from './game/scenes/MenuBackgroundScene.js';
import { Toast, RotateOverlay } from './components/ui.jsx';
import TitleScreen from './features/auth/TitleScreen.jsx';
import Lobby from './features/lobby/Lobby.jsx';
import HeroesPage from './features/heroes/HeroesPage.jsx';
import DungeonPage from './features/dungeon/DungeonPage.jsx';
import RunPage from './features/dungeon/RunPage.jsx';
import BlacksmithPage from './features/blacksmith/BlacksmithPage.jsx';
import ShopPage from './features/shop/ShopPage.jsx';
import MarketPage from './features/market/MarketPage.jsx';
import { waveInfo } from '@pwd/game-rules';

const PAGES = { lobby: Lobby, heroes: HeroesPage, dungeon: DungeonPage, run: RunPage, blacksmith: BlacksmithPage, shop: ShopPage, market: MarketPage };

export default function App() {
  const { player, booting, toast, refresh } = usePlayer();
  const [page, setPage] = useState('lobby');
  const [pageArg, setPageArg] = useState(null);
  const go = (p, arg = null) => { setPage(p); setPageArg(arg); };

  // Keep idle-run progress fresh while the game is open (GDD 5.5).
  useEffect(() => {
    if (!player?.run || page === 'run') return undefined;
    const id = setInterval(refresh, 20_000);
    return () => clearInterval(id);
  }, [player?.run, page, refresh]);

  // The lobby background shows the map of the player's furthest checkpoint (UI doc 1.2).
  const bg = useMemo(() => {
    const info = waveInfo(player?.latestCheckpoint ?? 1);
    return { mapIndex: info.mapIndex, nightmare: info.nightmare, quality: player?.settings?.graphics ?? 'high' };
  }, [player?.latestCheckpoint, player?.settings?.graphics]);

  const Page = PAGES[page] ?? Lobby;
  return (
    <div className="relative h-full w-full overflow-hidden">
      {page !== 'run' && (
        <>
          <PhaserView scene={MenuBackgroundScene} mode="cover" registry={{ bg }} className="absolute inset-0" />
          <div className="absolute inset-0 bg-black/55 pointer-events-none" />
        </>
      )}
      <div className="relative z-10 h-full">
        {booting ? (
          <div className="h-full flex items-center justify-center font-pixel text-amber-300 animate-pulse">LOADING...</div>
        ) : !player ? (
          <TitleScreen />
        ) : (
          <Page go={go} arg={pageArg} />
        )}
      </div>
      <Toast toast={toast} />
      <RotateOverlay />
    </div>
  );
}
