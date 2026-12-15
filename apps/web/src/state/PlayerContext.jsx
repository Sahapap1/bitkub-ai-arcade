import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, auth, ApiError } from '../services/api.js';

const Ctx = createContext(null);

export function PlayerProvider({ children }) {
  const [player, setPlayer] = useState(null);
  const [booting, setBooting] = useState(Boolean(auth.token));
  const [toast, setToast] = useState(null);
  // Offset between server clock and ours, so run playback lines up with the server.
  const clockOffset = useRef(0);

  const accept = useCallback((data) => {
    if (data?.player) {
      clockOffset.current = data.player.serverTime - Date.now();
      setPlayer(data.player);
    }
    return data;
  }, []);

  const notify = useCallback((message, kind = 'error') => {
    setToast({ message, kind, id: Math.random() });
  }, []);

  const logout = useCallback(() => {
    auth.clear();
    setPlayer(null);
  }, []);

  /** Runs an API call, stores the returned player, shows errors as a toast. */
  const act = useCallback(async (fn) => {
    try {
      return accept(await fn());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) logout();
      notify(err.message);
      return null;
    }
  }, [accept, logout, notify]);

  const refresh = useCallback(() => act(() => api.player()), [act]);

  useEffect(() => {
    if (!auth.token) return;
    refresh().finally(() => setBooting(false));
  }, [refresh]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const login = useCallback(async (name) => {
    const data = await act(() => api.guest(name));
    if (data) auth.set(data.token);
    return data;
  }, [act]);

  const value = useMemo(() => ({
    player, booting, act, accept, refresh, login, logout, notify, toast,
    serverNow: () => Date.now() + clockOffset.current,
  }), [player, booting, act, accept, refresh, login, logout, notify, toast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePlayer = () => useContext(Ctx);
