// PixelLab icon set (UI v5.3 8.2 / Art v1.4 9): 32×32 PNGs in assets/ui/icons, generated with the PixelLab MCP.
// Names: menu_*, slot_*, class_*, farm_*, map_<mapId>, death_skull, spirit, team_wiped, boss_crown, mini_boss,
// lock, pending, nft, gold, gear.
const files = import.meta.glob('../assets/ui/icons/*.png', { eager: true, import: 'default' });
export const UI_ICONS = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop().replace('.png', ''), url]));

/** `size` in px (crisp at 32/64; smaller sizes are smoothed) or any CSS length such as '1.2em'. */
export default function UiIcon({ name, size = 32, className = '', title, style }) {
  const src = UI_ICONS[name];
  if (!src) return null;
  const crisp = typeof size !== 'number' || size >= 32;
  return (
    <img src={src} alt="" title={title} draggable={false}
      className={`inline-block shrink-0 align-[-0.2em] ${crisp ? 'pixelated' : ''} ${className}`}
      style={{ width: size, height: size, ...style }} />
  );
}
