import { useState } from 'react';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { Button, Panel, PageHeader, PixelIcon } from '../../components/ui.jsx';

/**
 * Market (UI doc 7): Gold top-up with crypto and Hero NFT trading. Both need wallet + smart
 * contracts (Phase 3), so this screen is a non-functional preview: no payment is possible here.
 */
export default function MarketPage({ go }) {
  const { player } = usePlayer();
  const [tab, setTab] = useState('topup');
  return (
    <div className="h-full flex flex-col">
      <PageHeader title="MARKET" color="#fbbf24" onBack={() => go('lobby')} player={player} />
      <div className="flex gap-1 px-4 pt-3">
        <Button color={tab === 'topup' ? 'gold' : 'dark'} onClick={() => setTab('topup')}>เติม Gold</Button>
        <Button color={tab === 'nft' ? 'gold' : 'dark'} onClick={() => setTab('nft')}>ตลาด Hero NFT</Button>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <Panel className="max-w-xl w-full p-6 flex flex-col items-center gap-4 text-center">
          <PixelIcon name="chest" size={72} />
          <div className="font-pixel text-xl text-amber-300">COMING IN PHASE 3</div>
          {tab === 'topup' ? (
            <p className="text-sm text-slate-300">เติม Gold ด้วยคริปโตผ่าน Wallet — แพ็กเกจราคาและเหรียญที่รับจะสรุปภายหลัง (UI doc 7.2)</p>
          ) : (
            <p className="text-sm text-slate-300">ลงขาย / ซื้อ NFT Hero ระหว่างผู้เล่น ระดับตีบวกติดไปกับตัวฮีโร่ · Free Hero ขายไม่ได้ (UI doc 7.3)</p>
          )}
          <div className="grid grid-cols-3 gap-2 w-full opacity-50">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-black/40 border-2 border-dashed border-line flex items-center justify-center text-xs text-slate-500">ตัวอย่างรายการ</div>)}
          </div>
          <Button color="gold" disabled>เชื่อม Wallet (ยังไม่เปิด)</Button>
          <p className="text-[11px] text-slate-500">หน้านี้เป็นตัวอย่าง UI เท่านั้น ยังไม่มีการชำระเงินหรือธุรกรรมจริง</p>
        </Panel>
      </div>
    </div>
  );
}
