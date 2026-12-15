import { useState } from 'react';
import { RARITY_COLOR, RARITY_LABEL, NFT_RARITIES } from '@pwd/shared/constants';
import { getHeroDef } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { Button, Panel, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';

const PACKS = [{ gold: 10000, bonus: 0 }, { gold: 55000, bonus: 10 }, { gold: 120000, bonus: 20 }, { gold: 650000, bonus: 30 }];
const TABS = [['topup', 'Top Up Gold'], ['heroes', 'Hero Market (Epic+)']];

/**
 * Market: Gold top-up and trading of Epic+ heroes (the NFTs). The Item Market was removed at the owner's request. All of it needs a
 * wallet and smart contracts (Phase 3), so this window is a preview only: no payment or transaction can happen here.
 * "My Listings" lists what the player could sell: Epic+, not in the team / not worn.
 */
export default function MarketWindow({ arg }) {
  const { player } = usePlayer();
  const [tab, setTab] = useState(TABS.some(([id]) => id === arg?.tab) ? arg.tab : 'topup');
  const [sub, setSub] = useState(arg?.uid ? 'sell' : 'buy');
  const sellHeroes = player.heroes.filter((h) => h.nft && !h.sellBlock); // not in the team, never the last hero

  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1 px-3 pt-2">
        {TABS.map(([id, label]) => <Button key={id} size="sm" color={tab === id ? 'gold' : 'dark'} onClick={() => setTab(id)}>{label}</Button>)}
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-4">
        <Panel className="max-w-3xl w-full max-h-full overflow-auto scroll-thin p-5 flex flex-col items-center gap-4 text-center">
          <div className="font-pixel text-amber-300">COMING IN PHASE 3 · Wallet required</div>
          {tab === 'topup' ? (
            <>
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
            </>
          ) : (
            <>
              <div className="flex gap-1">
                {[['buy', 'Buy'], ['sell', 'My Listings'], ['history', 'History']].map(([id, t]) => (
                  <Button key={id} size="sm" color={sub === id ? 'gold' : 'dark'} onClick={() => setSub(id)}>{t}</Button>
                ))}
              </div>
              <div className="flex gap-1.5 flex-wrap justify-center text-[11px]">
                {NFT_RARITIES.map((r) => <span key={r} className="px-1.5 py-0.5 bg-black/40 font-pixel" style={{ color: RARITY_COLOR[r] }}>{RARITY_LABEL[r]}</span>)}
                <span className="px-1.5 py-0.5 bg-black/40 text-slate-300">+0 – +10</span>
              </div>
              {sub === 'sell' ? (
                <div className="w-full">
                  <p className="text-xs text-slate-400 mb-2">
                    Epic+ heroes not in the active team — listing opens in Phase 3
                  </p>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-1.5 text-left">
                    {sellHeroes.map((h) => {
                      const def = getHeroDef(h.heroId);
                      return (
                        <div key={h.uid} className={`flex items-center gap-2 p-1.5 bg-black/40 border-2 ${arg?.uid === h.uid ? 'border-white' : ''}`} style={{ borderColor: arg?.uid === h.uid ? undefined : RARITY_COLOR[def.rarity] }}>
                          <img src={heroImage(h.heroId)} alt="" className="pixelated w-8 h-8" />
                          <span className="text-xs" style={{ color: RARITY_COLOR[def.rarity] }}>{def.name}{h.plus ? ` +${h.plus}` : ''}<span className="block text-[10px] text-slate-400">Lv{h.level}</span></span>
                        </div>
                      );
                    })}
                  </div>
                  {!sellHeroes.length && <p className="text-sm text-slate-500">No sellable Epic+ heroes yet</p>}
                </div>
              ) : (
                <p className="text-sm text-slate-300">Trade Epic / Legendary / Mythic hero NFTs between players for crypto</p>
              )}
              <p className="text-xs text-slate-400">Enhance level stays with the hero · Gear returns to the Bag · Active team heroes are hidden · Fee + Royalty shown before confirming</p>
            </>
          )}
          <Button color="gold" disabled>Connect Wallet (not open yet)</Button>
          <p className="text-[11px] text-slate-500">UI preview only — no real payments or transactions happen here</p>
        </Panel>
      </div>
    </div>
  );
}
