import { useState } from 'react';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { useWallet } from '../../state/WalletContext.jsx';
import { Button, Panel } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

export default function TitleScreen() {
  const { login } = usePlayer();
  const { openWallet, kub, sol, signInWithWallet, linking } = useWallet();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const play = async () => {
    setBusy(true);
    await login(name.trim() || undefined);
    setBusy(false);
  };

  const signIn = async () => {
    const chain = kub.status === 'connected' ? 'kub' : sol.status === 'connected' ? 'sol' : null;
    if (!chain) {
      openWallet({ focus: 'kub', reason: 'Connect the wallet linked to your game account to sign in' });
      return;
    }
    setBusy(true);
    await signInWithWallet(chain);
    setBusy(false);
  };

  return (
    <div className="h-full flex flex-col items-center justify-center gap-6 p-6">
      <div className="text-center">
        <div className="flex justify-center gap-2 mb-3">
          {['rookie_knight', 'hedge_mage', 'apprentice_cleric', 'void_empress', 'dragon_lancer'].map((id, i) => (
            <img key={id} src={heroImage(id)} alt="" className="pixelated w-14 h-14 animate-bob" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </div>
        <h1 className="font-pixel text-4xl md:text-6xl text-amber-300 drop-shadow-[4px_4px_0_#7c2d12] leading-tight">PIXEL WAVE<br />DUNGEON</h1>
        <p className="mt-2 text-slate-300">Idle Dungeon · 5 Maps × 10 Stages · NFT Hero Collector</p>
      </div>
      <Panel className="p-5 w-full max-w-sm flex flex-col gap-3">
        <label className="text-xs text-slate-400" htmlFor="name">Player name (optional)</label>
        <input
          id="name" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="Guest_xxxx"
          onKeyDown={(e) => e.key === 'Enter' && play()}
          className="bg-black/50 border-2 border-line px-3 py-2 outline-none focus:border-amber-300"
        />
        <Button color="orange" size="lg" onClick={play} disabled={busy}>{busy ? '...' : '▶ Play as Guest'}</Button>
        <Button color="green" size="lg" onClick={signIn} disabled={busy || Boolean(linking)}>
          {busy || linking?.startsWith('signin:') ? 'Signing in...' : 'Sign in with this wallet'}
        </Button>
        <p className="text-[11px] text-slate-500 text-center">Sign a free message to return to the game account linked to your wallet. No transaction or transfer.</p>
        <Button color="dark" size="sm" disabled title="Next phase">Login with Email (soon)</Button>
        <Button color="dark" size="sm" onClick={() => openWallet({ reason: 'Connect a wallet now; after you enter your existing game account, attach it to that account' })}>Connect Wallet</Button>
        <p className="text-[11px] text-slate-500 text-center">Guests can play right away. Attach a wallet from your account to recover progress after clearing browser data.</p>
      </Panel>
    </div>
  );
}
