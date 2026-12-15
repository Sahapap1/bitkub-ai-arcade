import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL, NFT_RARITIES, MARKET_FEE_PCT, MARKET_MIN_PRICE, MARKET_MAX_PRICE, MARKET_MAX_LISTINGS, MARKET_KUB_MIN, MARKET_KUB_MAX } from '@pwd/shared/constants';
import { kubToWei } from '@pwd/shared/utils';
import { kubTxUrl } from '@pwd/shared/chains';
import { getHeroDef } from '@pwd/game-rules';
import { api, ApiError } from '../../services/api.js';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { useWallet } from '../../state/WalletContext.jsx';
import { getKubBalance } from '../../services/wallet/kub.js';
import { Button, Confirm, HeroPortrait, PixelIcon } from '../../components/ui.jsx';

const fmt = (n) => Number(n).toLocaleString();
const SUBS = [['buy', 'Buy'], ['sell', 'My Listings'], ['history', 'History']];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '');

const Gold = ({ value, className = '' }) => (
  <span className={`inline-flex items-center gap-1 font-pixel ${className}`}><PixelIcon name="gold" size={14} />{fmt(value)}</span>
);
/** A price in either currency. */
const Price = ({ l, className = 'text-xs text-amber-300' }) => (l.currency === 'kub'
  ? <span className={`font-pixel ${className}`} style={{ color: '#38bdf8' }}>{l.priceKub} KUB</span>
  : <Gold value={l.price} className={className} />);

function ListingCard({ l, action }) {
  return (
    <div className="px-panel p-2 flex items-center gap-2 text-left" style={{ borderColor: RARITY_COLOR[l.rarity] }}>
      <HeroPortrait heroId={l.heroId} size={56} plus={l.plus} level={l.level} />
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-xs truncate" style={{ color: RARITY_COLOR[l.rarity] }}>{l.name}</span>
        <span className="text-[10px] text-slate-400">{RARITY_LABEL[l.rarity]} · Power {fmt(l.power)}</span>
        <span className="text-[10px] text-slate-500 truncate">by {l.mine ? 'you' : l.sellerName}</span>
        <Price l={l} />
        {l.reserved && <span className="text-[10px] text-orange-300">{l.reservedByMe ? 'Held for you' : 'A buyer is paying…'}</span>}
      </div>
      {action}
    </div>
  );
}

