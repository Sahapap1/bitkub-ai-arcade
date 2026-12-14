import { usePlayer } from '../../state/PlayerContext.jsx';
import { Button, Panel, PageHeader, PixelIcon } from '../../components/ui.jsx';

/**
 * Market placeholder. GDD 11: minting, wallet, tokenomics and marketplace are deferred until the
 * core game is proven. Nothing here can make a payment or a transaction.
 */
export default function MarketPage({ go }) {
  const { player } = usePlayer();
  return (
    <div className="h-full flex flex-col">
      <PageHeader title="MARKET" color="#fbbf24" onBack={() => go('lobby')} player={player} />
      <div className="flex-1 flex items-center justify-center p-4">
        <Panel className="max-w-xl w-full p-6 flex flex-col items-center gap-4 text-center">
          <PixelIcon name="chest" size={72} />
          <div className="font-pixel text-xl text-amber-300">ON-CHAIN: DEFERRED</div>
          <p className="text-sm text-slate-300">ฮีโร่ส่วนใหญ่ผูกกับบัญชี บางตัวอาจ Mint เป็น NFT ได้ในอนาคต — ระบบ Wallet, Marketplace และเศรษฐกิจ On-chain จะออกแบบหลังจากเกมหลักลงตัวแล้ว (GDD 11)</p>
          <Button color="gold" disabled>เชื่อม Wallet (ยังไม่เปิด)</Button>
          <p className="text-[11px] text-slate-500">หน้านี้ไม่มีการชำระเงินหรือธุรกรรมใดๆ</p>
        </Panel>
      </div>
    </div>
  );
}
