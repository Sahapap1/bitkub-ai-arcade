import { useState } from 'react';
import { PROTOTYPE, RARITY_COLOR, RARITY_LABEL } from '@pwd/shared/constants';
import { AREAS, stageInfo, areaUnlocked, stageUnlocked, buildStage } from '@pwd/game-rules';
import { usePlayer } from '../../state/PlayerContext.jsx';
import { api } from '../../services/api.js';
import { Button, Panel, PageHeader, HeroPortrait, Currency } from '../../components/ui.jsx';
import { monsterImage } from '../../game/sprites/pixelArt.js';

const SPA = PROTOTYPE.STAGES_PER_AREA;

export default function AdventurePage({ go }) {
  const { player, act } = usePlayer();
  const frontier = Math.min(player.maxStage, player.highestStage + 1);
  const [stage, setStage] = useState(frontier);
  const [areaIndex, setAreaIndex] = useState(stageInfo(frontier).areaIndex);
  const [busy, setBusy] = useState(false);
  const info = stageInfo(stage);
  const mult = PROTOTYPE.stageMultiplier(stage) * PROTOTYPE.areaMultiplier(info.areaIndex);
  const team = player.team.map((uid) => player.heroes.find((h) => h.uid === uid)).filter(Boolean);
  const bossPreview = info.bossDef ? buildStage(stage, 1).at(-1)[0] : null;

  const start = async () => {
    setBusy(true);
    const ok = await act(() => api.startRun(stage));
    setBusy(false);
    if (ok) go('run');
  };

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="ADVENTURE" color="#fb923c" onBack={() => go('lobby')} player={player} />
      {player.run && (
        <div className="mx-4 mt-3 px-panel p-2 flex items-center gap-3">
          <span className="font-pixel text-orange-300 animate-pulse">● RUN</span>
          <span className="text-sm">Stage {player.run.current.stage} · ชนะ {player.run.pending.victories} · แพ้ {player.run.pending.defeats}</span>
          <div className="flex-1" />
          <Button color="orange" size="sm" onClick={() => go('run')}>ดู Run ▶</Button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex gap-3 p-3">
        {/* Areas (GDD 6.2 / 6.3) */}
        <Panel className="w-56 shrink-0 p-2 flex flex-col gap-1.5">
          {AREAS.map((a, i) => {
            const open = areaUnlocked(i, player.highestStage);
            const cleared = player.highestStage >= (i + 1) * SPA;
            return (
              <button key={a.id} type="button" disabled={!open} onClick={() => setAreaIndex(i)}
                className={`text-left p-2 border-2 ${areaIndex === i ? 'border-amber-300 bg-white/10' : 'border-line bg-black/30'} ${open ? 'hover:bg-white/10' : 'brightness-50 grayscale'}`}>
                <div className="flex items-center gap-2"><span className="text-xl">{a.icon}</span><span className="text-sm font-bold">{a.name}</span></div>
                <div className="text-[11px] text-slate-400">AREA {i + 1} · Stage {i * SPA + 1}–{(i + 1) * SPA} {cleared ? '✅' : open ? '' : '🔒'}</div>
              </button>
            );
          })}
          <p className="text-[10px] text-slate-500 mt-auto">Area ถัดไปเปิดเมื่อเคลียร์ Stage สุดท้ายและชนะ Area Boss</p>
        </Panel>

        {/* Stages of the selected area */}
        <Panel className="flex-1 p-3 flex flex-col gap-3">
          <div className="font-pixel text-sm text-amber-300">{AREAS[areaIndex].nameEn} · {AREAS[areaIndex].name}</div>
          <div className="grid grid-cols-10 gap-2">
            {Array.from({ length: SPA }, (_, k) => {
              const s = areaIndex * SPA + k + 1;
              const si = stageInfo(s);
              const unlocked = stageUnlocked(s, player.highestStage);
              const cleared = s <= player.highestStage;
              return (
                <button key={s} type="button" disabled={!unlocked} onClick={() => setStage(s)}
                  className={`relative aspect-square border-2 font-pixel text-xs flex flex-col items-center justify-center ${stage === s ? 'border-white bg-orange-500/40' : cleared ? 'border-emerald-600 bg-emerald-900/40' : unlocked ? 'border-amber-300 bg-amber-500/20 animate-pulse' : 'border-line bg-black/40 text-slate-600'}`}>
                  {si.boss === 'area' ? '👑' : si.boss === 'mid' ? '💀' : ''}
                  <span>{s}</span>
                  {cleared && <span className="absolute -top-1.5 -right-1.5 text-[10px]">✅</span>}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-black/30 p-3 flex flex-col gap-1">
              <div className="font-pixel text-white">STAGE {stage} {info.boss && <span className="text-rose-400">{info.boss === 'area' ? 'AREA BOSS' : 'BOSS'}</span>}</div>
              <div className="text-slate-300">{info.waves} Wave · Monster Lv {info.level}</div>
              <div className="flex items-end gap-1 mt-1 flex-wrap">
                {info.area.pool.map((m) => <img key={m.id} src={monsterImage({ ...m, kind: 'normal' })} alt={m.name} title={`${m.name} (${m.dmgType === 'magic' ? 'เวท' : 'กายภาพ'})`} className="pixelated w-9" />)}
                {bossPreview && <img src={monsterImage(bossPreview)} alt={bossPreview.name} title={bossPreview.name} className="pixelated w-14 ml-2" />}
              </div>
              {bossPreview && <div className="text-xs text-rose-300">{bossPreview.name}{info.returning ? ' (กลับมาแข็งแกร่งขึ้น)' : ''} · {bossPreview.skill?.name}</div>}
            </div>
            <div className="bg-black/30 p-3 flex flex-col gap-1">
              <div className="font-pixel text-white">รางวัลต่อการชนะ</div>
              <Currency icon="gold" value={Math.round(PROTOTYPE.BASE_GOLD * mult)} className="text-amber-300" />
              <div className="text-blue-300 text-xs font-pixel">+{Math.round(PROTOTYPE.BASE_EXP * mult)} EXP ทุกตัวในทีม</div>
              <div className="text-xs text-slate-300">อุปกรณ์ {PROTOTYPE.EQUIP_DROP_ROLLS} ครั้ง × {Math.round((PROTOTYPE.EQUIP_DROP_CHANCE + (info.boss ? PROTOTYPE.EQUIP_BOSS_BONUS : 0)) * 100)}%{info.boss && ' (โบนัสบอส)'}</div>
              <div className="flex gap-2 text-[10px]">
                {Object.entries(PROTOTYPE.AREA_RARITY_WEIGHTS[info.areaIndex]).filter(([, w]) => w > 0).map(([r, w]) => <span key={r} style={{ color: RARITY_COLOR[r] }}>{RARITY_LABEL[r]} {w}%</span>)}
              </div>
              <div className="text-[10px] text-slate-500">แพ้ = ไม่ได้รางวัล และลอง Stage เดิมใหม่อัตโนมัติ</div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="bg-black/70 border-t-3 border-line px-4 py-3 flex items-center gap-4">
        <div className="flex gap-1">
          {team.map((h) => <HeroPortrait key={h.uid} heroId={h.heroId} size={40} star={h.star} level={h.level} />)}
          <Button size="sm" color="dark" onClick={() => go('heroes')} className="ml-1">จัดทีม</Button>
        </div>
        <div className="text-sm">
          <div>เริ่มที่ <span className="font-pixel text-amber-300">Stage {stage}</span> แล้วไปต่ออัตโนมัติเมื่อชนะ</div>
          <div className="text-slate-400 text-xs">หยุดได้ทุกเมื่อ (มีผลหลังจบ Stage ปัจจุบัน) · Offline ได้สูงสุด 8 ชั่วโมง</div>
        </div>
        <div className="flex-1" />
        <Button color="orange" size="lg" disabled={busy || Boolean(player.run) || !team.length} onClick={start}>▶ START</Button>
      </div>
    </div>
  );
}
