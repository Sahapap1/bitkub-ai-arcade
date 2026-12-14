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

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(auth.token ? { Authorization: `Bearer ${auth.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ (เปิด API แล้วหรือยัง?)');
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
  settings: (s) => request('PUT', '/player/settings', s),
  summon: (count) => request('POST', '/summon', { count }),
  starUpgrade: (targetUid, fodderUids) => request('POST', '/heroes/star', { targetUid, fodderUids }),
  equip: (heroUid, slot, itemUid) => request('POST', '/equipment/equip', { heroUid, slot, itemUid }),
  lockItem: (itemUid, locked) => request('POST', '/equipment/lock', { itemUid, locked }),
  salvage: (itemUids) => request('POST', '/equipment/salvage', { itemUids }),
  startRun: (stage) => request('POST', '/runs', { stage }),
  runSpeed: (speed) => request('POST', '/runs/speed', { speed }),
  stopRun: () => request('POST', '/runs/stop'),
  collectRun: () => request('POST', '/runs/collect'),
  leaderboard: () => request('GET', '/leaderboard'),
};
