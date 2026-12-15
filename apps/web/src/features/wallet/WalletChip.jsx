import { useWallet, shortAddr } from '../../state/WalletContext.jsx';
import { KubIcon, SolIcon } from './WalletModal.jsx';

function Line({ icon, label, state, wrong, onClick }) {
  const on = state.status === 'connected';
  const text = state.status === 'connecting' ? '...' : on ? shortAddr(state.address) : 'ยังไม่เชื่อม';
  return (
    <button type="button" onClick={onClick} title={on ? `${label}: ${wrong ? 'เครือข่ายไม่ถูกต้อง' : 'เชื่อมแล้ว'}` : `เชื่อม ${label}`}
      className="flex items-center gap-1.5 leading-none hover:brightness-125">
      {icon}
      <span className={`w-1.5 h-1.5 ${on ? (wrong ? 'bg-rose-400' : 'bg-emerald-400') : 'bg-slate-600'}`} />
      <span className={`font-pixel text-[10px] ${on ? 'text-white' : 'text-slate-500'}`}>{text}</span>
    </button>
  );
}

/** Wallet status in the Top Bar: "Connect Wallet" until one is connected, then a compact line per chain. */
export default function WalletChip() {
  const w = useWallet();
  const any = w.kub.status !== 'disconnected' || w.sol.status !== 'disconnected';
  if (!any) {
    return (
      <button type="button" onClick={w.quickConnect} className="hov h-10 px-3 bg-panel border-2 border-line flex items-center gap-2 font-pixel text-xs text-emerald-300">
        <span className="flex -space-x-1"><KubIcon size={16} /><SolIcon size={16} /></span>
        Connect Wallet
      </button>
    );
  }
  return (
    <div className="h-10 px-2 bg-panel border-2 border-line flex flex-col justify-center gap-1">
      <Line icon={<KubIcon size={12} />} label="KUB" state={w.kub} wrong={w.kub.status === 'connected' && !w.kubReady}
        onClick={() => w.openWallet({ focus: 'kub' })} />
      <Line icon={<SolIcon size={12} />} label="SOL" state={w.sol} onClick={() => w.openWallet({ focus: 'sol' })} />
    </div>
  );
}
