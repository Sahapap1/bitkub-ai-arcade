import { useEffect, useMemo, useState } from 'react';
import { stageInfo } from '@pwd/game-rules';
import { usePlayer } from './state/PlayerContext.jsx';
import PhaserView from './game/PhaserView.jsx';
import MenuBackgroundScene from './game/scenes/MenuBackgroundScene.js';
import { Toast, RotateOverlay } from './components/ui.jsx';
import TitleScreen from './features/auth/TitleScreen.jsx';
import Lobby from './features/lobby/Lobby.jsx';
import HeroesPage from './features/heroes/HeroesPage.jsx';
import AdventurePage from './features/adventure/AdventurePage.jsx';
import RunPage from './features/adventure/RunPage.jsx';
import EquipmentPage from './features/equipment/EquipmentPage.jsx';
import SummonPage from './features/summon/SummonPage.jsx';
import MarketPage from './features/market/MarketPage.jsx';

const PAGES = { lobby: Lobby, heroes: HeroesPage, adventure: AdventurePage, run: RunPage, equipment: EquipmentPage, summon: SummonPage, market: MarketPage };

export default function App() {
  const { player, booting, toast, refresh } = usePlayer();
  const [page, setPage] = useState('lobby');
  const [pageArg, setPageArg] = useState(null);
  const go = (p, arg = null) => { setPage(p); setPageArg(arg); };

  // Keep run progress fresh while the game is open; being seen also resets the 8 h offline cap.
  useEffect(() => {
    if (!player?.run || page === 'run') return undefined;
    const id = setInterval(refresh, 20_000);
    return () => clearInterval(id);
  }, [player?.run, page, refresh]);

  // Menu background = the Area the player has reached (GDD 6.2: visual only).
  const bg = useMemo(() => {
    const stage = Math.min(player?.maxStage ?? 1, (player?.highestStage ?? 0) + 1);
    return { mapIndex: stageInfo(stage).areaIndex, quality: player?.settings?.graphics ?? 'high' };
  }, [player?.highestStage, player?.maxStage, player?.settings?.graphics]);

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
