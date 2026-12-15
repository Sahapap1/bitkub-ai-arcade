import { useEffect, useState } from 'react';
import { KUB_NETWORKS, kubAddressUrl, kubTxUrl, solAddressUrl } from '@pwd/shared/chains';
import { Button, Modal } from '../../components/ui.jsx';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { useWallet, shortAddr } from '../../state/WalletContext.jsx';
import { KUB_WALLET_RDNS } from '../../services/wallet/kub.js';

export function KubIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#0f9d58" stroke="#065f46" strokeWidth="2" />
      <text x="16" y="21" textAnchor="middle" fontFamily="Silkscreen, sans-serif" fontSize="11" fill="#fff">KUB</text>
    </svg>
  );
}

export function SolIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="solg" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#9945ff" />
          <stop offset="1" stopColor="#14f195" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#111" stroke="#3b3463" strokeWidth="2" />
      {[9, 15, 21].map((y, i) => (
        <path key={y} d={i === 1 ? `M8 ${y} h13 l3 3 h-13 z` : `M11 ${y} h13 l-3 3 h-13 z`} fill="url(#solg)" />
      ))}
    </svg>
  );
}

const STATUS = {
  connected: { label: 'เชื่อมแล้ว', cls: 'text-emerald-300 border-emerald-500' },
  connecting: { label: 'กำลังเชื่อม...', cls: 'text-amber-300 border-amber-400 animate-pulse' },
  disconnected: { label: 'ยังไม่เชื่อม', cls: 'text-slate-400 border-slate-600' },
};

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-2 min-h-7">
      <span className="text-slate-400 text-xs shrink-0">{label}</span>
      <div className="flex items-center gap-1.5 min-w-0 text-right">{children}</div>
    </div>
  );
}

function AddressRow({ address, href }) {
  const { notify } = usePlayer();
  const copy = async () => {
    try { await navigator.clipboard.writeText(address); notify('คัดลอกที่อยู่แล้ว', 'ok'); } catch { notify('คัดลอกไม่ได้'); }
  };
  return (
    <Row label="ที่อยู่">
      <span className="font-pixel text-xs text-white" title={address}>{shortAddr(address)}</span>
      <Button size="sm" color="dark" onClick={copy} title="คัดลอกที่อยู่">COPY</Button>
      <a href={href} target="_blank" rel="noreferrer" className="px-btn bg-panel-2 text-slate-200 px-2 py-1 text-[11px] uppercase" title="ดูใน Explorer">VIEW ↗</a>
    </Row>
  );
}

function BalanceRow({ value, symbol, loading, onRefresh }) {
  const shown = value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: 4 });
  return (
    <Row label="ยอดคงเหลือ">
      <span className="font-pixel text-sm text-amber-300">{loading ? '...' : `${shown} ${symbol}`}</span>
      <Button size="sm" color="dark" onClick={onRefresh} disabled={loading} title="รีเฟรชยอด">↻</Button>
    </Row>
  );
}

/** Attach a wallet to the currently authenticated game account; attached wallets cannot be replaced here. */
function AccountWalletRow({ chain, address, linked, busy, onAttach, loggedIn }) {
  if (!loggedIn) return <p className="text-[11px] text-slate-400">เข้าเกมด้วยบัญชีเดิมก่อน จึงจะผูก Wallet กับบัญชีนั้นได้</p>;
  const mine = linked && address && (chain === 'kub' ? linked.address === address.toLowerCase() : linked.address === address);
  if (mine) {
    return (
      <Row label="บัญชีเกม">
        <span className="text-xs text-emerald-300">✓ Wallet นี้ใช้เข้าสู่บัญชีนี้ได้</span>
      </Row>
    );
  }
  if (linked) {
    return (
      <div className="flex flex-col gap-1">
        <Row label="บัญชีเกม">
          <span className="text-xs text-amber-300">บัญชีนี้มี Wallet {shortAddr(linked.address)} แล้ว</span>
        </Row>
        {address && <p className="text-[11px] text-slate-400">หากต้องการเข้าบัญชีที่ผูกกับ Wallet ปัจจุบัน ให้ออกจากระบบแล้วใช้ “Sign in with this wallet”</p>}
      </div>
    );
  }
  if (!address) return <Row label="บัญชีเกม"><span className="text-xs text-slate-400">ยังไม่ได้ผูก</span></Row>;
  return (
    <div className="flex flex-col gap-1">
      <Row label="บัญชีเกม">
        <span className="text-xs text-slate-400">ยังไม่ได้ผูก</span>
        <Button size="sm" color="green" disabled={busy} onClick={onAttach}>{busy ? 'รอลายเซ็น...' : 'ผูกกับบัญชีนี้'}</Button>
      </Row>
      <p className="text-[11px] text-slate-500">ต้องล็อกอินบัญชีเกมเดิมก่อน จากนั้นเซ็นข้อความฟรีเพื่อใช้ Wallet นี้กู้บัญชีได้ ไม่มีธุรกรรม</p>
    </div>
  );
}

