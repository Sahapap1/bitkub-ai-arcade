import { RARITY_COLOR } from '@pwd/shared/constants';
import { itemName, itemIcon } from '@pwd/game-rules';
import { Button, Currency, Modal } from '../../components/ui.jsx';

/** Rewards moved into the account by Collect (GDD 7). */
export default function ResultModal({ result, onClose }) {
  if (!result) return null;
  return (
    <Modal open onClose={onClose} title={result.ended ? 'RUN COMPLETE' : 'COLLECTED'} className="w-full max-w-lg">
      <div className="flex flex-col gap-3 text-sm">
        <div className="text-slate-300">ชนะ <span className="font-pixel text-emerald-300">{result.victories}</span> · แพ้ <span className="font-pixel text-rose-300">{result.defeats}</span></div>
        {result.newHighest && <div className="font-pixel text-amber-300 animate-pulse">★ NEW HIGHEST STAGE {result.newHighest}!</div>}
        {result.newSlots && <div className="text-emerald-300">🔓 ช่องทีมเพิ่มเป็น {result.newSlots} ตัว</div>}
        <div className="flex gap-6 bg-black/30 p-3">
          <Currency icon="gold" value={`+${result.gold.toLocaleString()}`} className="text-amber-300" />
          <span className="text-blue-300 font-pixel text-xs self-center">+{result.exp} EXP ต่อฮีโร่</span>
        </div>
        {result.items.length > 0 && (
          <div>
            <div className="text-xs text-slate-400 mb-1">อุปกรณ์ ({result.items.length})</div>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-auto scroll-thin">
              {result.items.map((it) => <span key={it.uid} className="text-[11px] px-1.5 py-0.5 bg-black/40 border" style={{ borderColor: RARITY_COLOR[it.rarity], color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)}{it.set ? ' ◆SET' : ''}</span>)}
            </div>
          </div>
        )}
        <Button color="orange" onClick={onClose}>ตกลง</Button>
      </div>
    </Modal>
  );
}
