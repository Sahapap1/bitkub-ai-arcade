// Chain settings shared by the web client and the API.
// Sources: docs/ai-arcade.md (KUB Builder Hub kits) and docs/kub-wallet (official KUB Wallet docs) for KUB;
// Solana's public cluster endpoints and explorer.

export const KUB_NETWORKS = {
  mainnet: {
    key: 'mainnet',
    id: 96,
    hex: '0x60',
    name: 'KUB Mainnet',
    symbol: 'KUB',
    rpc: 'https://rpc.bitkubchain.io',
    // The KUB Wallet docs list rpc.kubchain.io; both answered chain 96 on 2026-12-15.
    rpcs: ['https://rpc.bitkubchain.io', 'https://rpc.kubchain.io'],
    explorer: 'https://www.kubscan.com',
  },
  testnet: {
    key: 'testnet',
    id: 25925,
    hex: '0x6545',
    name: 'KUB Testnet',
    symbol: 'tKUB',
    rpc: 'https://rpc-testnet.bitkubchain.io',
    // The docs' rpc-testnet.kubchain.io did not resolve on 2026-12-15.
    rpcs: ['https://rpc-testnet.bitkubchain.io'],
    explorer: 'https://testnet.kubscan.com',
  },
};

export const SOL_CLUSTERS = {
  devnet: { key: 'devnet', name: 'Solana Devnet', rpc: 'https://api.devnet.solana.com' },
  mainnet: { key: 'mainnet', name: 'Solana Mainnet', rpc: 'https://api.mainnet-beta.solana.com' },
};

export const kubNetwork = (key) => KUB_NETWORKS[key] ?? KUB_NETWORKS.mainnet;
export const solCluster = (key) => SOL_CLUSTERS[key] ?? SOL_CLUSTERS.devnet;

export const kubAddressUrl = (net, address) => `${net.explorer}/address/${address}`;
export const kubTxUrl = (net, hash) => `${net.explorer}/tx/${hash}`;
export const solAddressUrl = (cluster, address) =>
  `https://explorer.solana.com/address/${address}${cluster.key === 'mainnet' ? '' : `?cluster=${cluster.key}`}`;

/** The text signed to SIGN IN with a wallet already attached to a game account (no account id: it is how the account is found). */
export function walletLoginMessage({ chain, address, nonce, issuedAt }) {
  return [
    'Pixel Wave Dungeon: sign in with this wallet.',
    '',
    `Chain: ${chain === 'kub' ? 'KUB Chain' : 'Solana'}`,
    `Wallet: ${address}`,
    `Nonce: ${nonce}`,
    `Issued: ${new Date(issuedAt).toISOString()}`,
    '',
    'This only signs you in to the game account attached to this wallet.',
    'Signing is free, sends no transaction and moves no funds.',
  ].join('\n');
}

/** The text the player signs to attach a wallet to the currently authenticated game account. */
export function walletAttachMessage({ chain, address, playerId, nonce, issuedAt }) {
  return [
    'Pixel Wave Dungeon: attach this wallet to my current game account.',
    '',
    `Chain: ${chain === 'kub' ? 'KUB Chain' : 'Solana'}`,
    `Wallet: ${address}`,
    `Current game account: ${playerId}`,
    `Nonce: ${nonce}`,
    `Issued: ${new Date(issuedAt).toISOString()}`,
    '',
    'Signing is free and sends no transaction.',
  ].join('\n');
}
