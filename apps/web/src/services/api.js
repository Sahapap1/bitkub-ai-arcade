const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4100';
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
  enhanceHero: (targetUid, fodderUid) => request('POST', '/blacksmith/hero', { targetUid, fodderUid }),
  enhanceItem: (itemUid) => request('POST', '/blacksmith/item', { itemUid }),
  equip: (heroUid, slot, itemUid) => request('POST', '/blacksmith/equip', { heroUid, slot, itemUid }),
  autoEquip: (heroUids) => request('POST', '/blacksmith/auto-equip', { heroUids }),
  buyTeamSlot: () => request('POST', '/blacksmith/team-slot'),
  // [▶ Farm Here] (GDD v5.0 4.1): switch map / mode, Stage 1 at once.
  startRun: (mapIndex, nightmare = false) => request('POST', '/runs', { mapIndex, nightmare }),
  pauseRun: (opts) => request('POST', '/runs/pause', undefined, opts),
  resumeRun: () => request('POST', '/runs/resume'),
};
