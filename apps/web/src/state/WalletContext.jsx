import { Component, createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { formatEther } from 'viem';
import { api, auth, ApiError } from '../services/api.js';
import { usePlayer } from './PlayerContext.jsx';
import * as Kub from '../services/wallet/kub.js';
import * as Sol from '../services/wallet/sol.js';
import { PRIVY_APP_ID } from '../services/wallet/privyConfig.js';

const PrivyBridge = lazy(() => import('../services/wallet/PrivyBridge.jsx'));

/** A Privy failure (bad app ID, blocked script, offline) must never take the game down with it. */
class PrivyGuard extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { this.props.onError(Object.assign(err ?? new Error('privy'), { code: 'PRIVY_FAILED' })); }
  render() { return this.state.failed ? null : this.props.children; }
}

/**
 * Wallet connections for the game: one KUB wallet and one Phantom (Solana) wallet, each independent.
 * Connecting a wallet only reads its address. Attaching it to the current game account is a separate,
 * signed step that the API verifies. The game account (guest token) never depends on a wallet.
 */
const Ctx = createContext(null);

const KUB_SAVE = 'pwd.wallet.kub';
const SOL_SAVE = 'pwd.wallet.sol';
const EMPTY = { status: 'disconnected', address: null, balance: null, balanceLoading: false, chainId: null, via: null, name: null, error: null };

const save = (key, value) => { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* private mode */ } };
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

export const shortAddr = (a) => (a ? `${a.slice(0, a.startsWith('0x') ? 6 : 4)}...${a.slice(-4)}` : '');

/** Wallet errors as one sentence a player understands. */
export function walletError(err) {
  const code = err?.code ?? err?.cause?.code;
  const msg = String(err?.shortMessage ?? err?.message ?? '');
  if (code === 4001 || /reject|denied|cancel|exited/i.test(msg)) return 'คุณยกเลิกคำขอใน Wallet';
  if (code === -32002) return 'มีคำขอรออยู่ใน Wallet แล้ว เปิด Wallet เพื่อดำเนินการต่อ';
  if (code === 'NO_PHANTOM') return 'ไม่พบ Phantom ในเบราว์เซอร์นี้ ติดตั้งส่วนขยาย Phantom แล้วรีเฟรชหน้า';
  if (code === 'NO_WC') return 'ยังสแกน QR ไม่ได้: เกมยังไม่ได้ตั้งค่า WalletConnect ตอนนี้ใช้ Wallet อื่นด้านล่างก่อน';
  if (code === 'PRIVY_FAILED') return 'ระบบล็อกอิน Google / Email ใช้ไม่ได้ตอนนี้ ลองวิธีอื่นก่อน';
  if (code === 'NOT_FOUND') return 'ไม่พบ Wallet นี้แล้ว ลองรีเฟรชหน้า';
  if (/modal|closed|reset/i.test(msg)) return 'ปิดหน้าต่างเชื่อมต่อก่อนเสร็จ ลองใหม่อีกครั้ง';
  if (/403|429|rate|fetch/i.test(msg)) return 'เครือข่ายไม่ว่าง ลองใหม่ในอีกสักครู่';
  return 'เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง';
}

