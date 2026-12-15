import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { BASE_W, BASE_H } from './backgrounds/backdrop.js';

/**
 * Mounts one Phaser game. `registry` values are pushed into game.registry on every change
 * (scenes listen to 'changedata'); `onReady(game)` lets the parent subscribe to game.events.
 */
export default function PhaserView({ scene, mode = 'fit', registry = {}, onReady, className = '' }) {
  const host = useRef(null);
  const game = useRef(null);
  const registryRef = useRef(registry);
  registryRef.current = registry;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const g = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host.current,
      width: BASE_W,
      height: BASE_H,
      pixelArt: true,
      backgroundColor: '#0b0a14',
      scale: { mode: mode === 'cover' ? Phaser.Scale.ENVELOP : Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      audio: { noAudio: true },
      banner: false,
      callbacks: {
        preBoot: (gm) => Object.entries(registryRef.current).forEach(([k, v]) => gm.registry.set(k, v)),
      },
      scene: [scene],
    });
    game.current = g;
    if (process.env.NODE_ENV !== 'production') window.__phaserGame = g;
    onReadyRef.current?.(g);
    return () => {
      g.destroy(true);
      game.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, mode]);

  useEffect(() => {
    const g = game.current;
    if (!g) return;
    Object.entries(registry).forEach(([k, v]) => { if (g.registry.get(k) !== v) g.registry.set(k, v); });
  });

  return <div ref={host} className={`overflow-hidden ${className}`} />;
}
