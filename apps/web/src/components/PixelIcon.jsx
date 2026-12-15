import UiIcon, { UI_ICONS } from './UiIcon.jsx';
// 8x8 pixel icons as crisp SVG. Each letter maps to a colour; '.' is transparent.
const O = '#1b1530';
const ICONS = {
  gold: { c: { o: '#3b2a05', y: '#fbbf24', Y: '#fef3c7', d: '#b45309' }, r: ['..oooo..', '.oyyyyo.', 'oyYyyyyo', 'oyYyyyyo', 'oyyyyydo', 'oyyyyddo', '.oddddo.', '..oooo..'] },
  token: { c: { o: O, L: '#cffafe', c: '#22d3ee', d: '#0e7490' }, r: ['..oooo..', '.oLLcco.', 'oLccccdo', 'occccddo', '.occddo.', '..oddo..', '...oo...', '........'] },
  stone: { c: { o: O, s: '#a78bfa', L: '#ede9fe', d: '#6d28d9' }, r: ['........', '..oooo..', '.oLssso.', 'osLsssdo', 'ossssddo', '.osdddo.', '..oooo..', '........'] },
  ticket: { c: { o: O, y: '#f472b6', R: '#fdf2f8' }, r: ['........', 'oooooooo', 'oyyyyyyo', 'oyRyyRyo', 'oyyRRyyo', 'oyyyyyyo', 'oooooooo', '........'] },
  stamina: { c: { o: O, y: '#facc15' }, r: ['....oo..', '...oyo..', '..oyo...', '.oyyyyo.', '..ooyo..', '...oyo..', '...oo...', '........'] },
  sword: { c: { o: O, w: '#e5e7eb', a: '#92400e', g: '#fbbf24' }, r: ['......oo', '.....owo', '....owo.', '.g.owo..', '..gwo...', '..ago...', '.a..g...', 'a.......'] },
  hammer: { c: { o: O, m: '#9ca3af', M: '#e5e7eb', t: '#92400e' }, r: ['.oooooo.', '.oMmmmo.', '.ommmmo.', '.oootoo.', '....to..', '....to..', '....to..', '....oo..'] },
  orb: { c: { o: O, p: '#c084fc', L: '#f5d0fe', d: '#7e22ce', y: '#fbbf24' }, r: ['..oooo..', '.oLppdo.', 'opLpppdo', 'oppppddo', '.oppddo.', '..oooo..', '.oyyyyo.', '.oooooo.'] },
  chest: { c: { o: O, b: '#92400e', y: '#fbbf24' }, r: ['........', '.oooooo.', 'obbbbbbo', 'oyyyyyyo', 'obbyybbo', 'obbbbbbo', 'oooooooo', '........'] },
  lock: { c: { o: O, y: '#9ca3af' }, r: ['..oooo..', '.o....o.', '.o....o.', 'oooooooo', 'oyyyyyyo', 'oyyooyyo', 'oyyyyyyo', 'oooooooo'] },
  gear: { c: { o: O, g: '#d1d5db' }, r: ['...oo...', '.o.oo.o.', '..oggo..', 'oogo.goo', 'oog..goo', '..oggo..', '.o.oo.o.', '...oo...'] },
  invite: { c: { o: O, y: '#f5c89a', b: '#38bdf8', g: '#4ade80' }, r: ['..oo....', '.oyyo...', '.oyyo.g.', '..oo.ggg', '.obbo.g.', 'obbbbo..', 'obbbbo..', '........'] },
  hero: { c: { o: O, s: '#f5c89a', b: '#38bdf8', h: '#854d0e', w: '#e5e7eb' }, r: ['..hhhh..', '.hssssh.', '..sssso.', '..oooo..', '.obbbbo.', 'wobbbbo.', '.obbbbo.', '..o..o..'] },
  bag: { c: { o: O, b: '#b45309', B: '#f59e0b', y: '#fde68a' }, r: ['...oo...', '..o..o..', '.oooooo.', 'obBBBBbo', 'obbyybbo', 'obbbbbbo', 'obbbbbbo', '.oooooo.'] },
  map: { c: { o: O, p: '#fde68a', g: '#4ade80', r: '#ef4444' }, r: ['oooooooo', 'oppgppro', 'opgggppo', 'oppgpppo', 'opppprpo', 'oprrpppo', 'oppppppo', 'oooooooo'] },
  heart: { c: { o: O, r: '#ef4444', R: '#fecaca' }, r: ['........', '.oo..oo.', 'oRrooRro', 'orrrrrro', 'orrrrrro', '.orrrro.', '..orro..', '...oo...'] },
  star: { c: { o: O, y: '#fde047' }, r: ['...oo...', '...yy...', 'oyyyyyyo', '.oyyyyo.', '..yyyy..', '.yyo.yy.', '.yo...y.', '........'] },
};

// Names that now come from the PixelLab icon set (UI v5.3 8.2).
const PIXELLAB = {
  hero: 'menu_heroes', bag: 'menu_bag', map: 'menu_dungeon', hammer: 'menu_blacksmith', chest: 'menu_market', orb: 'menu_shop',
  gold: 'gold', lock: 'lock', gear: 'gear', sword: 'slot_weapon',
};

export default function PixelIcon({ name, size = 16, className = '' }) {
  if (PIXELLAB[name] && UI_ICONS[PIXELLAB[name]]) return <UiIcon name={PIXELLAB[name]} size={size} className={className} />;
  const icon = ICONS[name];
  if (!icon) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" className={`inline-block shrink-0 ${className}`} aria-hidden="true">
      {icon.r.flatMap((row, y) => [...row].map((ch, x) => (icon.c[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={icon.c[ch]} /> : null)))}
    </svg>
  );
}