export function WalletProvider({ children }) {
  const { player, accept, notify } = usePlayer();
  const [kub, setKub] = useState(EMPTY);
  const [sol, setSol] = useState(EMPTY);
  const [injected, setInjected] = useState([]); // EIP-6963 wallets in this page
  const [modal, setModal] = useState(null); // { focus, reason } when open
  const [linking, setLinking] = useState(null); // chain currently being attached or signed in
  const [txs, setTxs] = useState([]);
  const kubRaw = useRef(null);
  const kubOff = useRef(() => {});
  const solOff = useRef(() => {});
  const restored = useRef(false);
  const [privyMode, setPrivyMode] = useState(null); // null | 'login' | 'restore': mounts the Privy bundle
  const privyControls = useRef(null);

  // ---------- KUB ----------

  const refreshKub = useCallback(async (address) => {
    if (!address) return;
    setKub((s) => ({ ...s, balanceLoading: true }));
    try {
      const wei = await Kub.getKubBalance(address);
      setKub((s) => (s.address === address ? { ...s, balance: formatEther(wei), balanceLoading: false } : s));
    } catch (err) {
      setKub((s) => ({ ...s, balanceLoading: false, error: walletError(err) }));
    }
  }, []);

  const dropKub = useCallback(() => {
    kubOff.current();
    kubOff.current = () => {};
    kubRaw.current = null;
    save(KUB_SAVE, null);
    setKub(EMPTY);
  }, []);

  const attachKub = useCallback(async (raw, via, name, rdns, address) => {
    kubOff.current();
    kubRaw.current = raw;
    const chainId = await Kub.readChainId(raw);
    const onAccounts = (a) => {
      if (!a?.length) { dropKub(); return; }
      setKub((s) => ({ ...s, address: a[0], balance: null }));
      refreshKub(a[0]);
    };
    const onChain = (c) => setKub((s) => ({ ...s, chainId: typeof c === 'number' ? c : parseInt(c, 16) }));
    const onDisconnect = () => dropKub();
    raw.on?.('accountsChanged', onAccounts);
    raw.on?.('chainChanged', onChain);
    raw.on?.('disconnect', onDisconnect);
    kubOff.current = () => {
      raw.removeListener?.('accountsChanged', onAccounts);
      raw.removeListener?.('chainChanged', onChain);
      raw.removeListener?.('disconnect', onDisconnect);
    };
    save(KUB_SAVE, { via, rdns, name });
    setKub({ ...EMPTY, status: 'connected', address, chainId, via, name });
    refreshKub(address);
    return chainId;
  }, [dropKub, refreshKub]);

  /** choice: { via: 'injected', rdns, name } · { via: 'wc', kubWallet? } · { via: 'privy' } */
  const connectKub = useCallback(async (choice) => {
    setKub((s) => ({ ...s, status: 'connecting', error: null, notice: null }));
    if (choice.via === 'privy') { setPrivyMode('login'); return; } // PrivyBridge calls back below
    try {
      let raw;
      let name = choice.name;
      if (choice.via === 'injected') {
        const d = (await Kub.discoverInjected()).find((w) => w.info.rdns === choice.rdns);
        if (!d) throw Object.assign(new Error('NOT_FOUND'), { code: 'NOT_FOUND' });
        raw = d.provider;
        name = d.info.rdns === Kub.KUB_WALLET_RDNS ? 'KUB Wallet' : d.info.name;
      } else {
        raw = await Kub.connectWalletConnect();
        name = choice.kubWallet ? 'KUB Wallet' : (raw.session?.peer?.metadata?.name?.slice(0, 24) || 'WalletConnect');
      }
      const address = await Kub.requestAccount(raw);
      if (!address) throw Object.assign(new Error('rejected'), { code: 4001 });
      const chainId = await attachKub(raw, choice.via, name, choice.rdns, address);
      if (chainId !== Kub.NET.id) {
        try {
          await Kub.switchNetwork(raw);
          const now = await Kub.readChainId(raw);
          setKub((s) => ({ ...s, chainId: now }));
        } catch { /* the window shows "wrong network" with a switch button */ }
      }
    } catch (err) {
      kubRaw.current = null;
      setKub({ ...EMPTY, error: walletError(err) });
    }
  }, [attachKub]);

  const switchKub = useCallback(async () => {
    if (!kubRaw.current) return;
    try {
      await Kub.switchNetwork(kubRaw.current);
      const chainId = await Kub.readChainId(kubRaw.current);
      setKub((s) => ({ ...s, chainId, error: null }));
    } catch (err) {
      setKub((s) => ({ ...s, error: err?.code === 4001 ? 'คุณยกเลิกการเปลี่ยนเครือข่าย' : `เปลี่ยนเครือข่ายไม่ได้ กรุณาเลือก ${Kub.NET.name} ใน Wallet เอง` }));
    }
  }, []);

  const disconnectKub = useCallback(async () => {
    const raw = kubRaw.current;
    const via = kub.via;
    const wasKubWallet = kub.name === 'KUB Wallet';
    dropKub();
    // Injected providers can't be revoked from the page (docs: Using the Provider > Session & events).
    if (wasKubWallet && via === 'injected') setKub((s) => ({ ...s, notice: 'ยกเลิกสิทธิ์ถาวรได้ในแอป KUB Wallet: Profile → App Authorization' }));
    if (via === 'privy') {
      try { await privyControls.current?.logout(); } catch { /* already signed out */ }
      setPrivyMode(null);
      return;
    }
    if (raw) await Kub.disconnectKub(raw, via);
  }, [kub.via, kub.name, dropKub]);

  // Privy (Google / email) hands its embedded wallet over here.
  const onPrivyWallet = useCallback(async (raw, address) => {
    try { await attachKub(raw, 'privy', 'Google / Email', null, address); } catch (err) { setKub({ ...EMPTY, error: walletError(err) }); }
  }, [attachKub]);
  const onPrivyGone = useCallback(() => {
    setPrivyMode(null);
    setKub((s) => (s.via === 'privy' || s.status === 'connecting' ? EMPTY : s));
    if (load(KUB_SAVE)?.via === 'privy') save(KUB_SAVE, null);
  }, []);
  const onPrivyError = useCallback((err) => {
    setPrivyMode(null);
    setKub((s) => (s.status === 'connected' ? { ...s, error: walletError(err) } : { ...EMPTY, error: walletError(err) }));
  }, []);

  // ---------- Solana ----------

  const refreshSol = useCallback(async (address) => {
    if (!address) return;
    setSol((s) => ({ ...s, balanceLoading: true }));
    try {
      const v = await Sol.getSolBalance(address);
      setSol((s) => (s.address === address ? { ...s, balance: String(v), balanceLoading: false } : s));
    } catch (err) {
      setSol((s) => ({ ...s, balanceLoading: false, error: walletError(err) }));
    }
  }, []);

  const dropSol = useCallback(() => {
    solOff.current();
    solOff.current = () => {};
    save(SOL_SAVE, null);
    setSol(EMPTY);
  }, []);

  const attachSol = useCallback((address) => {
    solOff.current();
    const p = Sol.getPhantom();
    const onAccount = (pk) => {
      if (!pk) { dropSol(); return; }
      const a = pk.toString();
      setSol((s) => ({ ...s, address: a, balance: null }));
      refreshSol(a);
    };
    const onDisconnect = () => dropSol();
    p.on('accountChanged', onAccount);
    p.on('disconnect', onDisconnect);
    solOff.current = () => {
      const off = (p.off ?? p.removeListener)?.bind(p);
      off?.('accountChanged', onAccount);
      off?.('disconnect', onDisconnect);
    };
    save(SOL_SAVE, { via: 'phantom' });
    setSol({ ...EMPTY, status: 'connected', address, via: 'phantom', name: 'Phantom' });
    refreshSol(address);
  }, [dropSol, refreshSol]);

  const connectSol = useCallback(async () => {
    setSol((s) => ({ ...s, status: 'connecting', error: null }));
    try {
      attachSol(await Sol.connectPhantom());
    } catch (err) {
      setSol({ ...EMPTY, error: walletError(err) });
    }
  }, [attachSol]);

  const disconnectSol = useCallback(async () => {
    dropSol();
    await Sol.disconnectPhantom();
  }, [dropSol]);

  // ---------- Restore on return (only wallets that can reconnect without a prompt) ----------

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    (async () => {
      const k = load(KUB_SAVE);
      try {
        if (k?.via === 'injected') {
          const d = (await Kub.discoverInjected()).find((w) => w.info.rdns === k.rdns);
          const address = d && await Kub.requestAccount(d.provider, { silent: true });
          if (address) await attachKub(d.provider, 'injected', k.name, k.rdns, address);
          else save(KUB_SAVE, null);
        } else if (k?.via === 'privy' && PRIVY_APP_ID) {
          setPrivyMode('restore');
        } else if (k?.via === 'wc' && Kub.WC_PROJECT_ID) {
          const raw = await Kub.connectWalletConnect({ silent: true });
          const address = raw?.accounts?.[0];
          if (address) await attachKub(raw, 'wc', k.name ?? 'KUB Wallet', null, address);
          else save(KUB_SAVE, null);
        }
      } catch { save(KUB_SAVE, null); }

      if (load(SOL_SAVE)) {
        // Phantom injects itself shortly after load.
        for (let i = 0; i < 10 && !Sol.getPhantom(); i += 1) await new Promise((r) => setTimeout(r, 100));
        try { attachSol(await Sol.connectPhantom({ silent: true })); } catch { save(SOL_SAVE, null); }
      }
    })();
  }, [attachKub, attachSol]);

  // Live wallet list: wallets that inject late (KUB Wallet in-app browser, extensions) still appear.
  useEffect(() => Kub.watchInjected(setInjected), []);
  // Re-ask when the window opens, in case a wallet was enabled since.
  useEffect(() => {
    if (modal) window.dispatchEvent(new Event('eip6963:requestProvider'));
  }, [modal]);

  // ---------- Attach wallet identity to the currently signed-in account ----------

  const attachWalletToAccount = useCallback(async (chain) => {
    const w = chain === 'kub' ? kub : sol;
    if (w.status !== 'connected') { notify('เชื่อม Wallet ก่อน แล้วจึงผูกกับบัญชีเกมนี้'); return; }
    setLinking(chain);
    const set = chain === 'kub' ? setKub : setSol;
    try {
      const { nonce, message } = await api.walletAttachChallenge(chain, w.address);
      const signature = chain === 'kub' ? await Kub.signKub(kubRaw.current, w.address, message) : await Sol.signSol(message);
      accept(await api.walletAttach(nonce, signature));
      notify('ผูก Wallet กับบัญชีเกมปัจจุบันแล้ว', 'ok');
      set((s) => ({ ...s, error: null }));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : walletError(err);
      console.warn('[wallet] account attachment failed:', err);
      set((s) => ({ ...s, error: message }));
      notify(`Attach failed: ${message}`);
    } finally {
      setLinking(null);
    }
  }, [kub, sol, accept, notify]);

  // Recover an existing game account by proving wallet ownership. The API resolves the
  // linked account from the verified address; this flow never links or moves account data.
  const signInWithWallet = useCallback(async (chain) => {
    const w = chain === 'kub' ? kub : sol;
    if (w.status !== 'connected') {
      setModal({ focus: chain, reason: 'Connect the wallet linked to your game account to sign in' });
      return false;
    }
    setLinking(`signin:${chain}`);
    try {
      const { nonce, message } = await api.walletLoginChallenge(chain, w.address);
      const signature = chain === 'kub'
        ? await Kub.signKub(kubRaw.current, w.address, message)
        : await Sol.signSol(message);
      const data = await api.walletLogin(nonce, signature);
      auth.set(data.token);
      accept(data);
      setModal(null);
      notify('เข้าสู่บัญชีเกมที่ผูกกับ Wallet นี้แล้ว', 'ok');
      return true;
    } catch (err) {
      const message = err instanceof ApiError ? err.message : walletError(err);
      (chain === 'kub' ? setKub : setSol)((s) => ({ ...s, error: message }));
      notify(`Sign in failed: ${message}`);
      return false;
    } finally {
      setLinking(null);
    }
  }, [kub, sol, accept, notify]);

  // ---------- Transactions ----------

  const kubReady = kub.status === 'connected' && kub.chainId === Kub.NET.id;
  // Inside the KUB Wallet in-app browser KUB Wallet is the only provider: skip the wallet list (KUB Wallet docs).
  const kubWalletOnly = injected.length === 1 && injected[0].info.rdns === Kub.KUB_WALLET_RDNS;

  /** Top Bar button: one tap in the KUB Wallet app, the wallet window everywhere else. */
  const quickConnect = useCallback(() => {
    setModal({});
    if (kubWalletOnly && kub.status === 'disconnected') connectKub({ via: 'injected', rdns: Kub.KUB_WALLET_RDNS });
  }, [kubWalletOnly, kub.status, connectKub]);
  const solReady = sol.status === 'connected';

  /** Opens the wallet window with a reason when a feature needs a chain the player hasn't connected. */
  const requireWallet = useCallback((chain, reason) => {
    const ready = chain === 'kub' ? kubReady : solReady;
    if (!ready) setModal({ focus: chain, reason });
    return ready;
  }, [kubReady, solReady]);

  /**
   * Sends a KUB transaction from the connected wallet and tracks it: pending → hash → success only
   * after the receipt says so. Refuses when the wallet is gone or on the wrong network.
   */
  const sendKub = useCallback(async ({ to, data, value, label, onHash }) => {
    if (!requireWallet('kub', label)) throw new Error('KUB wallet not ready');
    const id = Math.random().toString(36).slice(2);
    const put = (patch) => setTxs((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setTxs((list) => [{ id, chain: 'kub', label, status: 'signing' }, ...list].slice(0, 5));
    try {
      const hash = await Kub.sendKubTx(kubRaw.current, kub.address, { to, data, value });
      put({ status: 'pending', hash });
      onHash?.(hash);
      const receipt = await Kub.waitKubTx(hash);
      put({ status: receipt.status === 'success' ? 'success' : 'failed' });
      refreshKub(kub.address);
      return receipt;
    } catch (err) {
      put({ status: 'failed', error: walletError(err) });
      throw err;
    }
  }, [requireWallet, kub.address, refreshKub]);

  const value = useMemo(() => ({
    kub, sol, injected, txs, linking, kubReady, solReady, kubWalletOnly, quickConnect,
    linked: player?.wallets ?? {},
    net: Kub.NET, cluster: Sol.CLUSTER, wcEnabled: Boolean(Kub.WC_PROJECT_ID), privyEnabled: Boolean(PRIVY_APP_ID), hasPhantom: () => Boolean(Sol.getPhantom()),
    modal, openWallet: (opts = {}) => setModal(opts), closeWallet: () => setModal(null),
    connectKub, disconnectKub, switchKub, refreshKub: () => refreshKub(kub.address),
    connectSol, disconnectSol, refreshSol: () => refreshSol(sol.address),
    attachWalletToAccount, signInWithWallet, requireWallet, sendKub,
  }), [kub, sol, injected, txs, linking, kubReady, solReady, kubWalletOnly, quickConnect, player?.wallets, modal, connectKub, disconnectKub, switchKub,
    refreshKub, connectSol, disconnectSol, refreshSol, attachWalletToAccount, signInWithWallet, requireWallet, sendKub]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {privyMode && (
        <PrivyGuard onError={onPrivyError}>
          <Suspense fallback={null}>
            <PrivyBridge wantLogin={privyMode === 'login'} controls={privyControls}
              onWallet={onPrivyWallet} onGone={onPrivyGone} onError={onPrivyError} />
          </Suspense>
        </PrivyGuard>
      )}
    </Ctx.Provider>
  );
}

export const useWallet = () => useContext(Ctx);
