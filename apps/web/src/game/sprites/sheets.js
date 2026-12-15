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
// South-east facing set (PixelLab v3, 2026-12-15).
import rogueScoutSheet from '../../assets/heroes/rogue_scout/sheet.png';
import rogueScoutPortrait from '../../assets/heroes/rogue_scout/portrait.png';
import frostRangerSheet from '../../assets/heroes/frost_ranger/sheet.png';
import frostRangerPortrait from '../../assets/heroes/frost_ranger/portrait.png';
import moonPriestessSheet from '../../assets/heroes/moon_priestess/sheet.png';
import moonPriestessPortrait from '../../assets/heroes/moon_priestess/portrait.png';
import sunPaladinSheet from '../../assets/heroes/sun_paladin/sheet.png';
import sunPaladinPortrait from '../../assets/heroes/sun_paladin/portrait.png';
import venomStalkerSheet from '../../assets/heroes/venom_stalker/sheet.png';
import venomStalkerPortrait from '../../assets/heroes/venom_stalker/portrait.png';
import dragonLancerSheet from '../../assets/heroes/dragon_lancer/sheet.png';
import dragonLancerPortrait from '../../assets/heroes/dragon_lancer/portrait.png';
import tempestArcherSheet from '../../assets/heroes/tempest_archer/sheet.png';
import tempestArcherPortrait from '../../assets/heroes/tempest_archer/portrait.png';
import abyssKnightSheet from '../../assets/heroes/abyss_knight/sheet.png';
import abyssKnightPortrait from '../../assets/heroes/abyss_knight/portrait.png';
import voidEmpressSheet from '../../assets/heroes/void_empress/sheet.png';
import voidEmpressPortrait from '../../assets/heroes/void_empress/portrait.png';
import phoenixSaintSheet from '../../assets/heroes/phoenix_saint/sheet.png';
import phoenixSaintPortrait from '../../assets/heroes/phoenix_saint/portrait.png';
import slimeSproutSheet from '../../assets/monsters/slime_sprout/sheet.png';
import slimeSproutPortrait from '../../assets/monsters/slime_sprout/portrait.png';
import thornWolfSheet from '../../assets/monsters/thorn_wolf/sheet.png';
import thornWolfPortrait from '../../assets/monsters/thorn_wolf/portrait.png';
import mossGoblinSheet from '../../assets/monsters/moss_goblin/sheet.png';
import mossGoblinPortrait from '../../assets/monsters/moss_goblin/portrait.png';
import brambleOgreSheet from '../../assets/monsters/bramble_ogre/sheet.png';
import brambleOgrePortrait from '../../assets/monsters/bramble_ogre/portrait.png';
// South-west facing set (PixelLab, 2026-12-15): faces the heroes on the left.
import shadeBatSheet from '../../assets/monsters/shade_bat/sheet.png';
import shadeBatPortrait from '../../assets/monsters/shade_bat/portrait.png';
import elderTreantSheet from '../../assets/monsters/elder_treant/sheet.png';
import elderTreantPortrait from '../../assets/monsters/elder_treant/portrait.png';
import crystalBeetleSheet from '../../assets/monsters/crystal_beetle/sheet.png';
import crystalBeetlePortrait from '../../assets/monsters/crystal_beetle/portrait.png';
import glowBatSheet from '../../assets/monsters/glow_bat/sheet.png';
import glowBatPortrait from '../../assets/monsters/glow_bat/portrait.png';
import shardGolemSheet from '../../assets/monsters/shard_golem/sheet.png';
import shardGolemPortrait from '../../assets/monsters/shard_golem/portrait.png';
import caveImpSheet from '../../assets/monsters/cave_imp/sheet.png';
import caveImpPortrait from '../../assets/monsters/cave_imp/portrait.png';
import prismSpiderSheet from '../../assets/monsters/prism_spider/sheet.png';
import prismSpiderPortrait from '../../assets/monsters/prism_spider/portrait.png';
import crystalWyrmSheet from '../../assets/monsters/crystal_wyrm/sheet.png';
import crystalWyrmPortrait from '../../assets/monsters/crystal_wyrm/portrait.png';
import sandScorpionSheet from '../../assets/monsters/sand_scorpion/sheet.png';
import sandScorpionPortrait from '../../assets/monsters/sand_scorpion/portrait.png';
import duneRatSheet from '../../assets/monsters/dune_rat/sheet.png';
import duneRatPortrait from '../../assets/monsters/dune_rat/portrait.png';
import wrappedMummySheet from '../../assets/monsters/wrapped_mummy/sheet.png';
import wrappedMummyPortrait from '../../assets/monsters/wrapped_mummy/portrait.png';
import dustDjinnSheet from '../../assets/monsters/dust_djinn/sheet.png';
import dustDjinnPortrait from '../../assets/monsters/dust_djinn/portrait.png';
import sandWormSheet from '../../assets/monsters/sand_worm/sheet.png';
import sandWormPortrait from '../../assets/monsters/sand_worm/portrait.png';
import sunPharaohSheet from '../../assets/monsters/sun_pharaoh/sheet.png';
import sunPharaohPortrait from '../../assets/monsters/sun_pharaoh/portrait.png';
import frostWispSheet from '../../assets/monsters/frost_wisp/sheet.png';
import frostWispPortrait from '../../assets/monsters/frost_wisp/portrait.png';
import iceKnightSheet from '../../assets/monsters/ice_knight/sheet.png';
import iceKnightPortrait from '../../assets/monsters/ice_knight/portrait.png';
import snowWolfSheet from '../../assets/monsters/snow_wolf/sheet.png';
import snowWolfPortrait from '../../assets/monsters/snow_wolf/portrait.png';
import yetiCubSheet from '../../assets/monsters/yeti_cub/sheet.png';
import yetiCubPortrait from '../../assets/monsters/yeti_cub/portrait.png';
import frostWitchSheet from '../../assets/monsters/frost_witch/sheet.png';
import frostWitchPortrait from '../../assets/monsters/frost_witch/portrait.png';
import glacierKingSheet from '../../assets/monsters/glacier_king/sheet.png';
import glacierKingPortrait from '../../assets/monsters/glacier_king/portrait.png';
import magmaSlimeSheet from '../../assets/monsters/magma_slime/sheet.png';
import magmaSlimePortrait from '../../assets/monsters/magma_slime/portrait.png';
import fireImpSheet from '../../assets/monsters/fire_imp/sheet.png';
import fireImpPortrait from '../../assets/monsters/fire_imp/portrait.png';
import lavaHoundSheet from '../../assets/monsters/lava_hound/sheet.png';
import lavaHoundPortrait from '../../assets/monsters/lava_hound/portrait.png';
import cinderBatSheet from '../../assets/monsters/cinder_bat/sheet.png';
import cinderBatPortrait from '../../assets/monsters/cinder_bat/portrait.png';
import flameLordSheet from '../../assets/monsters/flame_lord/sheet.png';
import flameLordPortrait from '../../assets/monsters/flame_lord/portrait.png';
import infernoDrakeSheet from '../../assets/monsters/inferno_drake/sheet.png';
import infernoDrakePortrait from '../../assets/monsters/inferno_drake/portrait.png';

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
  storm_weaver: fx48(stormWeaverSheet, stormWeaverPortrait, 9, rows(8, 8, 9, 6)),
  eclipse_reaper: fx48(eclipseReaperSheet, eclipseReaperPortrait, 9, rows(4, 8, 9, 7)),
  // South-east facing set: 8 columns, idle 4 / walk 8 / attack 8 / die 7.
  rogue_scout: fx48(rogueScoutSheet, rogueScoutPortrait, 8, rows(4, 8, 8, 7)),
  frost_ranger: fx48(frostRangerSheet, frostRangerPortrait, 8, rows(4, 8, 8, 7)),
  moon_priestess: fx48(moonPriestessSheet, moonPriestessPortrait, 8, rows(4, 8, 8, 7)),
  stone_warden: fx48(stoneWardenSheet, stoneWardenPortrait, 8, rows(4, 8, 8, 7)),
  sun_paladin: fx48(sunPaladinSheet, sunPaladinPortrait, 8, rows(4, 8, 8, 7)),
  venom_stalker: fx48(venomStalkerSheet, venomStalkerPortrait, 8, rows(4, 8, 8, 7)),
  dragon_lancer: fx48(dragonLancerSheet, dragonLancerPortrait, 8, rows(4, 8, 8, 7)),
  celestial_oracle: fx48(celestialOracleSheet, celestialOraclePortrait, 8, rows(4, 8, 8, 7)),
  tempest_archer: fx48(tempestArcherSheet, tempestArcherPortrait, 8, rows(4, 8, 8, 7)),
  abyss_knight: fx48(abyssKnightSheet, abyssKnightPortrait, 8, rows(4, 8, 8, 6)),
  void_empress: fx48(voidEmpressSheet, voidEmpressPortrait, 8, rows(4, 8, 8, 7)),
  phoenix_saint: fx48(phoenixSaintSheet, phoenixSaintPortrait, 8, rows(4, 8, 8, 7)),
};

