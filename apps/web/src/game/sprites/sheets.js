// Hand-made sprite sheets for heroes (replace the procedural sprite of that hero).
// Sheet layout: one animation per row, frames left to right, all frames the same size.
// To add a hero: put sheet.png + portrait.png in src/assets/heroes/<heroId>/ and add an entry below.
import villageArcherSheet from '../../assets/heroes/village_archer/sheet.png';
import villageArcherPortrait from '../../assets/heroes/village_archer/portrait.png';
import ironSquireSheet from '../../assets/heroes/iron_squire/sheet.png';
import ironSquirePortrait from '../../assets/heroes/iron_squire/portrait.png';
import forestRangerSheet from '../../assets/heroes/forest_ranger/sheet.png';
import forestRangerPortrait from '../../assets/heroes/forest_ranger/portrait.png';
import stormWeaverSheet from '../../assets/heroes/storm_weaver/sheet.png';
import stormWeaverPortrait from '../../assets/heroes/storm_weaver/portrait.png';
import eclipseReaperSheet from '../../assets/heroes/eclipse_reaper/sheet.png';
import eclipseReaperPortrait from '../../assets/heroes/eclipse_reaper/portrait.png';

const STANDARD_ROWS = {
  idle: { row: 0, frames: 4, rate: 6, repeat: -1 },
  walk: { row: 1, frames: 6, rate: 10, repeat: -1 },
  attack: { row: 2, frames: 6, rate: 16, repeat: 0 },
  die: { row: 3, frames: 6, rate: 10, repeat: 0 },
};

/** Rows idle/walk/attack/die with per-hero frame counts. */
const rows = (idle, walk, attack, die) => ({
  idle: { row: 0, frames: idle, rate: 6, repeat: -1 },
  walk: { row: 1, frames: walk, rate: 10, repeat: -1 },
  attack: { row: 2, frames: attack, rate: 16, repeat: 0 },
  die: { row: 3, frames: die, rate: 10, repeat: 0 },
});

// 48×48 sheets made by assets/tools/build_sheets.py: rarity effect baked in behind the hero,
// feet at y 44 (bottom edge 45), body about 30 px tall like the 32 px sheets.
const fx48 = (url, portrait, columns, anims) => ({
  url, portrait, frameWidth: 48, frameHeight: 48, columns, scale: 0.75, originY: 45 / 48, bodyHeight: 30, anims,
});

export const HERO_SHEETS = {
  iron_squire: fx48(ironSquireSheet, ironSquirePortrait, 9, rows(4, 8, 9, 7)),
  forest_ranger: fx48(forestRangerSheet, forestRangerPortrait, 6, rows(4, 6, 6, 6)),
  storm_weaver: fx48(stormWeaverSheet, stormWeaverPortrait, 9, rows(8, 8, 9, 6)),
  eclipse_reaper: fx48(eclipseReaperSheet, eclipseReaperPortrait, 9, rows(4, 8, 9, 7)),
  village_archer: {
    url: villageArcherSheet,
    portrait: villageArcherPortrait,
    frameWidth: 32,
    frameHeight: 32,
    columns: 6,
    // Display scale relative to the procedural 20 px heroes (32 px frame ≈ 1.5× at normal size).
    scale: 0.75,
    anims: STANDARD_ROWS,
  },
};

export const sheetFor = (heroId) => HERO_SHEETS[heroId] ?? null;
export const sheetKey = (heroId) => `sheet:${heroId}`;
export const animKey = (heroId, name) => `${heroId}:${name}`;

/** Phaser: queue every sheet in preload(). */
export function preloadHeroSheets(scene) {
  for (const [heroId, s] of Object.entries(HERO_SHEETS)) {
    if (!scene.textures.exists(sheetKey(heroId))) {
      scene.load.spritesheet(sheetKey(heroId), s.url, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
  }
}

/** Phaser: create the animations once (anims are global to the game). */
export function createHeroAnims(scene) {
  for (const [heroId, s] of Object.entries(HERO_SHEETS)) {
    for (const [name, a] of Object.entries(s.anims)) {
      const key = animKey(heroId, name);
      if (scene.anims.exists(key)) continue;
      const start = a.row * s.columns;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(sheetKey(heroId), { start, end: start + a.frames - 1 }),
        frameRate: a.rate,
        repeat: a.repeat,
      });
    }
  }
}
