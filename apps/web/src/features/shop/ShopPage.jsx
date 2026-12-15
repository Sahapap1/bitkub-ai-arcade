import { useEffect, useRef, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL, RARITIES, SUMMON_COST, PITY_LIMIT, GOLD_SUMMON_ENABLED } from '@pwd/shared/constants';
import { getHeroDef, summonRateTable, CLASS_INFO } from '@pwd/game-rules';
import { parseEther } from 'viem';
import { randomId } from '@pwd/shared/utils';
import { kubTxUrl } from '@pwd/shared/chains';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { useWallet } from '../../state/WalletContext.jsx';
import { api, ApiError } from '../../services/api.js';
import { Button, Panel, PixelIcon, Bar } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import { getKubBalance } from '../../services/wallet/kub.js';

const rank = (r) => RARITIES.indexOf(r);

/** Card-by-card reveal with a Skip button (UI doc 6.2). */
function SummonReveal({ heroes, onDone, onHeroes }) {
  const [shown, setShown] = useState(0);
  const best = heroes.reduce((a, h) => Math.max(a, rank(getHeroDef(h.heroId).rarity)), 0);
  const bestColor = RARITY_COLOR[RARITIES[best]];
  useEffect(() => {
    if (shown >= heroes.length) return undefined;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : 320);
    return () => clearTimeout(t);
  }, [shown, heroes.length]);

  return (
    <div className="absolute inset-0 z-50 bg-black/85 flex flex-col items-center justify-center gap-6 p-4">
      {shown === 0 && <div className="w-40 h-40 rounded-full animate-pulse" style={{ background: `radial-gradient(circle, ${bestColor}, transparent 70%)` }} />}
      <div className={`grid gap-3 ${heroes.length > 1 ? 'grid-cols-5' : 'grid-cols-1'}`}>
        {heroes.slice(0, shown).map((h) => {
          const def = getHeroDef(h.heroId);
          const color = RARITY_COLOR[def.rarity];
          return (
            <div key={h.uid} className="animate-pop w-28 px-panel p-2 flex flex-col items-center gap-1" style={{ borderColor: color, boxShadow: `0 0 ${8 + rank(def.rarity) * 6}px ${color}`, '--glow': color }}>
              <img src={heroImage(h.heroId)} alt={def.name} className={`pixelated w-20 h-20 ${rank(def.rarity) >= 3 ? 'animate-glow' : ''}`} />
              <span className="font-pixel text-[10px]" style={{ color }}>{RARITY_LABEL[def.rarity]}</span>
              <span className="text-xs text-center leading-tight">{def.name}</span>
              <span className="text-[10px] text-slate-400">{CLASS_INFO[def.class].label}{h.duplicate ? ' · Dupe → Use to Enhance' : ' · New!'}</span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        {shown < heroes.length ? <Button color="dark" onClick={() => setShown(heroes.length)}>Skip ▶▶</Button> : (
          <>
            <Button color="purple" onClick={onDone}>Continue</Button>
            <Button color="blue" onClick={onHeroes}>Go to Heroes</Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Free summon coupons: Common heroes only, one coupon per summon, each used once (the server owns the count). */
function CouponPanel({ onReveal }) {
  const { player, accept, notify } = usePlayer();
  const { left, total } = player.coupons;
  const [busy, setBusy] = useState(false);
  const lock = useRef(false); // blocks a 2nd click before the first answer arrives
  const requestId = useRef(null); // reused only after a network failure, so a retry cannot use a 2nd coupon

  const use = async () => {
    if (lock.current || left < 1) return;
    lock.current = true;
    setBusy(true);
    requestId.current ??= randomId('q', 16);
    try {
      const data = accept(await api.couponSummon(requestId.current));
      requestId.current = null;
      onReveal(data.heroes);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 0)) requestId.current = null;
      notify(err.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const noHeroes = player.heroes.length === 0;
  return (
    <div className={`w-full max-w-md px-panel p-3 flex items-center gap-3 ${left > 0 && noHeroes ? 'animate-glow' : ''}`} style={{ '--glow': '#34d399', borderColor: left > 0 ? '#34d399' : undefined }}>
      <div className="text-3xl" aria-hidden="true">🎟️</div>
      <div className="flex-1 min-w-0">
        <div className="font-pixel text-sm text-emerald-300">FREE SUMMON COUPONS</div>
        <div className="text-xs text-slate-300">
          {left > 0 ? (noHeroes ? 'Use a coupon to get your first hero!' : 'Each coupon summons 1 Common hero.') : 'All coupons used. Summon with Gold or coins below.'}
        </div>
      </div>
      <div className="flex flex-col items-center gap-1">
        <div className="font-pixel text-lg" aria-live="polite" data-testid="coupons-left"><span className={left ? 'text-emerald-300' : 'text-slate-500'}>{left}</span><span className="text-slate-500 text-xs"> / {total} left</span></div>
        <Button color="green" size="sm" disabled={busy || left < 1} onClick={use}>{busy ? 'Summoning...' : 'Use 1 Coupon'}</Button>
      </div>
    </div>
  );
}

const fmt = (v, d = 6) => (v === null || v === undefined ? '—' : String(Number(Number(v).toFixed(d))));
const shortHash = (h) => `${h.slice(0, 10)}...${h.slice(-6)}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Summon with the connected chain's coin. Shows chain, coin, price and balance, asks to confirm, re-checks wallet / network /
 * balance, sends one transfer to the game address, then waits for the SERVER to verify it on the chain before any hero is given.
 */
function CoinPanel({ onReveal }) {
  const w = useWallet();
  const { player, accept, notify } = usePlayer();
  const [cfg, setCfg] = useState(null);
  const [cfgError, setCfgError] = useState(false);
  const [chain, setChain] = useState(() => (w.kub.status !== 'connected' && w.sol.status === 'connected' ? 'sol' : 'kub'));
  const [confirm, setConfirm] = useState(null); // count waiting for the player's OK
  const [job, setJob] = useState(null); // { step: 'wallet' | 'chain' | 'verify', hash? }
  const [error, setError] = useState(null);
  const lock = useRef(false);
  const pendingKey = `pwd.coin.pending.${player.id}`;

  useEffect(() => {
    let live = true;
    api.coinConfig().then((c) => live && setCfg(c)).catch(() => live && setCfgError(true));
    return () => { live = false; };
  }, []);

  const info = cfg?.chains?.[chain];
  const wallet = chain === 'kub' ? w.kub : w.sol;
  const connected = wallet.status === 'connected';
  const wrongChain = chain === 'kub' && connected && !w.kubReady;
  const price = info?.price ? Number(info.price) : null;
  const balance = wallet.balance === null || wallet.balance === undefined ? null : Number(wallet.balance);
  const linkedHere = chain === 'kub' && connected && w.linked.kub?.address?.toLowerCase() === wallet.address?.toLowerCase();
  const smartAccount = chain === 'kub' && wallet.name === 'KUB Wallet';
  const busy = Boolean(job);

  // First reason that blocks a coin summon. The server checks everything again before it gives a hero.
  let block = null;
  if (cfgError) block = { text: 'Could not load coin prices. Try again later.' };
  else if (!cfg) block = { text: 'Loading prices...' };
  else if (chain === 'sol') block = { text: 'Solana payments are not available yet. Use KUB for now.' };
  else if (!connected) block = { text: 'Connect a KUB Chain wallet to summon with coins.', action: ['Connect Wallet', () => w.openWallet({ focus: 'kub', reason: 'Connect a wallet to summon with coins' })] };
  else if (wrongChain) block = { text: `Wrong network. Switch to ${info.name}.`, action: [`Switch to ${info.name}`, w.switchKub] };
  else if (price === null) block = { text: `${info.name} has no summon price yet.` };
  else if (!info.ready) block = { text: 'Coin summon opens soon: the game payment address is not set up yet. Nothing is charged.' };
  else if (smartAccount) block = { text: 'KUB Wallet pays through a smart account, which needs a payment contract (not built yet). Connect MetaMask, OKX or Rabby to pay.' };
  else if (w.linked.kub && !linkedHere) block = { text: 'This game account is already attached to another KUB wallet. Sign in with that wallet to use its account.' };
  else if (!linkedHere) block = { text: 'Attach this wallet to your current game account first, so your payment can be matched to you.', action: ['Attach wallet to account', () => w.attachWalletToAccount('kub')] };
  else if (wallet.balanceLoading || balance === null) block = { text: 'Checking your balance...' };
  else if (balance < price) block = { text: `Not enough ${info.symbol}. You need ${fmt(price)} ${info.symbol}.` };

  const finish = async (hash, count) => {
    setJob({ step: 'verify', hash });
    for (let i = 0; i < 25; i += 1) {
      try {
        const data = accept(await api.coinSummon('kub', count, hash));
        localStorage.removeItem(pendingKey);
        setJob(null);
        onReveal(data.heroes);
        return;
      } catch (err) {
        const retry = err instanceof ApiError && (err.code === 'TX_PENDING' || err.status === 0 || err.code === 'CHAIN_UNAVAILABLE');
        if (!retry) {
          localStorage.removeItem(pendingKey);
          setJob(null);
          setError(`${err.message} (payment ${shortHash(hash)})`);
          return;
        }
        await wait(3000);
      }
    }
    setJob(null);
    setError(`The payment ${shortHash(hash)} is still not confirmed. It is saved: reopen the Shop in a minute and it will finish by itself.`);
  };

  // A payment sent earlier (page closed or reloaded while waiting): finish it, never lose it.
  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(pendingKey)); } catch { /* none */ }
    if (saved?.hash && !lock.current) {
      lock.current = true;
      setError(null);
      finish(saved.hash, saved.count).finally(() => { lock.current = false; });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pay = async (count) => {
    if (lock.current || block) return;
    lock.current = true;
    setConfirm(null);
    setError(null);
    try {
      // Re-check right before sending: balance from the chain, network and linked wallet from the wallet itself.
      const total = parseEther(info.price) * BigInt(count);
      const fresh = await getKubBalance(wallet.address);
      if (fresh < total) throw new Error(`Not enough ${info.symbol}. You need ${fmt(Number(info.price) * count)} ${info.symbol}.`);
      if (!w.kubReady || !linkedHere) throw new Error('Your wallet changed. Check the network and the linked wallet, then try again.');
      setJob({ step: 'wallet' });
      let hash = null;
      await w.sendKub({ to: info.treasury, value: total, label: `Hero summon x${count}`, onHash: (h) => {
        hash = h;
        localStorage.setItem(pendingKey, JSON.stringify({ hash: h, count }));
        setJob({ step: 'chain', hash: h });
      } });
      await finish(hash, count);
    } catch (err) {
      setJob(null);
      // Nothing was sent when the wallet says no: say it plainly.
      const msg = err?.code === 4001 || /rejected|denied/i.test(err?.message ?? '') ? 'You cancelled the payment in your wallet. Nothing was charged.' : (err?.shortMessage ?? err?.message ?? 'The payment failed. Nothing was credited.');
      setError(msg);
      if (!localStorage.getItem(pendingKey)) notify(msg);
    } finally {
      lock.current = false;
    }
  };

  const costFor = (count) => (price === null ? null : price * count);
  const stepText = { wallet: 'Confirm the payment in your wallet...', chain: 'Waiting for the transaction to confirm...', verify: 'Verifying your payment...' };

  return (
    <div className="w-full max-w-md px-panel p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="font-pixel text-sm text-sky-300">SUMMON WITH COINS</span>
        <div className="flex gap-1" role="tablist" aria-label="Chain">
          {[['kub', 'KUB Chain'], ['sol', 'Solana']].map(([id, label]) => (
            <Button key={id} size="sm" color={chain === id ? 'blue' : 'dark'} disabled={busy} onClick={() => { setChain(id); setConfirm(null); setError(null); }}>{label}</Button>
          ))}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-slate-400">Chain</dt><dd className="text-right">{info?.name ?? '—'}</dd>
        <dt className="text-slate-400">Pay with</dt><dd className="text-right font-pixel">{info?.symbol ?? '—'}</dd>
        <dt className="text-slate-400">Price per summon</dt><dd className="text-right font-pixel">{price === null ? 'Not set' : `${fmt(price)} ${info.symbol}`}</dd>
        <dt className="text-slate-400">Your balance</dt><dd className="text-right font-pixel">{connected ? (balance === null ? '...' : `${fmt(balance)} ${info?.symbol ?? ''}`) : 'Not connected'}</dd>
      </dl>

      {block && !busy && (
        <div className="flex items-center justify-between gap-2 text-xs text-amber-200 bg-black/30 border border-line p-2" role="status">
          <span>{block.text}</span>
          {block.action && <Button size="sm" color="gold" onClick={block.action[1]}>{block.action[0]}</Button>}
        </div>
      )}

      {job && (
        <div className="text-xs text-sky-200 bg-black/30 border border-sky-700 p-2 flex flex-col gap-1" role="status" aria-live="polite">
          <span className="animate-pulse">⏳ {stepText[job.step]}</span>
          {job.hash && <a className="underline text-sky-300 break-all" href={kubTxUrl(w.net, job.hash)} target="_blank" rel="noreferrer">Transaction {shortHash(job.hash)} ↗</a>}
          <span className="text-slate-400">Please keep this page open. Heroes are given only after the payment is verified.</span>
        </div>
      )}
      {error && !job && <div className="text-xs text-rose-200 bg-rose-950/60 border border-rose-700 p-2" role="alert">{error}</div>}

      {confirm && !busy && (
        <div className="text-xs bg-black/40 border-2 border-amber-400 p-2 flex flex-col gap-1" role="dialog" aria-label="Confirm payment">
          <div className="font-pixel text-amber-300">CONFIRM PAYMENT</div>
          <div>Pay <b>{fmt(costFor(confirm))} {info.symbol}</b> on <b>{info.name}</b> for {confirm} summon{confirm > 1 ? 's' : ''}.</div>
          <div className="text-slate-400">Your balance: {fmt(balance)} {info.symbol} · To: {shortHash(info.treasury)}</div>
          <div className="flex gap-2 mt-1">
            <Button size="sm" color="green" onClick={() => pay(confirm)}>Confirm &amp; Pay</Button>
            <Button size="sm" color="dark" onClick={() => setConfirm(null)}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {[1, 10].map((count) => {
          const short = price !== null && balance !== null && balance < price * count;
          return (
            <Button key={count} color="blue" disabled={busy || Boolean(block) || short} title={block?.text ?? (short ? `Not enough ${info?.symbol}` : undefined)} onClick={() => { setError(null); setConfirm(count); }}>
              <span className="flex flex-col items-center"><span>Summon {count}</span><span className="text-xs">{price === null ? '—' : `${fmt(costFor(count))} ${info?.symbol ?? ''}`}</span></span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

/** Shop (UI 9): free coupons, Gold, and coins (coins open once payments can be verified). Every summoned hero is an NFT. */
export default function ShopWindow({ open }) {
  const { player, act } = usePlayer();
  const [reveal, setReveal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('standard');

  const pull = async (count) => {
    setBusy(true);
    const data = await act(() => api.summon(count));
    setBusy(false);
    if (data) setReveal(data.heroes);
  };
  const short = player.gold < SUMMON_COST[1];

  return (
    <div className="h-full flex gap-3 p-3">
      <Panel className="w-40 shrink-0 p-2 flex flex-col gap-1.5">
        {[['standard', 'Standard'], ['event', 'Event 🔥'], ['rateup', 'Rate-Up']].map(([id, label]) => (
          <Button key={id} size="sm" color={banner === id ? 'purple' : 'dark'} disabled={id !== 'standard'} title={id !== 'standard' ? 'Coming soon' : ''} onClick={() => setBanner(id)}>▸ {label}</Button>
        ))}
      </Panel>
      <Panel className="flex-1 min-h-0 p-4 flex flex-col items-center gap-3 relative overflow-y-auto" style={{ background: 'radial-gradient(circle at 50% 40%, #6d28d9aa, #17142a 70%)' }}>
        <CouponPanel onReveal={setReveal} />
        <div className="flex -space-x-4">
          {['void_empress', 'phoenix_saint', 'eclipse_reaper'].map((id, i) => <img key={id} src={heroImage(id)} alt="" className="pixelated w-16 h-16 animate-bob" style={{ animationDelay: `${i * 0.3}s` }} />)}
        </div>
        <div className="text-center">
          <div className="font-pixel text-2xl text-violet-200 drop-shadow-[2px_2px_0_#000]">HERO SUMMON</div>
          <div className="text-sm text-slate-300">Epic+ heroes are NFTs and can be traded · higher enhance = more value</div>
        </div>
        <div className="w-72">
          <div className="flex justify-between text-xs mb-1"><span>{PITY_LIMIT - player.pity} pulls until guaranteed Epic+</span><span className="font-pixel">{player.pity}/{PITY_LIMIT}</span></div>
          <Bar value={player.pity} max={PITY_LIMIT} color="#c084fc" />
        </div>
        {GOLD_SUMMON_ENABLED ? (
          <>
        <div className="grid grid-cols-2 gap-3">
          <Button color="purple" size="lg" disabled={busy || player.gold < SUMMON_COST[1]} onClick={() => pull(1)}><span className="flex flex-col items-center"><span>Summon 1</span><span className="flex items-center gap-1 text-sm"><PixelIcon name="gold" size={14} />{SUMMON_COST[1].toLocaleString()}</span></span></Button>
          <Button color="purple" size="lg" disabled={busy || player.gold < SUMMON_COST[10]} onClick={() => pull(10)}><span className="flex flex-col items-center"><span>Summon 10</span><span className="flex items-center gap-1 text-sm"><PixelIcon name="gold" size={14} />{SUMMON_COST[10].toLocaleString()}</span></span></Button>
        </div>
        {player.gold < SUMMON_COST[10] && <Button size="sm" color="gold" onClick={() => open('market', { tab: 'topup' })}>{short ? 'Not enough Gold — ' : ''}Top Up Gold</Button>}
          </>
        ) : (
          <p className="text-xs text-slate-300 text-center">Summons use your free coupons or coins for now. Gold summon is switched off.</p>
        )}
        <p className="text-[11px] text-slate-400">Summon 10 guarantees at least 1 Rare+ · Duplicates → use to enhance at the Blacksmith</p>
        <CoinPanel onReveal={setReveal} />
      </Panel>
      <Panel className="w-56 shrink-0 p-3">
        <div className="font-pixel text-sm text-violet-300 mb-2">Drop Rates</div>
        {summonRateTable().map(({ rarity, rate }) => (
          <div key={rarity} className="flex justify-between text-sm py-1 border-b border-line/50">
            <span style={{ color: RARITY_COLOR[rarity] }}>{RARITY_LABEL[rarity]}</span>
            <span className="font-pixel text-xs">{(rate * 100).toFixed(1)}%</span>
          </div>
        ))}
        <p className="text-[11px] text-slate-500 mt-3">Coupons: Common only · Gold / coins use these rates · {PITY_LIMIT} pulls without an Epic+ guarantees one on the next pull</p>
      </Panel>
      {reveal && <SummonReveal heroes={reveal} onDone={() => setReveal(null)} onAgain={() => { setReveal(null); }} onHeroes={() => { setReveal(null); open('heroes'); }} />}
    </div>
  );
}