// Monster sheets are clean (no rarity effect). Sheets without a walk row (frames 0) idle while sliding in.
// scale is relative to the procedural monster scale of that kind (normal / mini / boss).
export const MONSTER_SHEETS = {
  slime_sprout: fx48(slimeSproutSheet, slimeSproutPortrait, 9, rows(4, 0, 9, 7), { scale: 0.6, bodyHeight: 24 }),
  thorn_wolf: fx48(thornWolfSheet, thornWolfPortrait, 9, rows(8, 0, 9, 7), { scale: 0.6, bodyHeight: 30 }),
  moss_goblin: fx48(mossGoblinSheet, mossGoblinPortrait, 9, rows(8, 0, 9, 7), { scale: 0.6, bodyHeight: 32 }),
  // Shadow Forest mini boss.
  bramble_ogre: fx48(brambleOgreSheet, brambleOgrePortrait, 9, rows(4, 8, 9, 7), { scale: 0.75, bodyHeight: 27 }),
  // Shadow Forest
  shade_bat: fx48(shadeBatSheet, shadeBatPortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 25 }),
  elder_treant: fx48(elderTreantSheet, elderTreantPortrait, 8, rows(4, 0, 8, 7), { scale: 0.75, bodyHeight: 30 }),
  // Crystal Cave
  crystal_beetle: fx48(crystalBeetleSheet, crystalBeetlePortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 20 }),
  glow_bat: fx48(glowBatSheet, glowBatPortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 22 }),
  shard_golem: fx48(shardGolemSheet, shardGolemPortrait, 8, rows(4, 0, 8, 7), { scale: 0.6, bodyHeight: 28 }),
  cave_imp: fx48(caveImpSheet, caveImpPortrait, 8, rows(4, 0, 8, 6), { scale: 0.6, bodyHeight: 28 }),
  prism_spider: fx48(prismSpiderSheet, prismSpiderPortrait, 9, rows(4, 0, 9, 5), { scale: 0.75, bodyHeight: 28 }),
  crystal_wyrm: fx48(crystalWyrmSheet, crystalWyrmPortrait, 9, rows(4, 0, 9, 9), { scale: 0.75, bodyHeight: 30 }),
  // Lost Desert
  sand_scorpion: fx48(sandScorpionSheet, sandScorpionPortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 26 }),
  dune_rat: fx48(duneRatSheet, duneRatPortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 23 }),
  wrapped_mummy: fx48(wrappedMummySheet, wrappedMummyPortrait, 8, rows(4, 0, 8, 7), { scale: 0.6, bodyHeight: 30 }),
  dust_djinn: fx48(dustDjinnSheet, dustDjinnPortrait, 8, rows(4, 0, 8, 7), { scale: 0.6, bodyHeight: 28 }),
  sand_worm: fx48(sandWormSheet, sandWormPortrait, 9, rows(4, 0, 9, 9), { scale: 0.75, bodyHeight: 29 }),
  sun_pharaoh: fx48(sunPharaohSheet, sunPharaohPortrait, 8, rows(4, 0, 8, 7), { scale: 0.75, bodyHeight: 31 }),
  // Ice Castle
  frost_wisp: fx48(frostWispSheet, frostWispPortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 19 }),
  ice_knight: fx48(iceKnightSheet, iceKnightPortrait, 8, rows(4, 0, 8, 7), { scale: 0.6, bodyHeight: 30 }),
  snow_wolf: fx48(snowWolfSheet, snowWolfPortrait, 8, rows(4, 0, 8, 8), { scale: 0.6, bodyHeight: 29 }),
  yeti_cub: fx48(yetiCubSheet, yetiCubPortrait, 8, rows(4, 0, 8, 7), { scale: 0.6, bodyHeight: 30 }),
  frost_witch: fx48(frostWitchSheet, frostWitchPortrait, 8, rows(4, 0, 8, 7), { scale: 0.75, bodyHeight: 29 }),
  glacier_king: fx48(glacierKingSheet, glacierKingPortrait, 8, rows(4, 0, 8, 7), { scale: 0.75, bodyHeight: 27 }),
  // Lava Hell
  magma_slime: fx48(magmaSlimeSheet, magmaSlimePortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 27 }),
  fire_imp: fx48(fireImpSheet, fireImpPortrait, 8, rows(4, 0, 8, 7), { scale: 0.6, bodyHeight: 30 }),
  lava_hound: fx48(lavaHoundSheet, lavaHoundPortrait, 8, rows(4, 0, 8, 8), { scale: 0.6, bodyHeight: 27 }),
  cinder_bat: fx48(cinderBatSheet, cinderBatPortrait, 9, rows(4, 0, 9, 9), { scale: 0.6, bodyHeight: 26 }),
  flame_lord: fx48(flameLordSheet, flameLordPortrait, 8, rows(4, 0, 8, 7), { scale: 0.75, bodyHeight: 30 }),
  inferno_drake: fx48(infernoDrakeSheet, infernoDrakePortrait, 9, rows(4, 0, 9, 9), { scale: 0.75, bodyHeight: 29 }),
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