export default function HeroMarket({ arg }) {
  const { player, act, notify, accept } = usePlayer();
  const w = useWallet();
  const [sub, setSub] = useState(arg?.uid ? 'sell' : 'buy');
  const [rarity, setRarity] = useState('');
  const [sort, setSort] = useState('price');
  const [browse, setBrowse] = useState(null);
  const [mine, setMine] = useState([]);
  const [loadErr, setLoadErr] = useState(null);
  const [confirm, setConfirm] = useState(null); // Gold listing about to be bought
  const [kubConfirm, setKubConfirm] = useState(null); // KUB listing about to be paid
  const [job, setJob] = useState(null); // KUB payment in progress: { step, hash? }
  const [kubError, setKubError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(arg?.uid ?? null);
  const [currency, setCurrency] = useState('gold');
  const [price, setPrice] = useState('');
  const lock = useRef(false);
  const pendingKey = `pwd.market.pending.${player.id}`;

  const load = useCallback(async () => {
    try {
      setLoadErr(null);
      const [b, m] = await Promise.all([api.marketBrowse(rarity, sort), api.marketMine()]);
      setBrowse(b);
      setMine(m.listings);
      accept(m);
    } catch (err) {
      setLoadErr(err.message || 'The Market is not reachable right now');
    }
  }, [rarity, sort, accept]);
  useEffect(() => { load(); }, [load]);

  const cfg = browse?.config;
  const minPrice = cfg?.minPrice ?? MARKET_MIN_PRICE;
  const maxPrice = cfg?.maxPrice ?? MARKET_MAX_PRICE;
  const fee = cfg?.feePct ?? MARKET_FEE_PCT;
  const maxListings = cfg?.maxListings ?? MARKET_MAX_LISTINGS;
  const kubMin = cfg?.kub?.min ?? MARKET_KUB_MIN;
  const kubMax = cfg?.kub?.max ?? MARKET_KUB_MAX;
  const kubReady = cfg?.kub?.ready !== false;

  const sellable = useMemo(() => player.heroes.filter((h) => h.nft && !h.sellBlock), [player.heroes]);
  const blocked = useMemo(() => player.heroes.filter((h) => h.nft && h.sellBlock), [player.heroes]);
  const active = mine.filter((l) => l.status === 'active' || l.status === 'reserved');
  const history = mine.filter((l) => l.status !== 'active' && l.status !== 'reserved');
  const hero = sellable.find((h) => h.uid === pick) ?? null;

  const isKub = currency === 'kub';
  const priceNum = Number(price);
  const goldOk = Number.isInteger(priceNum) && priceNum >= minPrice && priceNum <= maxPrice;
  const wei = isKub ? kubToWei(price.trim()) : null;
  const kubOk = wei !== null && wei >= kubToWei(kubMin) && wei <= kubToWei(kubMax);
  const priceOk = isKub ? kubOk : goldOk;
  const youGet = goldOk ? priceNum - Math.floor((priceNum * fee) / 100) : 0;
  const myKubWallet = player.wallets?.kub?.address ?? null;
  const switchCurrency = (c) => { setCurrency(c); setPrice(''); };

  const run = async (fn, after) => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await act(fn);
      if (data) after?.(data);
    } finally {
      setBusy(false);
      load();
    }
  };

  const buy = () => {
    const l = confirm;
    setConfirm(null);
    run(() => api.marketBuy(l.id), (d) => notify(`Bought ${getHeroDef(d.bought.heroId).name} for ${fmt(d.bought.price)} Gold`));
  };
  const list = () => run(
    () => (isKub ? api.marketListKub(hero.uid, price.trim()) : api.marketList(hero.uid, priceNum)),
    () => { setPick(null); setPrice(''); setSub('sell'); notify('Hero listed on the Market'); },
  );
  const cancel = (l) => run(() => api.marketCancel(l.id), () => notify(`${l.name} is back in your roster`));

  // ---------- KUB purchase: hold the hero -> pay the seller's wallet -> the server checks the chain -> hero is yours ----------
  const connected = w.kub.status === 'connected';
  const linkedHere = connected && myKubWallet && myKubWallet.toLowerCase() === w.kub.address?.toLowerCase();
  const smartAccount = w.kub.name === 'KUB Wallet';
  const kubBalance = w.kub.balance === null || w.kub.balance === undefined ? null : Number(w.kub.balance);
  const kubPrice = kubConfirm ? Number(kubConfirm.priceKub) : 0;

  let kubBlock = null;
  if (!kubReady) kubBlock = { text: 'KUB payments are not available on this server.' };
  else if (!connected) kubBlock = { text: 'Connect a KUB Chain wallet to pay.', action: ['Connect Wallet', () => w.openWallet({ focus: 'kub', reason: 'Connect a wallet to buy with KUB' })] };
  else if (!w.kubReady) kubBlock = { text: 'Wrong network. Switch to KUB Chain.', action: ['Switch network', w.switchKub] };
  else if (smartAccount) kubBlock = { text: 'KUB Wallet pays through a smart account, which needs a payment contract (not built yet). Connect MetaMask, OKX or Rabby to pay.' };
  else if (myKubWallet && !linkedHere) kubBlock = { text: 'This game account is attached to another KUB wallet. Connect that wallet to pay.' };
  else if (!linkedHere) kubBlock = { text: 'Attach this wallet to your game account first, so the payment can be matched to you.', action: ['Attach wallet to account', () => w.attachWalletToAccount('kub')] };
  else if (w.kub.balanceLoading || kubBalance === null) kubBlock = { text: 'Checking your balance…' };
  else if (kubBalance < kubPrice) kubBlock = { text: `Not enough KUB. You need ${fmt(kubPrice)} KUB.` };

  const finishKub = async (listingId, hash) => {
    setJob({ step: 'verify', hash });
    for (let i = 0; i < 25; i += 1) {
      try {
        const data = accept(await api.marketPay(listingId, hash));
        localStorage.removeItem(pendingKey);
        setJob(null);
        setKubConfirm(null);
        notify(`Bought ${getHeroDef(data.bought.heroId).name} for KUB`);
        load();
        return;
      } catch (err) {
        const retry = err instanceof ApiError && (err.code === 'TX_PENDING' || err.status === 0 || err.code === 'CHAIN_UNAVAILABLE');
        if (!retry) {
          localStorage.removeItem(pendingKey);
          setJob(null);
          setKubError(`${err.message} (payment ${short(hash)})`);
          load();
          return;
        }
        await wait(3000);
      }
    }
    setJob(null);
    setKubError(`The payment ${short(hash)} is not confirmed yet. It is saved: reopen the Market in a minute and it will finish by itself.`);
  };

  // A payment sent earlier (window closed while waiting): finish it, never lose it.
  useEffect(() => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(pendingKey)); } catch { /* none */ }
    if (saved?.hash && saved?.listingId && !lock.current) {
      lock.current = true;
      finishKub(saved.listingId, saved.hash).finally(() => { lock.current = false; });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const payKub = async () => {
    if (lock.current || kubBlock || !kubConfirm) return;
    lock.current = true;
    setKubError(null);
    const l = kubConfirm;
    let held = null;
    try {
      setJob({ step: 'reserve' });
      held = (await act(() => api.marketReserve(l.id)))?.pay ?? null; // the server holds the hero for you for a few minutes
      if (!held) { setJob(null); return; }
      const total = BigInt(held.valueWei);
      const fresh = await getKubBalance(w.kub.address);
      if (fresh < total) throw new Error('Not enough KUB in your wallet.');
      if (!w.kubReady) throw new Error('Your wallet changed network. Check it and try again.');
      setJob({ step: 'wallet' });
      let hash = null;
      await w.sendKub({ to: held.to, value: total, label: `Hero Market: ${l.name}`, onHash: (h) => {
        hash = h;
        localStorage.setItem(pendingKey, JSON.stringify({ listingId: l.id, hash: h }));
        setJob({ step: 'chain', hash: h });
      } });
      await finishKub(l.id, hash);
    } catch (err) {
      setJob(null);
      if (held && !localStorage.getItem(pendingKey)) api.marketRelease(l.id).catch(() => {}); // nothing was sent: give the hold back
      setKubError(err?.code === 4001 || /rejected|denied/i.test(err?.message ?? '') ? 'You cancelled the payment in your wallet. Nothing was charged.' : (err?.shortMessage ?? err?.message ?? 'The payment failed.'));
    } finally {
      lock.current = false;
      load();
    }
  };
  const stepText = { reserve: 'Holding the hero for you…', wallet: 'Confirm the payment in your wallet…', chain: 'Waiting for the transaction to confirm…', verify: 'Verifying your payment…' };

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="flex gap-1 flex-wrap justify-center">
        {SUBS.map(([id, t]) => (
          <Button key={id} size="sm" color={sub === id ? 'gold' : 'dark'} onClick={() => setSub(id)}>
            {t}{id === 'sell' && active.length ? ` (${active.length})` : ''}
          </Button>
        ))}
      </div>
      {loadErr && <p className="text-xs text-rose-300">{loadErr} <Button size="sm" color="dark" onClick={load}>Retry</Button></p>}
      {job && !kubConfirm && <p className="text-xs text-sky-300">{stepText[job.step]}</p>}
      {kubError && !kubConfirm && <p className="text-xs text-rose-300">{kubError}</p>}

      {sub === 'buy' && (
        <>
          <div className="flex gap-1.5 flex-wrap justify-center items-center text-[11px]">
            <Button size="sm" color={!rarity ? 'gold' : 'dark'} onClick={() => setRarity('')}>All</Button>
            {NFT_RARITIES.map((r) => <Button key={r} size="sm" color={rarity === r ? 'gold' : 'dark'} onClick={() => setRarity(r)}>{RARITY_LABEL[r]}</Button>)}
            <span className="text-slate-500">·</span>
            <Button size="sm" color={sort === 'price' ? 'blue' : 'dark'} onClick={() => setSort('price')}>Cheapest</Button>
            <Button size="sm" color={sort === 'new' ? 'blue' : 'dark'} onClick={() => setSort('new')}>Newest</Button>
          </div>
          {!browse && !loadErr && <p className="text-sm text-slate-400">Loading…</p>}
          {browse && !browse.listings.length && <p className="text-sm text-slate-500">No heroes for sale{rarity ? ` in ${RARITY_LABEL[rarity]}` : ''} right now</p>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2">
            {browse?.listings.map((l) => {
              let action;
              if (l.mine) action = <span className="text-[10px] text-slate-400">Yours</span>;
              else if (l.currency === 'kub') {
                const held = l.reserved && !l.reservedByMe;
                action = <Button size="sm" color={held ? 'gray' : 'blue'} disabled={busy || Boolean(job) || held} onClick={() => { setKubError(null); setKubConfirm(l); }}>{held ? 'Held' : 'Buy KUB'}</Button>;
              } else action = <Button size="sm" color={player.gold >= l.price ? 'green' : 'gray'} disabled={busy || player.gold < l.price} onClick={() => setConfirm(l)}>Buy</Button>;
              return <ListingCard key={l.id} l={l} action={action} />;
            })}
          </div>
          <p className="text-[11px] text-slate-500">Gold listings pay a {fee}% fee · KUB listings are paid straight to the seller's wallet · Level and enhance (+) come with the hero · Gear is not included</p>
        </>
      )}

      {sub === 'sell' && (
        <>
          <div className="text-left flex flex-col gap-1">
            <span className="text-xs text-slate-300">Active listings ({active.length}/{maxListings})</span>
            {!active.length && <p className="text-xs text-slate-500">Nothing listed yet</p>}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2">
              {active.map((l) => <ListingCard key={l.id} l={l} action={<Button size="sm" color="red" disabled={busy || l.reserved} onClick={() => cancel(l)}>{l.reserved ? 'Paying…' : 'Cancel'}</Button>} />)}
            </div>
          </div>
          <div className="text-left flex flex-col gap-2 border-t-2 border-white/10 pt-2">
            <span className="text-xs text-slate-300">List a hero (Epic and above, not in the team, never your last hero)</span>
            <div className="flex gap-1.5 flex-wrap">
              {sellable.map((h) => <HeroPortrait key={h.uid} heroId={h.heroId} size={52} plus={h.plus} level={h.level} selected={h.uid === pick} onClick={() => setPick(h.uid)} />)}
            </div>
            {!sellable.length && <p className="text-xs text-slate-500">No hero can be listed right now.{blocked.length ? ' Epic+ heroes in your team have to be taken out of it first.' : ' Summon or earn an Epic+ hero first.'}</p>}
            {hero && (
              <div className="px-panel p-2 flex flex-col gap-2 max-w-md">
                <span className="text-xs" style={{ color: RARITY_COLOR[getHeroDef(hero.heroId).rarity] }}>{getHeroDef(hero.heroId).name} · Lv{hero.level}{hero.plus ? ` +${hero.plus}` : ''}</span>
                <div className="flex gap-1 items-center text-xs text-slate-300">
                  Sell for
                  <Button size="sm" color={!isKub ? 'gold' : 'dark'} onClick={() => switchCurrency('gold')}>Gold</Button>
                  <Button size="sm" color={isKub ? 'blue' : 'dark'} onClick={() => switchCurrency('kub')}>KUB (crypto)</Button>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  Price
                  <input
                    type={isKub ? 'text' : 'number'} min={isKub ? undefined : minPrice} max={isKub ? undefined : maxPrice} step={isKub ? undefined : '1'}
                    inputMode={isKub ? 'decimal' : 'numeric'} value={price} onChange={(e) => setPrice(e.target.value)}
                    className="flex-1 bg-black/50 border-2 border-white/20 px-2 py-1 text-amber-300 font-pixel text-xs"
                    placeholder={isKub ? `${kubMin} – ${fmt(kubMax)} KUB` : `${fmt(minPrice)} – ${fmt(maxPrice)}`}
                  />
                  {isKub ? <span className="font-pixel text-sky-300">KUB</span> : <PixelIcon name="gold" size={14} />}
                </label>
                {isKub ? (
                  <>
                    <span className="text-[11px] text-slate-400">{priceOk ? <>The buyer pays <span className="text-sky-300 font-pixel">{price.trim()} KUB</span> straight to your wallet · no market fee</> : `Enter an amount from ${kubMin} to ${fmt(kubMax)} KUB`}</span>
                    {!myKubWallet && <span className="text-[11px] text-orange-300">Link your KUB wallet to your game account first: that is where buyers send the payment.</span>}
                    {myKubWallet && <span className="text-[11px] text-slate-500">Payment goes to {short(myKubWallet)} (fixed when you list)</span>}
                    {!kubReady && <span className="text-[11px] text-orange-300">KUB listings are not available on this server.</span>}
                  </>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    {priceOk ? <>Fee {fee}% · you receive <Gold value={youGet} className="text-emerald-300" /></> : `Enter a whole number from ${fmt(minPrice)} to ${fmt(maxPrice)}`}
                  </span>
                )}
                <Button color="gold" disabled={busy || !priceOk || active.length >= maxListings || (isKub && (!myKubWallet || !kubReady))} onClick={list}>{busy ? '…' : 'List on Market'}</Button>
                {active.length >= maxListings && <span className="text-[11px] text-orange-300">You reached {maxListings} listings: cancel one first</span>}
                <span className="text-[10px] text-slate-500">The hero leaves your roster while it is listed. Cancel any time to get it back.</span>
              </div>
            )}
          </div>
        </>
      )}

      {sub === 'history' && (
        <div className="text-left flex flex-col gap-1.5">
          {!history.length && <p className="text-sm text-slate-500 text-center">No trades yet</p>}
          {history.map((l) => (
            <div key={l.id} className="px-panel p-2 flex items-center gap-2 text-xs">
              <HeroPortrait heroId={l.heroId} size={40} plus={l.plus} level={l.level} />
              <span className="flex-1 truncate" style={{ color: RARITY_COLOR[l.rarity] }}>{l.name}</span>
              {l.status === 'cancelled' && <span className="text-slate-400">Cancelled</span>}
              {l.status === 'sold' && l.mine && (l.currency === 'kub'
                ? <span className="text-emerald-300">Sold · +{l.priceKub} KUB {l.txHash && <a className="underline text-sky-300" href={kubTxUrl(w.net, l.txHash)} target="_blank" rel="noreferrer">tx</a>}</span>
                : <span className="text-emerald-300">Sold · +<Gold value={l.proceeds} /></span>)}
              {l.status === 'sold' && l.bought && (l.currency === 'kub'
                ? <span className="text-sky-300">Bought · −{l.priceKub} KUB {l.txHash && <a className="underline" href={kubTxUrl(w.net, l.txHash)} target="_blank" rel="noreferrer">tx</a>}</span>
                : <span className="text-sky-300">Bought · −<Gold value={l.price} /></span>)}
            </div>
          ))}
        </div>
      )}

      <Confirm open={Boolean(confirm)} title="Buy this hero?" okLabel="Buy" okColor="green" onOk={buy} onCancel={() => setConfirm(null)}>
        {confirm && (
          <>
            <div className="flex items-center gap-3">
              <HeroPortrait heroId={confirm.heroId} size={56} plus={confirm.plus} level={confirm.level} />
              <div>
                <div style={{ color: RARITY_COLOR[confirm.rarity] }}>{confirm.name}</div>
                <div className="text-[11px] text-slate-400">{RARITY_LABEL[confirm.rarity]} · Power {fmt(confirm.power)}</div>
              </div>
            </div>
            <div>Price: <Gold value={confirm.price} className="text-amber-300" /></div>
            <div className="text-[11px] text-slate-400">You have <Gold value={player.gold} /> · after buying <Gold value={player.gold - confirm.price} /></div>
          </>
        )}
      </Confirm>

      <Confirm open={Boolean(kubConfirm)} title="Buy with KUB?" okLabel={job ? '…' : `Pay ${kubConfirm?.priceKub ?? ''} KUB`} okColor="blue"
        onOk={() => { if (!job && !kubBlock) payKub(); }} onCancel={() => { if (!job) { setKubConfirm(null); setKubError(null); } }}>
        {kubConfirm && (
          <>
            <div className="flex items-center gap-3">
              <HeroPortrait heroId={kubConfirm.heroId} size={56} plus={kubConfirm.plus} level={kubConfirm.level} />
              <div>
                <div style={{ color: RARITY_COLOR[kubConfirm.rarity] }}>{kubConfirm.name}</div>
                <div className="text-[11px] text-slate-400">{RARITY_LABEL[kubConfirm.rarity]} · Power {fmt(kubConfirm.power)}</div>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <dt className="text-slate-400">Price</dt><dd className="text-right font-pixel text-sky-300">{kubConfirm.priceKub} KUB</dd>
              <dt className="text-slate-400">Pay to</dt><dd className="text-right">the seller's wallet</dd>
              <dt className="text-slate-400">Your balance</dt><dd className="text-right font-pixel">{connected ? (kubBalance === null ? '…' : `${fmt(kubBalance)} KUB`) : 'Not connected'}</dd>
            </dl>
            <p className="text-[11px] text-slate-400">The hero is held for you for {cfg?.kub?.holdMinutes ?? 15} minutes while you pay. The network fee (gas) is extra. The hero arrives after the payment is confirmed on the chain.</p>
            {kubBlock && !job && (
              <div className="text-xs text-orange-300 flex flex-col gap-1">
                {kubBlock.text}
                {kubBlock.action && <Button size="sm" color="blue" onClick={kubBlock.action[1]}>{kubBlock.action[0]}</Button>}
              </div>
            )}
            {job && <p className="text-xs text-sky-300">{stepText[job.step]}{job.hash && <> <a className="underline" href={kubTxUrl(w.net, job.hash)} target="_blank" rel="noreferrer">{short(job.hash)}</a></>}</p>}
            {kubError && <p className="text-xs text-rose-300">{kubError}</p>}
          </>
        )}
      </Confirm>
    </div>
  );
}