const TX_LABEL = { signing: 'รอยืนยันใน Wallet...', pending: 'รอบล็อกยืนยัน...', success: 'สำเร็จ', failed: 'ไม่สำเร็จ' };

function TxList({ txs, net }) {
  if (!txs.length) return null;
  return (
    <div className="flex flex-col gap-1 border-t-2 border-line pt-2">
      <span className="text-xs text-slate-400">ธุรกรรมล่าสุด</span>
      {txs.map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate">{t.label}</span>
          <span className={t.status === 'success' ? 'text-emerald-300' : t.status === 'failed' ? 'text-rose-300' : 'text-amber-300 animate-pulse'}>
            {t.error ?? TX_LABEL[t.status]}
          </span>
          {t.hash && <a className="text-sky-300 underline font-pixel" href={kubTxUrl(net, t.hash)} target="_blank" rel="noreferrer">{shortAddr(t.hash)}</a>}
        </div>
      ))}
    </div>
  );
}

function Section({ icon, title, provider, state, focus, children }) {
  const st = STATUS[state.status];
  return (
    <section className={`flex-1 min-w-0 flex flex-col gap-2 p-3 bg-panel border-2 ${focus ? 'border-amber-300' : 'border-line'}`}>
      <header className="flex items-center gap-2">
        {icon}
        <div className="flex-1 min-w-0 leading-tight">
          <div className="font-pixel text-sm text-white">{title}</div>
          <div className="text-[11px] text-slate-400">{provider}</div>
        </div>
        <span className={`font-pixel text-[10px] px-1.5 py-0.5 border-2 ${st.cls}`}>{st.label}</span>
      </header>
      {children}
      {state.error && <p role="alert" className="text-xs text-rose-300">{state.error}</p>}
      {state.notice && <p className="text-[11px] text-slate-400">{state.notice}</p>}
    </section>
  );
}

// Multi-wallet Connect kit (docs/ai-arcade.md): known browser wallets by EIP-6963 rdns, in the kit's order.
const KNOWN = [
  { name: 'OKX Wallet', rdns: ['com.okex.wallet'], install: 'https://www.okx.com/web3' },
  { name: 'Rabby', rdns: ['io.rabby'], install: 'https://rabby.io' },
  { name: 'MetaMask', rdns: ['io.metamask', 'io.metamask.flask'], install: 'https://metamask.io/download/' },
];
const KNOWN_RDNS = new Set(KNOWN.flatMap((k) => k.rdns));
// Unknown wallets may announce a famous name or a huge icon: never show those as-is (kit "Gotchas").
const IMPOSTOR = /metamask|okx|rabby|kub|walletconnect|privy|phantom/i;
const safeIcon = (icon) => (typeof icon === 'string' && icon.startsWith('data:image/') && icon.length <= 100_000 ? icon : null);

function WalletOption({ icon, label, hint, onClick, disabled, href }) {
  const body = (
    <span className="flex items-center gap-2 w-full">
      {icon ? <img src={icon} alt="" className="w-5 h-5 shrink-0" /> : <span className="w-5 h-5 shrink-0 bg-black/40 border border-line" />}
      <span className="flex-1 text-left normal-case">{label}</span>
      {hint && <span className="text-[10px] text-slate-400 normal-case">{hint}</span>}
    </span>
  );
  if (href) return <a href={href} target="_blank" rel="noreferrer" className="px-btn bg-panel-2/60 text-slate-400 px-2 py-1 text-[11px]">{body}</a>;
  return <Button color="dark" size="sm" disabled={disabled} onClick={onClick}>{body}</Button>;
}

