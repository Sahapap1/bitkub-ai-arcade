import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITIES, RARITY_COLOR, RARITY_LABEL, CLASSES, ITEM_SLOTS, MAX_TEAM_SLOTS } from '@pwd/shared/constants';
import { HERO_CATALOG, CLASS_INFO, getHeroDef, itemName, itemIcon, itemStats, heroStats, SLOT_LABEL, SLOT_ICON } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, HeroPortrait, RarityTag, Bar, PixelIcon, Confirm, UiIcon } from '../../components/ui.jsx';
import { heroImage } from '../../game/sprites/pixelArt.js';
import ItemIcon from '../../components/ItemIcon.jsx';
import GearPanel, { statText } from './GearPanel.jsx';

// Roster slots: 96×96 on 1920×1080 (UI v5.3 4), never under 64 px.
const SLOT_PX = () => Math.round(Math.min(96, Math.max(64, window.innerWidth * 0.05)));

const shortGold = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1000)}K`);

// All 8 stats (UI v5.0 4).
const STAT_LABEL = [['hp', 'HP'], ['atk', 'ATK'], ['def', 'DEF'], ['spd', 'SPD'], ['crit', 'CRIT %'], ['critDmg', 'CRIT DMG %'], ['critRes', 'CRIT RES %'], ['eva', 'EVA %']];
const SORTS = {
  rarity: (a, b) => RARITIES.indexOf(getHeroDef(b.heroId).rarity) - RARITIES.indexOf(getHeroDef(a.heroId).rarity) || b.power - a.power,
  power: (a, b) => b.power - a.power,
  level: (a, b) => b.level - a.level || b.plus - a.plus,
};

/** Hero details (UI v5.0 4): 8 stats (bonus from +N and items in green); 5 gear slots open the Gear panel. */
export function HeroDetail({ hero, player, onGear, children }) {
  const def = getHeroDef(hero.heroId);
  const cls = CLASS_INFO[def.class];
  const items = new Map(player.items.map((i) => [i.uid, i]));
  const base = heroStats({ ...hero, plus: 0, equip: {} });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <div className="relative w-28 h-28 shrink-0 border-4 bg-black/40 flex items-center justify-center" style={{ borderColor: RARITY_COLOR[def.rarity], '--glow': RARITY_COLOR[def.rarity] }}>
          <img src={heroImage(hero.heroId)} alt={def.name} className="pixelated w-full h-full animate-glow" />
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="font-pixel text-lg leading-tight text-white">{def.name}{hero.plus > 0 && <span className="text-amber-300"> +{hero.plus}</span>}</div>
          <div className="flex gap-1.5 flex-wrap items-center"><RarityTag rarity={def.rarity} />{hero.nft && <span className="font-pixel text-[10px] px-1.5 py-0.5 bg-cyan-500 text-cyan-950">NFT</span>}<span className="font-pixel text-[10px] text-slate-300">{cls.label} · {cls.row === 'front' ? 'Front row' : 'Back row'}</span></div>
          <div className="text-xs text-slate-300">Lv <span className="font-pixel">{hero.level}</span>/{hero.levelCap}</div>
          <Bar value={hero.exp} max={hero.expToNext} color="#60a5fa" className="w-40" />
          <div className="text-xs text-slate-400">Power <span className="font-pixel text-amber-300">{hero.power}</span></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {STAT_LABEL.map(([k, label]) => {
          const bonus = hero.stats[k] - base[k];
          return <div key={k} className="flex justify-between bg-black/30 px-2 py-1"><span className="text-slate-400">{label}</span><span className="font-pixel">{hero.stats[k]}{bonus > 0 && <span className="text-emerald-400 text-[9px]"> +{bonus}</span>}</span></div>;
        })}
      </div>
      <div className="text-xs bg-black/30 p-2"><span className="font-pixel text-violet-300">SKILL · {cls.skill.name}</span> <span className="text-slate-500">(Cooldown {cls.skill.cd}s)</span><div className="text-slate-300 mt-0.5">{cls.skill.text}</div></div>
      <div className="grid grid-cols-5 gap-1.5">
        {ITEM_SLOTS.map((slot) => {
          const it = hero.equip[slot] && items.get(hero.equip[slot]);
          return (
            <button type="button" key={slot} onClick={() => onGear?.(slot)}
              className="hov flex flex-col items-center justify-center gap-0.5 bg-black/30 border-2 hover:border-sky-400 p-1 h-14"
              style={{ borderColor: it ? RARITY_COLOR[it.rarity] : undefined }}
              title={it ? `${itemName(it)}${it.plus ? ` +${it.plus}` : ''}\n${statText(itemStats(it))}` : `${SLOT_LABEL[slot]} — empty (click to equip)`}>
              <span className={`text-lg ${it ? '' : 'opacity-30'}`}>{it ? <ItemIcon item={it} size="2em" /> : <UiIcon name={`slot_${slot}`} size="1.4em" />}</span>
              <span className="font-pixel text-[8px] text-slate-400">{it ? `+${it.plus}` : SLOT_LABEL[slot]}</span>
            </button>
          );
        })}
      </div>
      {hero.pending && (
        <p className="text-[11px] text-amber-300">⏳ Next Run: {Object.entries(hero.pending).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ')}</p>
      )}
      {children}
    </div>
  );
}

/** Heroes window (UI 5): list, details, Gear, team, Collection Book. */
export default function HeroesWindow({ arg, open }) {
  const { player, act, notify } = usePlayer();
  const [tab, setTab] = useState('all');
  const [cls, setCls] = useState('all');
  const [sort, setSort] = useState('rarity');
  const [query, setQuery] = useState('');
  const [book, setBook] = useState(false);
  const [selUid, setSelUid] = useState(arg?.uid ?? player.team[0]);
  const [gear, setGear] = useState(arg?.gear ? { slot: arg.itemSlot ?? 'weapon' } : null);
  const newOnOpen = useRef(new Set(player.heroes.filter((h) => h.isNew).map((h) => h.uid)));

  useEffect(() => {
    if (newOnOpen.current.size) act(() => api.markSeen());
  }, [act]);

  const counts = useMemo(() => {
    const c = { all: player.heroes.length };
    RARITIES.forEach((r) => { c[r] = player.heroes.filter((h) => getHeroDef(h.heroId).rarity === r).length; });
    return c;
  }, [player.heroes]);

  const list = useMemo(() => player.heroes
    .filter((h) => tab === 'all' || getHeroDef(h.heroId).rarity === tab)
    .filter((h) => cls === 'all' || getHeroDef(h.heroId).class === cls)
    .filter((h) => !query || getHeroDef(h.heroId).name.toLowerCase().includes(query.toLowerCase()))
    .sort(SORTS[sort]), [player.heroes, tab, cls, sort, query]);

  const sel = player.heroes.find((h) => h.uid === selUid) ?? list[0];
  const owned = new Set(player.heroes.map((h) => h.heroId));
  const ownedCount = (id) => player.heroes.filter((h) => h.heroId === id).length;
  const setTeam = (uids) => act(() => api.setTeam(uids));
  // UI v5.1 4: double-click a hero → first open slot; a full team says to remove someone with ✕ first.
  const addToTeam = (h) => {
    if (h.inTeam) return notify(`${getHeroDef(h.heroId).name} is already in the team`, 'info');
    if (player.team.length >= player.teamSlots) return notify('Team is full — remove a hero first.');
    return setTeam([...player.team, h.uid]);
  };
  // Drag-and-drop onto slot i: an empty slot takes the hero at the end of the team; an occupied slot swaps
  // (a team member dragged onto another changes places; a hero from the roster replaces the occupant).
  const [dropAt, setDropAt] = useState(null);
  const dropOnSlot = (i, uid) => {
    setDropAt(null);
    if (!uid || !player.heroes.some((h) => h.uid === uid)) return;
    const team = [...player.team];
    const from = team.indexOf(uid);
    if (i >= team.length) {
      if (from >= 0) team.splice(from, 1);
      else if (team.length >= player.teamSlots) return;
      team.push(uid);
    } else if (from >= 0) {
      [team[from], team[i]] = [team[i], team[from]];
    } else {
      team[i] = uid;
    }
    if (team.join() !== player.team.join()) setTeam(team);
  };
  const dragHero = (uid, fromTeam = false) => (e) => {
    e.dataTransfer.setData('text/hero-uid', uid);
    if (fromTeam) e.dataTransfer.setData('text/team-uid', uid);
    e.dataTransfer.effectAllowed = 'move';
  };
  // v5.2: dragging a team hero out of the team bar (onto the roster or anywhere else in this window) removes it.
  const dragOut = {
    onDragOver: (e) => { if (e.dataTransfer.types.includes('text/team-uid')) e.preventDefault(); },
    onDrop: (e) => {
      const uid = e.dataTransfer.getData('text/team-uid');
      if (!uid) return;
      e.preventDefault();
      setTeam(player.team.filter((u) => u !== uid));
    },
  };
  // [Sell for Gold] (GDD v5.2): quick confirm; Epic+ adds a warning that the NFT is burned.
  const [selling, setSelling] = useState(null);
  const sellForGold = async () => {
    const h = selling;
    setSelling(null);
    const data = await act(() => api.sellHero(h.uid));
    if (data) {
      notify(`Sold ${getHeroDef(h.heroId).name} for ${data.gold.toLocaleString()} Gold`, 'info');
      setSelUid(player.team[0] ?? player.heroes.find((x) => x.uid !== h.uid)?.uid);
    }
  };
  const dropZone = (i) => ({
    onDragOver: (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (dropAt !== i) setDropAt(i); },
    onDragLeave: () => setDropAt((d) => (d === i ? null : d)),
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); dropOnSlot(i, e.dataTransfer.getData('text/hero-uid')); },
  });

  return (
    <div className="h-full flex flex-col" {...dragOut}>
      <div className="flex items-center gap-3 px-5 pt-3">
        <span className="font-pixel text-sm text-slate-300">HEROES ({player.heroes.length})</span>
        <div className="flex">
          <Button size="sm" color={!book ? 'blue' : 'dark'} onClick={() => setBook(false)}>My Heroes</Button>
          <Button size="sm" color={book ? 'blue' : 'dark'} onClick={() => setBook(true)}>Collection</Button>
        </div>
      </div>

      {book ? (
        <div className="flex-1 overflow-auto scroll-thin p-3">
          <div className="flex items-center gap-2 mb-3 text-xs">
            <span>Collected <span className="font-pixel text-amber-300">{owned.size} / {HERO_CATALOG.length}</span></span>
            <Bar value={owned.size} max={HERO_CATALOG.length} color="#fbbf24" className="w-48" />
          </div>
          {RARITIES.slice().reverse().map((r) => (
            <div key={r} className="mb-3">
              <div className="font-pixel text-sm mb-1.5" style={{ color: RARITY_COLOR[r] }}>{RARITY_LABEL[r]}</div>
              <div className="flex flex-wrap gap-2">
                {HERO_CATALOG.filter((h) => h.rarity === r).map((h) => (
                  <div key={h.id} className="flex flex-col items-center w-20">
                    <HeroPortrait heroId={h.id} size={60} silhouette={!owned.has(h.id)}>
                      {owned.has(h.id) && <span className="absolute bottom-0 right-0.5 font-pixel text-[9px] text-white drop-shadow-[1px_1px_0_#000]">x{ownedCount(h.id)}</span>}
                    </HeroPortrait>
                    <span className="text-[10px] text-center mt-0.5 text-slate-300">{owned.has(h.id) ? h.name : '???'}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        gear && sel ? (
          <div className="flex-1 min-h-0 p-3"><GearPanel player={player} act={act} hero={sel} initialSlot={gear.slot} onBack={() => setGear(null)} /></div>
        ) : (
        <div className="flex-1 min-h-0 flex gap-5 p-5 pt-3">
          <Panel className="flex-1 min-w-0 flex flex-col p-4">
            <div className="flex flex-wrap gap-[clamp(4px,0.45vw,10px)] mb-3 items-center">
              {['all', ...RARITIES].map((r) => (
                <button key={r} type="button" onClick={() => setTab(r)} className={`font-pixel text-[9px] px-2 py-1.5 border-2 whitespace-nowrap ${tab === r ? 'bg-white/15' : 'bg-black/30'}`} style={{ borderColor: r === 'all' ? '#94a3b8' : RARITY_COLOR[r], color: r === 'all' ? '#e2e8f0' : RARITY_COLOR[r] }}>
                  {r === 'all' ? 'ALL' : RARITY_LABEL[r]} ({counts[r]})
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 mb-2">
              <select value={cls} onChange={(e) => setCls(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
                <option value="all">All Classes</option>
                {CLASSES.map((c) => <option key={c} value={c}>{CLASS_INFO[c].label}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="bg-black/40 border-2 border-line text-xs px-1">
                <option value="rarity">Sort: Rarity</option><option value="power">Sort: Power</option><option value="level">Sort: Level</option>
              </select>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="🔍 Search" className="bg-black/40 border-2 border-line text-xs px-2 w-32 outline-none" />
            </div>
            <div className="flex-1 overflow-auto scroll-thin">
              <div className="flex flex-wrap gap-[clamp(10px,0.85vw,16px)] p-1">
                {list.map((h) => (
                  <HeroPortrait key={h.uid} heroId={h.heroId} size={SLOT_PX()} plus={h.plus} level={h.level} isNew={newOnOpen.current.has(h.uid)} selected={sel?.uid === h.uid}
                    onClick={() => setSelUid(h.uid)} onDoubleClick={() => addToTeam(h)} draggable onDragStart={dragHero(h.uid)}
                    title={`${getHeroDef(h.heroId).name} — double-click or drag to a team slot`}>
                    {h.inRun && <span className="absolute top-0 left-0 bg-black/70 px-0.5" title="In the active squad"><PixelIcon name="sword" size={10} /></span>}
                    {h.pending && <span className="absolute bottom-0 right-0 text-[10px]" title="Pending change — next Run">⏳</span>}
                    {h.inTeam && !h.inRun && <span className="absolute bottom-0 right-0 bg-emerald-500 text-[8px] font-pixel px-0.5 text-black">TEAM</span>}
                  </HeroPortrait>
                ))}
                {!list.length && <p className="text-sm text-slate-500 p-4">No heroes match this filter</p>}
              </div>
            </div>
          </Panel>
          <Panel className="w-[clamp(300px,21vw,440px)] shrink-0 p-[clamp(12px,1vw,20px)] overflow-auto scroll-thin">
            {sel && (
              <HeroDetail hero={sel} player={player} onGear={(slot) => setGear({ slot })}>
                <div className="flex gap-2">
                  <Button color="blue" className="flex-1" onClick={() => setGear({ slot: 'weapon' })}>Change Gear</Button>
                  <Button color="green" className="flex-1" onClick={() => act(() => api.autoEquip([sel.uid]))}>Auto-Equip</Button>
                </div>
                {/* Dual Sell (UI v5.2 4). A disabled button gets no hover events, so each tooltip sits on a wrapper. */}
                <div className="flex gap-2">
                  <span className="flex-1" title={sel.sellBlock ?? `Sell for ${sel.sellGold.toLocaleString()} Gold`}>
                    <Button color={sel.sellBlock ? 'gray' : 'gold'} className="w-full" disabled={Boolean(sel.sellBlock)} onClick={() => setSelling(sel)}>
                      Sell for Gold <span className="font-pixel text-[10px]">🪙{sel.sellGold.toLocaleString()}</span>
                    </Button>
                  </span>
                  <span className="flex-1" title={!sel.nft ? 'Only Epic+ heroes can be sold on Market' : sel.sellBlock ?? 'List on the Hero Market'}>
                    <Button color={sel.nft && !sel.sellBlock ? 'red' : 'gray'} className="w-full" disabled={!sel.nft || Boolean(sel.sellBlock)}
                      onClick={() => open('market', { tab: 'heroes', uid: sel.uid })}>Sell on Market</Button>
                  </span>
                </div>
                {sel.sellBlock && <p className="text-[11px] text-orange-300">⚔ {sel.sellBlock}</p>}
                {!sel.sellBlock && !sel.nft && <p className="text-[11px] text-slate-400">Only Epic+ heroes can be sold on Market</p>}
                {!sel.inTeam && <p className="text-[11px] text-sky-300">Double-click or drag this hero into a team slot below</p>}
              </HeroDetail>
            )}
          </Panel>
        </div>
        )
      )}

      {/* Team bar (UI v5.2 4): drag in / out, ✕ removes in one click, locked slots open the Blacksmith. Drops in the
          gaps of the bar do nothing (only a drop outside the bar removes a hero). */}
      {!player.team.length && (
        <div className="mx-3 mb-1 px-3 py-1.5 bg-rose-950/80 border-2 border-rose-500 font-pixel text-xs text-rose-200 animate-pulse">
          ⚠ Assign at least 1 hero to your team before leaving this screen.
        </div>
      )}
      <div className="bg-black/60 border-t-3 border-line px-3 py-2"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); }}>
        <div className="flex items-center mb-1.5">
          <span className="font-pixel text-xs text-slate-300">Team Setup ({player.team.length}/{player.teamSlots})</span>
          <span className="ml-3 text-[11px] text-slate-400">Drag In/Out or Double-Click</span>
          <span className={`ml-auto text-[11px] ${player.teamPending ? 'text-amber-300' : 'text-slate-400'}`}>ⓘ Next Run (Stage 1 loop or map switch){player.teamPending && ' · changes pending ⏳'}</span>
        </div>
        <div className="flex gap-[clamp(10px,0.85vw,16px)] overflow-x-auto scroll-thin p-1">
          {Array.from({ length: MAX_TEAM_SLOTS }, (_, i) => {
            const uid = player.team[i];
            const h = uid && player.heroes.find((x) => x.uid === uid);
            const runUid = player.run?.team?.[i]?.uid;
            const changed = Boolean(player.run) && runUid !== uid;
            if (h) {
              const def = getHeroDef(h.heroId);
              return (
                <div key={i} {...dropZone(i)} draggable onDragStart={dragHero(h.uid, true)}
                  className={`group relative w-[clamp(110px,7.3vw,140px)] h-[clamp(130px,8.75vw,168px)] shrink-0 px-panel p-1 flex flex-col items-center text-center cursor-grab hover:brightness-110 ${selUid === h.uid ? 'outline-2 outline-white' : ''} ${dropAt === i ? 'outline-2 outline-amber-300 brightness-125' : ''}`}
                  style={{ borderColor: RARITY_COLOR[def.rarity] }} onClick={() => setSelUid(h.uid)}>
                  <img src={heroImage(h.heroId)} alt="" draggable={false} className="pixelated w-[clamp(56px,4.4vw,84px)] h-[clamp(56px,4.4vw,84px)] bg-black/40 mt-1" />
                  <span className="font-pixel text-[10px] text-white truncate w-full mt-1">{def.name}{h.plus > 0 && <span className="text-amber-300"> +{h.plus}</span>}</span>
                  <span className="text-[10px] text-slate-300">Lv{h.level} <span style={{ color: RARITY_COLOR[def.rarity] }}>{RARITY_LABEL[def.rarity]}</span></span>
                  {changed && <span className="absolute top-0.5 left-1 text-xs" title="Takes effect next Run">⏳</span>}
                  <button type="button" title="Remove from team"
                    onClick={(e) => { e.stopPropagation(); setTeam(player.team.filter((u) => u !== h.uid)); }}
                    className="absolute -top-1 -right-1 w-7 h-7 bg-black border-2 border-slate-500 text-[10px] font-pixel text-slate-200 hover:bg-rose-600 hover:border-rose-300 hover:text-white disabled:opacity-30">✕</button>
                </div>
              );
            }
            if (i < player.teamSlots) {
              return (
                <div key={i} {...dropZone(i)}
                  className={`w-[clamp(110px,7.3vw,140px)] h-[clamp(130px,8.75vw,168px)] shrink-0 border-2 border-dashed flex items-center justify-center text-[11px] ${dropAt === i ? 'border-amber-300 bg-amber-300/10 text-amber-200' : 'border-slate-500 bg-black/30 text-slate-500'}`}>
                  {dropAt === i ? 'Drop here' : 'Empty'}
                </div>
              );
            }
            const unlock = player.slotUnlocks.find((u) => u.slots === i + 1);
            return (
              <button type="button" key={i} onClick={() => open('blacksmith', { tab: 'slots' })} className="w-[clamp(110px,7.3vw,140px)] h-[clamp(130px,8.75vw,168px)] shrink-0 border-2 border-dashed border-slate-700 bg-black/50 flex flex-col items-center justify-center gap-1 hover:border-amber-300" title={`Slot ${i + 1}: ${unlock?.cost.toLocaleString()} Gold (Blacksmith > Team Slots)`}>
                <span className="flex items-center gap-1"><PixelIcon name="lock" size={14} /><span className="font-pixel text-xs text-slate-300">{i + 1}</span></span>
                <span className="text-[10px] font-pixel text-amber-300">{shortGold(unlock?.cost ?? 0)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Confirm open={Boolean(selling)} title="Sell for Gold?" okLabel="Sell" okColor="gold" onOk={sellForGold} onCancel={() => setSelling(null)}>
        {selling && (
          <>
            <p>Sell <span style={{ color: RARITY_COLOR[getHeroDef(selling.heroId).rarity] }}>{getHeroDef(selling.heroId).name}{selling.plus ? ` +${selling.plus}` : ''}</span> for <span className="font-pixel text-amber-300">{selling.sellGold.toLocaleString()} Gold</span>?</p>
            <p className="text-xs text-slate-400">Its gear goes back to the Bag. This cannot be undone.</p>
            {selling.nft && <p className="text-xs text-rose-400">⚠ This is a tradable NFT — selling for Gold burns it. It can no longer be sold on the Market.</p>}
          </>
        )}
      </Confirm>
    </div>
  );
}
