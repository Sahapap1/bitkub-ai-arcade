// Solana adapter: the Phantom browser extension (window.phantom.solana).
// Phantom does not tell a dApp which cluster it is set to, so the game reads balances from its own
// configured cluster (VITE_SOLANA_CLUSTER) and says so in the wallet window.
import { solCluster } from '@pwd/shared/chains';

export const CLUSTER = solCluster(import.meta.env.VITE_SOLANA_CLUSTER);
const RPC = import.meta.env.VITE_SOLANA_RPC || CLUSTER.rpc;

export function getPhantom() {
  if (typeof window === 'undefined') return null;
  const p = window.phantom?.solana;
  return p?.isPhantom ? p : null;
}

export async function connectPhantom({ silent = false } = {}) {
  const p = getPhantom();
  if (!p) throw Object.assign(new Error('NO_PHANTOM'), { code: 'NO_PHANTOM' });
  const res = await p.connect(silent ? { onlyIfTrusted: true } : undefined);
  return res.publicKey.toString();
}

export async function disconnectPhantom() {
  try { await getPhantom()?.disconnect(); } catch { /* already gone */ }
}

export async function getSolBalance(address) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address, { commitment: 'confirmed' }] }),
  });
  if (!res.ok) throw new Error(`Solana RPC ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.result.value / 1e9; // lamports -> SOL
}

/** Signs a plain-text message; returns the 64-byte ed25519 signature as base64. */
export async function signSol(message) {
  const p = getPhantom();
  const { signature } = await p.signMessage(new TextEncoder().encode(message), 'utf8');
  let bin = '';
  for (const b of signature) bin += String.fromCharCode(b);
  return btoa(bin);
}