function OtherWallets({ others, pending }) {
  const w = useWallet();
  const connect = (d, name) => w.connectKub({ via: 'injected', rdns: d.info.rdns, name });
  const known = KNOWN.map((k) => ({ ...k, found: others.find((d) => k.rdns.includes(d.info.rdns)) }));
  const unknown = others.filter((d) => !KNOWN_RDNS.has(d.info.rdns));
  return (
    <div className="flex flex-col gap-1 border-t-2 border-line pt-2">
      <span className="text-xs text-slate-400">หรือเลือก Wallet อื่น</span>
      {known.map((k) => (k.found ? (
        <WalletOption key={k.name} icon={safeIcon(k.found.info.icon)} label={k.name} hint="พบในเบราว์เซอร์" disabled={pending} onClick={() => connect(k.found, k.name)} />
      ) : (
        <WalletOption key={k.name} label={k.name} hint="ติดตั้ง ↗" href={k.install} />
      )))}
      {unknown.map((d) => {
        const name = IMPOSTOR.test(d.info.name ?? '') ? 'Browser wallet' : String(d.info.name ?? 'Browser wallet').slice(0, 24);
        return <WalletOption key={d.info.rdns} icon={safeIcon(d.info.icon)} label={name} hint="พบในเบราว์เซอร์" disabled={pending} onClick={() => connect(d, name)} />;
      })}
      {w.wcEnabled && (
        <WalletOption label="WalletConnect" hint="สแกน QR ด้วยแอปในมือถือ" disabled={pending} onClick={() => w.connectKub({ via: 'wc' })} />
      )}
      {w.privyEnabled && (
        <WalletOption label="Google / Email" hint="สร้าง Wallet ให้ทันที" disabled={pending} onClick={() => w.connectKub({ via: 'privy' })} />
      )}
    </div>
  );
}

function QrIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges" fill="currentColor">
      <path d="M1 1h6v6H1zM2 2v4h4V2zM9 1h6v6H9zm1 1v4h4V2zM1 9h6v6H1zm1 1v4h4v-4z" />
      <path d="M3 3h2v2H3zM11 3h2v2h-2zM3 11h2v2H3zM9 9h2v2H9zM11 11h2v2h-2zM13 9h2v2h-2zM9 13h2v2H9zM13 13h2v2h-2z" />
    </svg>
  );
}

function KubSection({ focus }) {
  const { player } = usePlayer();
  const w = useWallet();
  const { kub, net } = w;
  const pending = kub.status === 'connecting';
  const kubInjected = w.injected.find((d) => d.info.rdns === KUB_WALLET_RDNS);
  const others = w.injected.filter((d) => d.info.rdns !== KUB_WALLET_RDNS);
  const current = Object.values(KUB_NETWORKS).find((n) => n.id === kub.chainId);
  const wrong = kub.status === 'connected' && kub.chainId !== net.id;
  const [qr, setQr] = useState(false); // which button started the pending connect
  const connectInjected = () => { setQr(false); w.connectKub({ via: 'injected', rdns: KUB_WALLET_RDNS }); };
  const connectQr = () => { setQr(true); w.connectKub({ via: 'wc', kubWallet: true }); };
  // KUB Wallet over WalletConnect is mainnet only (Builder Hub kit).
  const qrPossible = net.key === 'mainnet';

  return (
    <Section icon={<KubIcon />} title="KUB Chain" provider={kub.name ?? 'KUB Wallet'} state={kub} focus={focus}>
      {kub.status === 'connected' ? (
        <>
          <AddressRow address={kub.address} href={kubAddressUrl(net, kub.address)} />
          <BalanceRow value={kub.balance} symbol={net.symbol} loading={kub.balanceLoading} onRefresh={w.refreshKub} />
          <Row label="เครือข่าย">
            <span className={`text-xs ${wrong ? 'text-rose-300' : 'text-emerald-300'}`}>{current?.name ?? 'เครือข่ายอื่น'}</span>
          </Row>
          {wrong && (
            <div className="flex flex-col gap-1 p-2 bg-rose-950/60 border-2 border-rose-700">
              <span className="text-xs text-rose-200">เครือข่ายไม่ถูกต้อง เกมนี้ใช้ {net.name}</span>
              <Button size="sm" color="red" onClick={w.switchKub}>เปลี่ยนเป็น {net.name}</Button>
            </div>
          )}
          <AccountWalletRow chain="kub" address={kub.address} linked={w.linked.kub} busy={w.linking === 'kub'} loggedIn={Boolean(player)}
            onAttach={() => w.attachWalletToAccount('kub')} />
          <TxList txs={w.txs.filter((t) => t.chain === 'kub')} net={net} />
          <Button color="dark" size="sm" onClick={w.disconnectKub}>Disconnect</Button>
        </>
      ) : (
        <>
          {kubInjected && (
            <Button color="green" disabled={pending} onClick={connectInjected}>
              <span className="inline-flex items-center gap-2">
                {safeIcon(kubInjected.info.icon) && <img src={safeIcon(kubInjected.info.icon)} alt="" className="w-5 h-5" />}
                {pending && !qr ? 'กำลังเชื่อม...' : 'Connect KUB Wallet'}
              </span>
            </Button>
          )}
          {/* WalletConnect v2: QR from any browser to the KUB Wallet phone app (KUB Wallet docs). */}
          {qrPossible && !w.kubWalletOnly && (
            <Button color={kubInjected ? 'dark' : 'green'} size={kubInjected ? 'sm' : undefined} disabled={pending} onClick={connectQr}>
              <span className="inline-flex items-center gap-2">
                <QrIcon />
                {pending && qr ? 'สแกน QR ในแอป KUB Wallet...' : kubInjected ? 'หรือสแกน QR ด้วยแอปในมือถือ' : 'Connect KUB Wallet (สแกน QR)'}
              </span>
            </Button>
          )}
          {net.key === 'testnet' && <p className="text-[11px] text-slate-500">KUB Wallet ยังไม่รองรับ Testnet ใช้ MetaMask แทน</p>}
          {!w.kubWalletOnly && <OtherWallets others={others} pending={pending} />}
          <Row label="เครือข่าย"><span className="text-xs text-slate-300">{net.name}</span></Row>
          {w.linked.kub && <Row label="ผูกไว้กับบัญชี"><span className="font-pixel text-xs">{shortAddr(w.linked.kub.address)}</span></Row>}
        </>
      )}
    </Section>
  );
}

