import { useState } from 'react';
import { Button, Panel, PixelIcon } from '../../components/ui.jsx';

const PACKS = [{ gold: 10000, bonus: 0 }, { gold: 55000, bonus: 10 }, { gold: 120000, bonus: 20 }, { gold: 650000, bonus: 30 }];

/**
 * Market (UI 10): Gold top-up with crypto and hero NFT trading. Both need a wallet and smart
 * contracts (Phase 3), so this window is a preview only: no payment or transaction can happen here.
 */
export default function MarketWindow({ arg }) {
  const [tab, setTab] = useState(arg?.tab === 'trade' ? 'trade' : 'topup');
  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1 px-3 pt-2">
        <Button size="sm" color={tab === 'topup' ? 'gold' : 'dark'} onClick={() => setTab('topup')}>เติม Gold</Button>
        <Button size="sm" color={tab === 'trade' ? 'gold' : 'dark'} onClick={() => setTab('trade')}>ซื้อขายฮีโร่</Button>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <Panel className="max-w-2xl w-full p-5 flex flex-col items-center gap-4 text-center">
          <div className="font-pixel text-amber-300">COMING IN PHASE 3 · ต้องเชื่อม Wallet</div>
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
              <p className="text-sm text-slate-300">เลือกแพ็ก → ยืนยัน (ราคา + ค่า Gas) → อนุมัติใน Wallet → Gold เข้า</p>
              <p className="text-xs text-rose-300">Gold ที่เติมถอนออกไม่ได้ · สกุล crypto ที่ใช้จ่ายยังไม่สรุป (❓)</p>
            </>
          ) : (
            <>
              <div className="flex gap-1">{['ซื้อ', 'ขายของฉัน', 'ประวัติ'].map((t) => <Button key={t} size="sm" color="dark" disabled>{t}</Button>)}</div>
              <p className="text-sm text-slate-300">ซื้อขายฮีโร่ NFT ระหว่างผู้เล่นด้วยเงิน crypto — ทางเดียวที่ผู้เล่นได้เงินจริงจากเกม</p>
              <p className="text-xs text-slate-400">ระดับตีบวกติดไปกับฮีโร่ · ไอเทมถอดคืน Bag · ฮีโร่ในทีมขายไม่ได้ · ค่าธรรมเนียม + Royalty แสดงก่อนยืนยัน</p>
            </>
          )}
          <Button color="gold" disabled>เชื่อม Wallet (ยังไม่เปิด)</Button>
          <p className="text-[11px] text-slate-500">หน้านี้เป็นตัวอย่าง UI เท่านั้น ยังไม่มีการชำระเงินหรือธุรกรรมจริง</p>
        </Panel>
      </div>
    </div>
  );
}
