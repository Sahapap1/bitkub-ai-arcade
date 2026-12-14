import { RARITY_COLOR } from '@pwd/shared/constants';
import { getHeroDef, itemName, itemIcon } from '@pwd/game-rules';
import { Button, Currency, Modal } from '../../components/ui.jsx';

const REASON = { wiped: 'ทีมถูกกำจัด', timeout: 'หมดเวลา (Wave นานเกินไป)', 'idle-cap': 'ครบเวลา Idle 8 ชั่วโมง', stopped: 'กดหยุดเอง' };

/** Run result (GDD 8.4): waves, reasons, loot, level ups, unlocks. */
export default function ResultModal({ result, onClose }) {
  if (!result) return null;
  const { loot } = result;
  return (
    <Modal open onClose={onClose} title="RUN RESULT" className="w-full max-w-lg">
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex items-baseline gap-3">
          <span className="font-pixel text-3xl text-white">W{result.reachedWave}</span>
          <span className="text-slate-400">เคลียร์ {result.wavesCleared} Wave · {REASON[result.endReason] ?? result.endReason}</span>
        </div>
        {result.newBest && <div className="font-pixel text-amber-300 animate-pulse">★ NEW BEST WAVE {result.newBest}!</div>}
        {result.newSlots && <div className="text-emerald-300">🔓 ปลดล็อกช่องทีมใหม่! ทีมมีได้ {result.newSlots} ตัว</div>}
        {result.newCheckpoints.length > 0 && <div className="text-sky-300">🚩 Checkpoint ใหม่: Wave {result.newCheckpoints.join(', ')}</div>}
        <div className="grid grid-cols-2 gap-2 bg-black/30 p-3">
          <Currency icon="gold" value={`+${loot.gold.toLocaleString()}`} className="text-amber-300" />
          <Currency icon="token" value={`+${loot.token.toFixed(3)}`} className="text-cyan-300" />
          <Currency icon="stone" value={`+${loot.stones}`} className="text-violet-300" />
          <Currency icon="ticket" value={`+${loot.tickets}`} className="text-pink-300" />
          <span className="text-blue-300 font-pixel text-xs col-span-2">+{loot.exp} EXP ต่อฮีโร่</span>
        </div>
        {loot.items.length > 0 && (
          <div>
            <div className="text-xs text-slate-400 mb-1">ไอเทมที่ดรอป ({loot.items.length})</div>
            <div className="flex flex-wrap gap-1.5">
              {loot.items.map((it) => <span key={it.uid} className="text-[11px] px-1.5 py-0.5 bg-black/40 border" style={{ borderColor: RARITY_COLOR[it.rarity], color: RARITY_COLOR[it.rarity] }}>{itemIcon(it)} {itemName(it)}</span>)}
            </div>
          </div>
        )}
        {result.levelUps.length > 0 && (
          <div className="text-xs text-emerald-300">⬆ {result.levelUps.map((l) => `${getHeroDef(l.heroId).name} Lv${l.level}`).join(' · ')}</div>
        )}
        <Button color="orange" onClick={onClose}>ตกลง</Button>
      </div>
    </Modal>
  );
}
