import { useState } from 'react';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { Button, Currency, HeroPortrait, Panel, PixelIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import SettingsModal from './SettingsModal.jsx';
import InviteModal from './InviteModal.jsx';

const CARDS = [
  { id: 'heroes', title: 'HEROES', sub: 'ฮีโร่ · ทีม · Star', icon: 'hero', from: '#1d4ed8', to: '#0c4a6e' },
  { id: 'adventure', title: 'ADVENTURE', sub: 'Main Stage', icon: 'sword', from: '#ea580c', to: '#7c2d12' },
  { id: 'equipment', title: 'EQUIPMENT', sub: 'อุปกรณ์ · Salvage', icon: 'hammer', from: '#b91c1c', to: '#450a0a' },
  { id: 'summon', title: 'SUMMON', sub: 'สุ่มฮีโร่', icon: 'orb', from: '#7c3aed', to: '#2e1065' },
  { id: 'market', title: 'MARKET', sub: 'On-chain (ภายหลัง)', icon: 'chest', from: '#ca8a04', to: '#422006' },
];

function badgeFor(id, p) {
  switch (id) {
    case 'heroes': {
      const n = p.heroes.filter((h) => h.isNew).length;
      if (n) return { text: `NEW ${n}`, color: 'bg-rose-500' };
      const up = p.heroes.filter((h) => h.star < h.maxStar && h.duplicates >= h.starCost && !h.locked).length;
      return up ? { text: `★${up}`, color: 'bg-amber-500' } : null;
    }
    case 'adventure':
      if (!p.run) return null;
      if (p.run.finished) return { text: 'DONE', color: 'bg-emerald-500' };
      return { text: `S${p.run.current.stage}`, color: `bg-orange-400 ${p.run.stopAt === null ? 'animate-pulse' : ''}` };
    case 'equipment': {
      const n = p.run?.pending.items.length ?? 0;
      return n ? { text: `+${n}`, color: 'bg-amber-500' } : null;
    }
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
      <div className="flex items-start justify-between p-3 gap-3">
        <Panel className="flex items-center gap-3 pr-4 p-1.5">
          <HeroPortrait heroId={leader.heroId} size={52} star={leader.star} />
          <div>
            <div className="font-pixel text-sm text-white">{player.name}</div>
            <div className="text-[11px] text-slate-400">Highest Stage <span className="font-pixel text-amber-300">{player.highestStage}</span>/{player.maxStage}</div>
            <div className="text-[11px] text-slate-400">ทีม {player.team.length}/{player.teamSlots} · ฮีโร่ {player.heroes.length}</div>
          </div>
        </Panel>
        <div className="flex items-center gap-2">
          <Button color="green" size="sm" onClick={() => setModal('invite')} className="flex items-center gap-1"><PixelIcon name="invite" size={14} /> Invite</Button>
          <Panel className="px-3 py-1.5"><Currency icon="gold" value={player.gold} className="text-amber-300" /></Panel>
          <Button color="dark" size="sm" onClick={() => setModal('settings')} aria-label="Settings"><PixelIcon name="gear" size={16} /></Button>
        </div>
      </div>

      <div className="text-center mt-1">
        <h1 className="font-pixel text-3xl md:text-4xl text-amber-300 drop-shadow-[3px_3px_0_#7c2d12]">PIXEL WAVE DUNGEON</h1>
        <p className="text-xs text-slate-300">Idle Team RPG</p>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-4">
        <div className="grid grid-cols-5 gap-3 md:gap-5 w-full max-w-5xl">
          {CARDS.map((card, i) => {
            const badge = badgeFor(card.id, player);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => go(player.run && card.id === 'adventure' ? 'run' : card.id)}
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
