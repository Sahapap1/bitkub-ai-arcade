// Hand-made sprite sheets for heroes and monsters (replace the procedural sprite of that id).
// Sheet layout: one animation per row (idle, walk, attack, die), frames left to right, all frames the same size.
// To add a hero: put sheet.png + portrait.png in src/assets/heroes/<heroId>/ and add an entry to HERO_SHEETS.
// To add a monster: same in src/assets/monsters/<monsterId>/ and MONSTER_SHEETS (monsters face left).
import ironSquireSheet from '../../assets/heroes/iron_squire/sheet.png';
import ironSquirePortrait from '../../assets/heroes/iron_squire/portrait.png';
import forestRangerSheet from '../../assets/heroes/forest_ranger/sheet.png';
import forestRangerPortrait from '../../assets/heroes/forest_ranger/portrait.png';
import stormWeaverSheet from '../../assets/heroes/storm_weaver/sheet.png';
import stormWeaverPortrait from '../../assets/heroes/storm_weaver/portrait.png';
import eclipseReaperSheet from '../../assets/heroes/eclipse_reaper/sheet.png';
import eclipseReaperPortrait from '../../assets/heroes/eclipse_reaper/portrait.png';
import stoneWardenSheet from '../../assets/heroes/stone_warden/sheet.png';
import stoneWardenPortrait from '../../assets/heroes/stone_warden/portrait.png';
import celestialOracleSheet from '../../assets/heroes/celestial_oracle/sheet.png';
import celestialOraclePortrait from '../../assets/heroes/celestial_oracle/portrait.png';
import rookieKnightSheet from '../../assets/heroes/rookie_knight/sheet.png';
import rookieKnightPortrait from '../../assets/heroes/rookie_knight/portrait.png';
import hedgeMageSheet from '../../assets/heroes/hedge_mage/sheet.png';
import hedgeMagePortrait from '../../assets/heroes/hedge_mage/portrait.png';
import militiaGuardSheet from '../../assets/heroes/militia_guard/sheet.png';
import militiaGuardPortrait from '../../assets/heroes/militia_guard/portrait.png';
import apprenticeClericSheet from '../../assets/heroes/apprentice_cleric/sheet.png';
import apprenticeClericPortrait from '../../assets/heroes/apprentice_cleric/portrait.png';
import emberAdeptSheet from '../../assets/heroes/ember_adept/sheet.png';
import emberAdeptPortrait from '../../assets/heroes/ember_adept/portrait.png';
import emberKnightSheet from '../../assets/heroes/ember_knight/sheet.png';
import emberKnightPortrait from '../../assets/heroes/ember_knight/portrait.png';
import shadowFangSheet from '../../assets/heroes/shadow_fang/sheet.png';
import shadowFangPortrait from '../../assets/heroes/shadow_fang/portrait.png';
import slimeSproutSheet from '../../assets/monsters/slime_sprout/sheet.png';
import slimeSproutPortrait from '../../assets/monsters/slime_sprout/portrait.png';
import thornWolfSheet from '../../assets/monsters/thorn_wolf/sheet.png';
import thornWolfPortrait from '../../assets/monsters/thorn_wolf/portrait.png';
import mossGoblinSheet from '../../assets/monsters/moss_goblin/sheet.png';
import mossGoblinPortrait from '../../assets/monsters/moss_goblin/portrait.png';
import brambleOgreSheet from '../../assets/monsters/bramble_ogre/sheet.png';
import brambleOgrePortrait from '../../assets/monsters/bramble_ogre/portrait.png';

/** Rows idle/walk/attack/die with per-sheet frame counts (0 = no such animation). */
const rows = (idle, walk, attack, die) => ({
  idle: { row: 0, frames: idle, rate: 6, repeat: -1 },
  walk: { row: 1, frames: walk, rate: 10, repeat: -1 },
  attack: { row: 2, frames: attack, rate: 16, repeat: 0 },
  die: { row: 3, frames: die, rate: 10, repeat: 0 },
});

// 48×48 sheets made by assets/tools/build_sheets.py: rarity effect baked in behind the hero,
// feet at y 44 (bottom edge 45), body about 30 px tall like the 32 px sheets.
// Next.js static image imports are { src, width, height }; keep plain URL strings here.
const src = (img) => img?.src ?? img;
const fx48 = (url, portrait, columns, anims, extra = {}) => ({
  url: src(url), portrait: src(portrait), frameWidth: 48, frameHeight: 48, columns, scale: 0.75, originY: 45 / 48, bodyHeight: 30, anims, ...extra,
});

