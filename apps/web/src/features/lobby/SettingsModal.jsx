import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Modal } from '../../components/ui.jsx';

export default function SettingsModal({ open, onClose }) {
  const { player, act, logout } = usePlayer();
  const s = player.settings;
  const set = (patch) => act(() => api.settings(patch));
  return (
    <Modal open={open} onClose={onClose} title="SETTINGS" className="w-full max-w-sm">
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex items-center justify-between">
          <span>Sound</span>
          <Button size="sm" color={s.sound ? 'green' : 'gray'} onClick={() => set({ sound: !s.sound })}>{s.sound ? 'ON' : 'OFF'}</Button>
        </div>
        <div className="flex items-center justify-between">
          <span>Graphics (particles)</span>
          <div className="flex gap-1">
            {['low', 'high'].map((g) => <Button key={g} size="sm" color={s.graphics === g ? 'blue' : 'dark'} onClick={() => set({ graphics: g })}>{g}</Button>)}
          </div>
        </div>
        <div className="text-[11px] text-slate-500">Player ID: {player.id}</div>
        <Button color="red" onClick={() => { if (confirm('Log out? A Guest account cannot be recovered without its saved token.')) logout(); }}>Logout</Button>
        <Button color="dark" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
