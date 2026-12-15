// Google / email sign-in with a Privy embedded wallet (docs/ai-arcade.md, "Privy on KUB").
// Loaded lazily: the Privy bundle only downloads when a player picks this option (or returns to a saved session).
// Privy only gives the game a wallet; the game account stays the guest account, and attaching uses the same signed step.
import { useEffect, useRef } from 'react';
import { PrivyProvider, usePrivy, useLogin, useWallets, useCreateWallet } from '@privy-io/react-auth';
import { kubChain } from './kub.js';
import { PRIVY_APP_ID } from './privyConfig.js';


function Inner({ wantLogin, onWallet, onGone, onError, controls }) {
  const { ready, authenticated, logout } = usePrivy();
  const { login } = useLogin({ onError: (err) => onError(Object.assign(new Error(String(err)), { code: err === 'exited_auth_flow' ? 4001 : err })) });
  const { wallets } = useWallets();
  const { createWallet } = useCreateWallet();
  const embedded = wallets.find((w) => w.walletClientType === 'privy' || w.connectorType === 'embedded');
  const asked = useRef(false);
  const handed = useRef(null);
  const created = useRef(false);

  controls.current = { logout };

  useEffect(() => {
    if (!ready) return;
    if (!authenticated) {
      if (handed.current) { handed.current = null; onGone(); }
      if (wantLogin && !asked.current) {
        asked.current = true;
        try { login(); } catch (err) { onError(err); }
      } else if (!wantLogin) {
        onGone(); // restored session expired
      }
      return;
    }
    if (!embedded) {
      // createOnLogin should make one; if not, ask once (kit: "Headless login").
      const t = setTimeout(() => {
        if (!created.current) { created.current = true; createWallet().catch(onError); }
      }, 2500);
      return () => clearTimeout(t);
    }
    if (handed.current === embedded.address) return;
    handed.current = embedded.address;
    embedded.getEthereumProvider().then((raw) => onWallet(raw, embedded.address)).catch(onError);
  }, [ready, authenticated, embedded, wantLogin, login, createWallet, onWallet, onGone, onError]);

  return null;
}

/** Mount to use Privy. `wantLogin` opens Privy's login when no session exists. */
export default function PrivyBridge(props) {
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethods: ['email', 'google'],
        appearance: { theme: 'dark', walletChainType: 'ethereum-only' },
        embeddedWallets: {
          ethereum: { createOnLogin: 'users-without-wallets' },
          // Keep Privy's confirm screen: the game has no own confirm step for every value-moving tx yet.
          showWalletUIs: true,
        },
        defaultChain: kubChain,
        supportedChains: [kubChain],
      }}
    >
      <Inner {...props} />
    </PrivyProvider>
  );
}
