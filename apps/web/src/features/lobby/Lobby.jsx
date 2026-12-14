import { useState } from 'react';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { Button, Currency, HeroPortrait, Panel, PixelIcon, Countdown } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import SettingsModal from './SettingsModal.jsx';
import InviteModal from './InviteModal.jsx';

// The 5 main menu cards (UI doc 2.3) with their colours.
const CARDS = [
  { id: 'heroes', title: 'HEROES', sub: 'ฮีโร่ & ทีม', icon: 'hero', from: '#1d4ed8', to: '#0c4a6e' },
  { id: 'dungeon', title: 'DUNGEON', sub: 'Endless Wave', icon: 'sword', from: '#ea580c', to: '#7c2d12' },
  { id: 'blacksmith', title: 'BLACKSMITH', sub: 'ตีบวก & อุปกรณ์', icon: 'hammer', from: '#b91c1c', to: '#450a0a' },
  { id: 'shop', title: 'SHOP', sub: 'สุ่มฮีโร่', icon: 'orb', from: '#7c3aed', to: '#2e1065' },
  { id: 'market', title: 'MARKET', sub: 'ซื้อขาย NFT', icon: 'chest', from: '#ca8a04', to: '#422006' },
];

function badgeFor(id, p) {
  switch (id) {
    case 'heroes': { const n = p.heroes.filter((h) => h.isNew).length; return n ? { text: `NEW ${n}`, color: 'bg-rose-500' } : null; }
    case 'dungeon':
      if (p.run?.finished) return { text: 'CLAIM!', color: 'bg-emerald-500' };
      if (p.run) return { text: `W${p.run.currentWave}`, color: 'bg-orange-400 animate-pulse' };
      return null;
    case 'blacksmith': { const n = p.heroes.filter((h) => h.duplicates > 0 && h.plus < 10 && !h.locked).length; return n ? { text: `+${n}`, color: 'bg-amber-500' } : null; }
    case 'shop': return p.tickets > 0 ? { text: `🎟${p.tickets}`, color: 'bg-pink-500' } : null;
    case 'market': return { text: 'SOON', color: 'bg-slate-500' };
    default: return null;
  }
}

export default function Lobby({ go }) {
  const { player } = usePlayer();
  const [modal, setModal] = useState(null);
  const leader = player.heroes.find((h) => h.uid === player.team[0]) ?? player.heroes[0];

  return (
    <div className="h-full flex flex-col">
      {/* Top bar (UI doc 2.2) */}
      <div className="flex items-start justify-between p-3 gap-3">
        <Panel className="flex items-center gap-3 pr-4 p-1.5">
          <HeroPortrait heroId={leader.heroId} size={52} />
          <div>
            <div className="font-pixel text-sm text-white">{player.name}</div>
            <div className="text-[11px] text-slate-400">Best Wave <span className="font-pixel text-amber-300">{player.bestWave}</span></div>
            <Currency icon="token" value={player.token} digits={2} className="text-cyan-300 text-xs" />
          </div>
        </Panel>
        <div className="flex items-center gap-2">
          <Button color="green" size="sm" onClick={() => setModal('invite')} className="flex items-center gap-1"><PixelIcon name="invite" size={14} /> Invite</Button>
          <Panel className="px-3 py-1.5 flex items-center gap-3">
            <Currency icon="gold" value={player.gold} className="text-amber-300" />
            <span className="inline-flex items-center gap-1 font-pixel text-xs text-yellow-200" title="Stamina">
              <PixelIcon name="stamina" size={16} />{player.stamina.value}/{player.stamina.max}
              {player.stamina.nextAt && <span className="text-[9px] text-slate-400 ml-1"><Countdown to={player.stamina.nextAt} /></span>}
            </span>
          </Panel>
          <Button color="dark" size="sm" onClick={() => setModal('settings')} aria-label="Settings"><PixelIcon name="gear" size={16} /></Button>
        </div>
      </div>

      <div className="text-center mt-1">
        <h1 className="font-pixel text-3xl md:text-4xl text-amber-300 drop-shadow-[3px_3px_0_#7c2d12]">PIXEL WAVE DUNGEON</h1>
      </div>

      {/* 5 main cards (UI doc 2.3) */}
      <div className="flex-1 flex items-center justify-center px-4 pb-4">
        <div className="grid grid-cols-5 gap-3 md:gap-5 w-full max-w-5xl">
          {CARDS.map((card, i) => {
            const badge = badgeFor(card.id, player);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => go(player.run && card.id === 'dungeon' ? 'run' : card.id)}
                className="group relative aspect-[3/4] border-4 border-black/70 animate-pop flex flex-col items-center justify-center gap-2 p-2 transition-transform hover:-translate-y-1.5 hover:brightness-110 active:translate-y-0"
                style={{ background: `linear-gradient(180deg, ${card.from}, ${card.to})`, boxShadow: `inset 0 0 0 3px #ffffff22, 0 6px 0 #000a, 0 0 24px ${card.from}55`, animationDelay: `${i * 60}ms` }}
              >
                {badge && <span className={`absolute -top-3 -right-2 font-pixel text-[11px] text-white px-2 py-0.5 border-2 border-black ${badge.color}`}>{badge.text}</span>}
                <div className="w-1/2 aspect-square flex items-center justify-center group-hover:animate-bob">
                  {card.icon === 'hero'
                    ? <img src={heroImage(leader.heroId)} alt="" className="pixelated w-full" />
                    : <PixelIcon name={card.icon} size={64} className="w-full h-full" />}
                </div>
                <div className="font-pixel text-sm md:text-lg text-white drop-shadow-[2px_2px_0_#000]">{card.title}</div>
                <div className="text-[11px] md:text-xs text-white/80">{card.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      <SettingsModal open={modal === 'settings'} onClose={() => setModal(null)} />
      <InviteModal open={modal === 'invite'} onClose={() => setModal(null)} />
    </div>
  );
}