export const HERO_SHEETS = {
  rookie_knight: fx48(rookieKnightSheet, rookieKnightPortrait, 9, rows(4, 8, 9, 7)),
  hedge_mage: fx48(hedgeMageSheet, hedgeMagePortrait, 9, rows(4, 8, 9, 7)),
  militia_guard: fx48(militiaGuardSheet, militiaGuardPortrait, 9, rows(4, 8, 9, 7)),
  apprentice_cleric: fx48(apprenticeClericSheet, apprenticeClericPortrait, 9, rows(4, 8, 9, 7)),
  ember_adept: fx48(emberAdeptSheet, emberAdeptPortrait, 9, rows(4, 8, 9, 7)),
  ember_knight: fx48(emberKnightSheet, emberKnightPortrait, 9, rows(4, 8, 9, 9)),
  shadow_fang: fx48(shadowFangSheet, shadowFangPortrait, 9, rows(4, 8, 9, 9)),
  iron_squire: fx48(ironSquireSheet, ironSquirePortrait, 9, rows(4, 8, 9, 7)),
  forest_ranger: fx48(forestRangerSheet, forestRangerPortrait, 6, rows(4, 6, 6, 6)),
  stone_warden: fx48(stoneWardenSheet, stoneWardenPortrait, 9, rows(4, 6, 9, 7)),
  storm_weaver: fx48(stormWeaverSheet, stormWeaverPortrait, 9, rows(8, 8, 9, 6)),
  eclipse_reaper: fx48(eclipseReaperSheet, eclipseReaperPortrait, 9, rows(4, 8, 9, 7)),
  celestial_oracle: fx48(celestialOracleSheet, celestialOraclePortrait, 9, rows(4, 6, 9, 6)),
};

// Monster sheets are clean (no rarity effect). Sheets without a walk row (frames 0) idle while sliding in.
// scale is relative to the procedural monster scale of that kind (normal / mini / boss).
export const MONSTER_SHEETS = {
  slime_sprout: fx48(slimeSproutSheet, slimeSproutPortrait, 9, rows(4, 0, 9, 7), { scale: 0.6, bodyHeight: 24 }),
  thorn_wolf: fx48(thornWolfSheet, thornWolfPortrait, 9, rows(8, 0, 9, 7), { scale: 0.6, bodyHeight: 30 }),
  moss_goblin: fx48(mossGoblinSheet, mossGoblinPortrait, 9, rows(8, 0, 9, 7), { scale: 0.6, bodyHeight: 32 }),
  // Shadow Forest mini boss.
  bramble_ogre: fx48(brambleOgreSheet, brambleOgrePortrait, 9, rows(4, 8, 9, 7), { scale: 0.75, bodyHeight: 27 }),
};

export const sheetFor = (heroId) => HERO_SHEETS[heroId] ?? null;
export const monsterSheetFor = (monsterId) => MONSTER_SHEETS[monsterId] ?? null;
/** Monster sheets share the texture/animation namespace with heroes under the id `mon:<monsterId>`. */
export const monsterAnimId = (monsterId) => `mon:${monsterId}`;
export const sheetKey = (animId) => `sheet:${animId}`;
export const animKey = (animId, name) => `${animId}:${name}`;

function* allSheets() {
  yield* Object.entries(HERO_SHEETS);
  for (const [id, s] of Object.entries(MONSTER_SHEETS)) yield [monsterAnimId(id), s];
}

/** Phaser: queue every sheet in preload(). */
export function preloadHeroSheets(scene) {
  for (const [animId, s] of allSheets()) {
    if (!scene.textures.exists(sheetKey(animId))) {
      scene.load.spritesheet(sheetKey(animId), s.url, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
  }
}

/** Phaser: create the animations once (anims are global to the game). */
export function createHeroAnims(scene) {
  for (const [animId, s] of allSheets()) {
    for (const [name, a] of Object.entries(s.anims)) {
      const key = animKey(animId, name);
      if (!a.frames || scene.anims.exists(key)) continue;
      const start = a.row * s.columns;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(sheetKey(animId), { start, end: start + a.frames - 1 }),
        frameRate: a.rate,
        repeat: a.repeat,
      });
    }
  }
}