function SolSection({ focus }) {
  const { player } = usePlayer();
  const w = useWallet();
  const { sol, cluster } = w;
  const pending = sol.status === 'connecting';
  const hasPhantom = w.hasPhantom();

  return (
    <Section icon={<SolIcon />} title="Solana" provider="Phantom" state={sol} focus={focus}>
      {sol.status === 'connected' ? (
        <>
          <AddressRow address={sol.address} href={solAddressUrl(cluster, sol.address)} />
          <BalanceRow value={sol.balance} symbol="SOL" loading={sol.balanceLoading} onRefresh={w.refreshSol} />
          <Row label="เครือข่าย"><span className="text-xs text-emerald-300">{cluster.name}</span></Row>
          {cluster.key === 'devnet' && <p className="text-[11px] text-slate-500">เกมใช้ Devnet: ใน Phantom ให้เปิด Testnet Mode แล้วเลือก Devnet</p>}
          <AccountWalletRow chain="sol" address={sol.address} linked={w.linked.sol} busy={w.linking === 'sol'} loggedIn={Boolean(player)}
            onAttach={() => w.attachWalletToAccount('sol')} />
          <Button color="dark" size="sm" onClick={w.disconnectSol}>Disconnect</Button>
        </>
      ) : (
        <>
          {hasPhantom ? (
            <Button color="purple" disabled={pending} onClick={w.connectSol}>{pending ? 'กำลังเชื่อม...' : 'Connect Phantom'}</Button>
          ) : (
            <>
              <p className="text-xs text-slate-400">ไม่พบ Phantom ในเบราว์เซอร์นี้</p>
              <a href="https://phantom.com/download" target="_blank" rel="noreferrer" className="px-btn bg-violet-600 text-white px-4 py-2 text-sm uppercase text-center">ติดตั้ง Phantom ↗</a>
            </>
          )}
          <Row label="เครือข่าย"><span className="text-xs text-slate-300">{cluster.name}</span></Row>
          {w.linked.sol && <Row label="ผูกไว้กับบัญชี"><span className="font-pixel text-xs">{shortAddr(w.linked.sol.address)}</span></Row>}
        </>
      )}
    </Section>
  );
}

/** The wallet window: KUB and Solana side by side (stacked on small screens). */
export default function WalletModal() {
  const w = useWallet();
  const open = Boolean(w.modal);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') w.closeWallet(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, w]);
  return (
    <Modal open={open} onClose={w.closeWallet} title="WALLETS" className="w-full max-w-3xl">
      {w.modal?.reason && (
        <p className="mb-3 p-2 text-sm bg-amber-950/60 border-2 border-amber-600 text-amber-200">{w.modal.reason}</p>
      )}
      <div className="flex flex-col md:flex-row gap-3">
        <KubSection focus={w.modal?.focus === 'kub'} />
        <SolSection focus={w.modal?.focus === 'sol'} />
      </div>
      <p className="mt-3 text-[11px] text-slate-500">เชื่อม Wallet เพื่อใช้งานได้ตามปกติ และเซ็นข้อความเพื่อผูกกับบัญชีเกมปัจจุบัน เกมไม่เคยขอ Seed phrase หรือ Private key</p>
      <div className="flex justify-end mt-3"><Button color="dark" onClick={w.closeWallet}>ปิด</Button></div>
    </Modal>
  );
}
