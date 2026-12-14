import { useState } from 'react';
import { BUFF_MAX } from '@pwd/shared/constants';
import { BUFF_RARITY_COLOR } from '@pwd/game-rules';
import { Button, Panel } from '../../components/ui.jsx';

/**
 * Buff Picker (UI 3, v4.0): 2 big cards, pick one or skip (AUTO off only; AUTO on picks by the Balance rule). The fight goes on behind it.
 * With 8 buffs held, a pick asks which held buff to replace (with Cancel).
 */
export default function BuffPicker({ offer, held, onPick, onSkip, onClose }) {
  const [replacing, setReplacing] = useState(null); // buff id waiting for a slot to replace
  const full = held.length >= BUFF_MAX;

  return (
    <div className="absolute inset-0 z-[45] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <Panel className="w-full max-w-2xl p-4 animate-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-3">
          <h2 className="font-pixel text-lg text-emerald-300 flex-1 text-center">🎁 เลือกบัฟ (Wave {offer.wave})</h2>
          {onClose && <Button size="sm" color="dark" onClick={onClose} title="ย่อไว้ก่อน เลือกทีหลังได้">—</Button>}
        </div>

        {replacing ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-center text-slate-200">บัฟเต็ม {BUFF_MAX} ตัว — กดบัฟเดิม 1 ตัวที่จะแทนที่</p>
            <div className="flex flex-wrap justify-center gap-2">
              {held.map((b, i) => (
                <button key={b.id} type="button" onClick={() => onPick(replacing, i)} title={b.text}
                  className="w-20 px-panel p-1.5 flex flex-col items-center hover:brightness-125" style={{ borderColor: BUFF_RARITY_COLOR[b.rarity] }}>
                  <span className="text-xl">{b.icon}</span>
                  <span className="text-[10px] text-center leading-tight">{b.name}</span>
                </button>
              ))}
            </div>
            <div className="flex justify-center"><Button color="dark" onClick={() => setReplacing(null)}>ยกเลิก</Button></div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              {offer.choices.map((b) => (
                <div key={b.id} className="hov px-panel p-5 flex flex-col items-center gap-2 text-center" style={{ borderColor: BUFF_RARITY_COLOR[b.rarity], boxShadow: `0 0 12px ${BUFF_RARITY_COLOR[b.rarity]}55` }}>
                  <span className="text-5xl">{b.icon}</span>
                  <span className="font-pixel text-lg" style={{ color: BUFF_RARITY_COLOR[b.rarity] }}>{b.name}</span>
                  <span className="text-[10px] font-pixel uppercase text-slate-400">{b.rarity}</span>
                  <span className="text-sm text-slate-200 min-h-10">{b.text}</span>
                  <Button color="green" size="sm" onClick={() => (full ? setReplacing(b.id) : onPick(b.id))}>เลือก</Button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 mt-4">
              <span className="text-xs text-slate-400 mr-1">บัฟที่มี:</span>
              {Array.from({ length: BUFF_MAX }, (_, i) => (
                <span key={i} title={held[i]?.text} className="w-6 h-6 border-2 bg-black/50 flex items-center justify-center text-xs" style={{ borderColor: held[i] ? BUFF_RARITY_COLOR[held[i].rarity] : '#3b3463' }}>{held[i]?.icon}</span>
              ))}
              <span className="font-pixel text-[10px] ml-1">{held.length}/{BUFF_MAX}</span>
              <div className="flex-1" />
              <Button color="dark" size="sm" onClick={onSkip}>ข้าม →</Button>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
