// KUB Chain adapter: KUB Wallet (EIP-6963 in-app provider or WalletConnect v2) and other EIP-6963
// browser wallets (MetaMask etc., needed for KUB Testnet: KUB Wallet has no testnet over WalletConnect).
// Rules from docs/ai-arcade.md: legacy (type 0) txs with gasPrice read from the chain, poll slowly.
// Connection flow follows the official KUB Wallet docs (docs/kub-wallet): EIP-6963 first, WalletConnect as fallback.
import { createPublicClient, createWalletClient, custom, defineChain, fallback, http, stringToHex } from 'viem';
import { kubNetwork } from '@pwd/shared/chains';

export const NET = kubNetwork(import.meta.env.VITE_KUB_NETWORK);
export const KUB_WALLET_RDNS = 'com.kubwallet';
export const WC_PROJECT_ID = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || '';
// KUB Wallet's WalletConnect explorer listing (docs/ai-arcade.md, kub-wallet-connect kit): shown first in the QR window.
const KUB_WALLET_WC_ID = '014d1c4aaa277b04791ac27433485d1440a6aabbcb6b8228719ed1574eac4472';

export const kubChain = defineChain({
  id: NET.id,
  name: NET.name,
  nativeCurrency: { name: NET.symbol, symbol: NET.symbol, decimals: 18 },
  rpcUrls: { default: { http: NET.rpcs } },
  blockExplorers: { default: { name: 'KubScan', url: NET.explorer } },
});

// Reads go to the public RPC, not the wallet. Batched + slow polling: the RPC bans noisy IPs.
export const kubPublic = createPublicClient({
  chain: kubChain,
  transport: fallback(NET.rpcs.map((url) => http(url, { batch: true }))),
  pollingInterval: 12_000,
});

/**
 * Live EIP-6963 discovery: calls `onChange(list)` whenever a wallet announces (also late ones).
 * Listener first, then the request event (docs: "KUB Wallet never appears" troubleshooting). Returns cleanup.
 */
export function watchInjected(onChange) {
  if (typeof window === 'undefined') return () => {};
  const found = new Map();
  const onAnnounce = (e) => {
    const d = e.detail;
    if (!d?.info?.rdns || !d.provider) return;
    found.set(d.info.rdns, d);
    onChange([...found.values()]);
  };
  window.addEventListener('eip6963:announceProvider', onAnnounce);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  return () => window.removeEventListener('eip6963:announceProvider', onAnnounce);
}

/** All EIP-6963 wallets in this page after `waitMs` (docs use 1 s): [{ info: { rdns, name, icon }, provider }]. */
export function discoverInjected(waitMs = 1000) {
  if (typeof window === 'undefined') return Promise.resolve([]);
  return new Promise((resolve) => {
    const found = new Map();
    const onAnnounce = (e) => {
      const d = e.detail;
      if (d?.info?.rdns && d.provider) found.set(d.info.rdns, d);
    };
    window.addEventListener('eip6963:announceProvider', onAnnounce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    setTimeout(() => {
      window.removeEventListener('eip6963:announceProvider', onAnnounce);
      resolve([...found.values()]);
    }, waitMs);
  });
}

let wcProvider = null;

/** WalletConnect v2 for the KUB Wallet phone app. Loaded only when used. */
export async function getWalletConnect() {
  if (!WC_PROJECT_ID) return null;
  if (wcProvider) return wcProvider;
  const { EthereumProvider } = await import('@walletconnect/ethereum-provider');
  wcProvider = await EthereumProvider.init({
    projectId: WC_PROJECT_ID,
    // KUB Wallet approves eip155:96 only; testnet stays optional so other wallets can still pair.
    ...(NET.key === 'mainnet' ? { chains: [NET.id] } : { optionalChains: [NET.id] }),
    showQrModal: true,
    qrModalOptions: { explorerRecommendedWalletIds: [KUB_WALLET_WC_ID] },
    rpcMap: { [NET.id]: NET.rpc }, // reads never route through the wallet (docs troubleshooting)
    customStoragePrefix: 'pwd-kubwallet',
    metadata: {
      name: 'Pixel Wave Dungeon',
      description: 'Endless wave dungeon on KUB Chain',
      url: window.location.origin,
      icons: [`${window.location.origin}/favicon.svg`],
    },
  });
  return wcProvider;
}

/** Ends the session and forgets the provider, so the next connect starts a fresh pairing and QR. */
export async function resetWalletConnect() {
  const p = wcProvider;
  wcProvider = null;
  try { if (p?.session) await p.disconnect(); } catch { /* already gone */ }
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('pwd-kubwallet')) localStorage.removeItem(key);
  } catch { /* private mode */ }
}

export async function connectWalletConnect({ silent = false } = {}) {
  let p = await getWalletConnect();
  if (!p) throw Object.assign(new Error('NO_WC'), { code: 'NO_WC' });
  const s = p.session;
  if (s && s.expiry * 1000 > Date.now()) return p; // docs: reuse a restored session only while it is valid
  if (silent) return null;
  if (s) { await resetWalletConnect(); p = await getWalletConnect(); } // expired session: clear it first
  try {
    await p.connect();
  } catch (err) {
    await resetWalletConnect(); // a stale or half-finished pairing: next try gets a fresh QR
    throw err;
  }
  return p;
}

export async function requestAccount(raw, { silent = false } = {}) {
  const accounts = await raw.request({ method: silent ? 'eth_accounts' : 'eth_requestAccounts' });
  return accounts?.[0] ?? null;
}

export async function readChainId(raw) {
  return parseInt(await raw.request({ method: 'eth_chainId' }), 16);
}

/** Asks the wallet to move to the game's KUB network (adds it first if the wallet doesn't know it). */
export async function switchNetwork(raw) {
  try {
    await raw.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: NET.hex }] });
  } catch (err) {
    if (err?.code !== 4902 && err?.data?.originalError?.code !== 4902) throw err;
    await raw.request({
      method: 'wallet_addEthereumChain',
      params: [{
        chainId: NET.hex, chainName: NET.name,
        nativeCurrency: { name: NET.symbol, symbol: NET.symbol, decimals: 18 },
        rpcUrls: NET.rpcs, blockExplorerUrls: [NET.explorer],
      }],
    });
  }
}

export async function getKubBalance(address) {
  return kubPublic.getBalance({ address });
}

export async function signKub(raw, address, message) {
  return raw.request({ method: 'personal_sign', params: [stringToHex(message), address] });
}

/** Legacy tx with the chain's current gas price; resolves with the hash once the wallet sends it. */
export async function sendKubTx(raw, address, { to, data = '0x', value = 0n }) {
  const wallet = createWalletClient({ account: address, chain: kubChain, transport: custom(raw) });
  const gasPrice = await kubPublic.getGasPrice();
  return wallet.sendTransaction({ to, data, value, gasPrice, type: 'legacy' });
}

export async function waitKubTx(hash) {
  return kubPublic.waitForTransactionReceipt({ hash, pollingInterval: 3_000, timeout: 120_000 });
}

export async function disconnectKub(raw, via) {
  if (via === 'wc') {
    await resetWalletConnect();
    return;
  }
  // Injected wallets can't be force-disconnected; MetaMask supports revoking the permission.
  try { await raw.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }); } catch { /* unsupported */ }
}
