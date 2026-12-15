import { useState } from 'react';
import { Button, Panel, PixelIcon } from '../../components/ui.jsx';
import HeroMarket from './HeroMarket.jsx';

const PACKS = [{ gold: 10000, bonus: 0 }, { gold: 55000, bonus: 10 }, { gold: 120000, bonus: 20 }, { gold: 650000, bonus: 30 }];
const TABS = [['heroes', 'Hero Market (Epic+)'], ['topup', 'Top Up Gold']];

/**
 * Market window. Hero Market: Epic+ heroes are sold between players for Gold (server-authoritative escrow, no smart contract).
 * Top Up Gold is still a preview: it needs a wallet and a payment contract (Phase 3), so nothing can be paid here.
 * The Item Market was removed at the owner's request.
 */
export default function MarketWindow({ arg }) {
  const [tab, setTab] = useState(TABS.some(([id]) => id === arg?.tab) ? arg.tab : 'heroes');

  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1 px-3 pt-2">
        {TABS.map(([id, label]) => <Button key={id} size="sm" color={tab === id ? 'gold' : 'dark'} onClick={() => setTab(id)}>{label}</Button>)}
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <Panel className="max-w-3xl w-full max-h-full overflow-auto scroll-thin p-5 flex flex-col items-center gap-4 text-center">
          {tab === 'topup' ? (
            <>
              <div className="font-pixel text-amber-300">COMING IN PHASE 3 · Wallet required</div>
              <div className="grid grid-cols-4 gap-2 w-full opacity-60">
                {PACKS.map((p) => (
                  <div key={p.gold} className="px-panel p-3 flex flex-col items-center gap-1">
                    <span className="font-pixel text-sm text-amber-300 flex items-center gap-1"><PixelIcon name="gold" size={14} />{p.gold.toLocaleString()}</span>
                    <span className="text-xs text-emerald-300 min-h-4">{p.bonus ? `+${p.bonus}%` : ''}</span>
                    <span className="text-xs text-slate-400">X crypto</span>
                  </div>
                ))}
              </div>
              <p className="text-sm text-slate-300">Pick a pack → Confirm (price + Gas) → Approve in Wallet → Gold added</p>
              <p className="text-xs text-rose-300">Gold is non-withdrawable · Payment currency is still open (❓)</p>
              <Button color="gold" disabled>Connect Wallet (not open yet)</Button>
              <p className="text-[11px] text-slate-500">UI preview only — no real payments or transactions happen here</p>
            </>
          ) : (
            <HeroMarket arg={arg} />
          )}
        </Panel>
      </div>
    </div>
  );
}
