import { usePlayer } from '../../state/PlayerContext.jsx';
import { Button, Modal } from '../../components/ui.jsx';

export default function InviteModal({ open, onClose }) {
  const { player, notify } = usePlayer();
  const code = player.id.slice(-8).toUpperCase();
  return (
    <Modal open={open} onClose={onClose} title="INVITE FRIENDS" className="w-full max-w-sm">
      <p className="text-sm text-slate-300 mb-3">ระบบเชิญเพื่อนและรางวัลการเชิญจะเปิดใน Phase ถัดไป (UI doc 2.2 — รอสรุปรายละเอียด)</p>
      <div className="flex items-center gap-2 mb-4">
        <span className="font-pixel text-xl text-emerald-300 bg-black/40 px-3 py-1 border-2 border-line">{code}</span>
        <Button size="sm" color="green" onClick={() => navigator.clipboard?.writeText(code).then(() => notify('คัดลอกโค้ดแล้ว', 'ok'))}>Copy</Button>
      </div>
      <Button color="dark" onClick={onClose}>ปิด</Button>
    </Modal>
  );
}
