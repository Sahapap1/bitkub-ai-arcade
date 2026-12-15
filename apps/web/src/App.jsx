import { usePlayer } from './state/PlayerContext.jsx';
import { Toast } from './components/ui.jsx';
import { DesktopOnly } from './features/game/Hud.jsx';
import TitleScreen from './features/auth/TitleScreen.jsx';
import GameScreen from './features/game/GameScreen.jsx';
import WalletModal from './features/wallet/WalletModal.jsx';

/** Title screen, then the battle as the home screen (UI v3.0: no Lobby). */
export default function App() {
  const { player, booting, toast } = usePlayer();
  return (
    <div className="relative h-full w-full overflow-hidden">
      {booting ? (
        <div className="h-full flex items-center justify-center font-pixel text-amber-300 animate-pulse">LOADING...</div>
      ) : !player ? (
        <TitleScreen />
      ) : (
        <GameScreen />
      )}
      <WalletModal />
      <Toast toast={toast} />
      <DesktopOnly />
    </div>
  );
}
