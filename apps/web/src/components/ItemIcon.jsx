import { RARITY_LABEL } from '@pwd/shared/constants';
import { itemIcon, itemName } from '@pwd/game-rules';

// Item art (PixelLab, 64×64): one picture per weapon kind and per armour slot, in assets/ui/items/<key>.png.
// Rarity does not change the picture — only the aura around it (.aura-<rarity> in index.css).
const files = import.meta.glob('../assets/ui/items/*.png', { eager: true, import: 'default' });
const ITEM_ART = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop().replace('.png', ''), url]));

export const itemArtKey = (item) => (item.slot === 'weapon' ? item.kind : item.slot);

/** An item picture with its rarity aura. `size` in px or any CSS length. Falls back to the emoji. */
export default function ItemIcon({ item, size = 64, className = '', aura = true }) {
  const src = ITEM_ART[itemArtKey(item)];
  if (!src) return <span className={className}>{itemIcon(item)}</span>;
  return (
    <img src={src} alt={itemName(item)} title={`${itemName(item)} (${RARITY_LABEL[item.rarity]})`} draggable={false}
      className={`pixelated inline-block shrink-0 align-middle ${aura ? `aura-${item.rarity}` : ''} ${className}`}
      style={{ width: size, height: size }} />
  );
}
