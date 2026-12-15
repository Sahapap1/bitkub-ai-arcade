const BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4100' : '/api');
const TOKEN_KEY = 'pwd.token';

export const auth = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  set(token) { localStorage.setItem(TOKEN_KEY, token); },
  clear() { localStorage.removeItem(TOKEN_KEY); },
};

export class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, body, opts = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(auth.token ? { Authorization: `Bearer ${auth.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive: Boolean(opts.keepalive),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server (is the API running?)');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `HTTP ${res.status}`, data.code);
  return data;
}

export const api = {
  guest: (name) => request('POST', '/auth/guest', name ? { name } : {}),
  player: () => request('GET', '/player'),
  setTeam: (heroUids) => request('PUT', '/player/team', { heroUids }),
  markSeen: () => request('POST', '/player/seen'),
  sellHero: (heroUid) => request('POST', '/player/sell-hero', { heroUid }),
  sellItem: (itemUid) => request('POST', '/player/sell-item', { itemUid }),
  markItemsSeen: () => request('POST', '/player/items-seen'),
  settings: (s) => request('PUT', '/player/settings', s),
  summon: (count) => request('POST', '/summon', { count }),
  couponSummon: (requestId) => request('POST', '/summon/coupon', { requestId }),
  coinConfig: () => request('GET', '/summon/coin'),
  coinSummon: (chain, count, txHash) => request('POST', '/summon/coin', { chain, count, txHash }),
  marketBrowse: (rarity, sort) => request('GET', `/market?${new URLSearchParams({ ...(rarity ? { rarity } : {}), sort: sort ?? 'price' })}`),
  marketMine: () => request('GET', '/market/mine'),
  marketList: (heroUid, price) => request('POST', '/market/list', { heroUid, price }),
  marketCancel: (listingId) => request('POST', '/market/cancel', { listingId }),
  marketBuy: (listingId) => request('POST', '/market/buy', { listingId }),
  marketListKub: (heroUid, priceKub) => request('POST', '/market/list', { heroUid, currency: 'kub', priceKub }),
  marketReserve: (listingId) => request('POST', '/market/reserve', { listingId }),
  marketRelease: (listingId) => request('POST', '/market/release', { listingId }),
  marketPay: (listingId, txHash) => request('POST', '/market/pay', { listingId, txHash }),
  enhanceHero: (targetUid, fodderUid) => request('POST', '/blacksmith/hero', { targetUid, fodderUid }),
  enhanceItem: (itemUid) => request('POST', '/blacksmith/item', { itemUid }),
  equip: (heroUid, slot, itemUid) => request('POST', '/blacksmith/equip', { heroUid, slot, itemUid }),
  autoEquip: (heroUids) => request('POST', '/blacksmith/auto-equip', { heroUids }),
  buyTeamSlot: () => request('POST', '/blacksmith/team-slot'),
  // [▶ Farm Here] (GDD v5.0 4.1): switch map / mode, Stage 1 at once.
  startRun: (mapIndex, nightmare = false) => request('POST', '/runs', { mapIndex, nightmare }),
  pauseRun: (opts) => request('POST', '/runs/pause', undefined, opts),
  resumeRun: () => request('POST', '/runs/resume'),
  walletAttachChallenge: (chain, address) => request('POST', '/wallet/attach/challenge', { chain, address }),
  walletLoginChallenge: (chain, address) => request('POST', '/auth/wallet/challenge', { chain, address }),
  walletLogin: (nonce, signature) => request('POST', '/auth/wallet/login', { nonce, signature }),
  walletAttach: (nonce, signature) => request('POST', '/wallet/attach', { nonce, signature }),
};
