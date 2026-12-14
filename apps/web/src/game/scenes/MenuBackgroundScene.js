import Phaser from 'phaser';
import { createBackdrop, preloadBackdrops } from '../backgrounds/backdrop.js';

/** Slowly scrolling map background behind the lobby/menus (UI doc 1.2). */
export default class MenuBackgroundScene extends Phaser.Scene {
  constructor() { super('menu-bg'); }

  preload() { preloadBackdrops(this); }

  create() {
    this.backdrop = null;
    const apply = (opts) => {
      this.backdrop?.destroy();
      this.backdrop = createBackdrop(this, opts);
    };
    apply(this.game.registry.get('bg') ?? { mapIndex: 0 });
    const onChange = (_parent, key, value) => { if (key === 'bg') apply(value); };
    this.game.registry.events.on('changedata', onChange);
    const off = () => this.game.registry.events.off('changedata', onChange);
    this.events.once('shutdown', off);
    this.events.once('destroy', off);
  }

  update(_t, dt) {
    this.backdrop?.update(dt, 12);
  }
}
