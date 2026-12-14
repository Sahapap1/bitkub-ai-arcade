Deliverable: still — five battle backdrops, one per Area of Pixel Wave Dungeon (scene=<area>)
Anchor: none

FRAME      480×270, the game's own base resolution (Phaser pixelArt at 480×270, shown at whole scales) — 1 art px = 1 game px.
           Smallest thing that must read: a 32 px hero (archer / paladin sheets) standing on the ground band; the backdrop
           itself has no figures. Side view, camera level, horizon around y .55–.62.
OPENING VIEW  one frame (scene 1×1).
INPUT      words only: the game's five Area names and their old flat colour schemes (sky, far, mid, ground, accent,
           fx in packages/game-rules/data/areas.js) — authority for subject and colour mood. Dropped: the old ridge
           and rectangle shapes.
PLANES     sky (z 1) · far (.67) · mid (.33) · play ground (0). The play ground band y .79–1.0 is where heroes (left,
           x .25–.45) and monsters (right, x .6–.85) stand: CALM, mid-dark, low contrast, so 32 px sprites read on it.
           Darkest dark: the mid plane's trunks / rocks; lightest light: the sky glow or the area's emitter.
           HUD panels sit over the top-left and top-right corners: nothing important there.
           No near (fore) plane: the game draws every sprite over the whole backdrop, so a foreground frame would
           sit behind the heroes and read wrong (the plan's near-plane line stays for that reason).
SHAPES     per area 9–14 masses; recurring things (trees, crystals, pillars, columns, towers) are a group, each instance
           its own box. Edges broken: scallop for foliage, chip for rock/ice, wobble for dunes.
FORMS      sky flat in bands · far relief · mid round (trunks, pillars, columns) or relief (rocks) · ground plane with
           horizon (pitch 70) so its pattern foreshortens.
MATERIALS  forest: moss clumps, bark streaks · cave: rock cells, crystal facets (emissive) · desert: sand streaks,
           sandstone courses · ice: snow clumps, ice cells, castle courses · lava: basalt ridged, lava cracks emissive.
LIGHT      forest: cool moon key from the upper left, behind, teal haze; glowing mushrooms (cyan lamps)
           cave: very low key, purple haze; crystals are the lights (cyan + magenta)
           desert: high warm sun from the upper right, warm haze, no lamps
           ice: pale cold key from the upper right, blue haze; one warm castle window lamp
           lava: red-orange key from below-left (the lava), smoky haze; lava pools and a lava fall are lamps
MOTION     none: still (the game adds its own drifting particles on top)
PALETTE    per area: the plan's ramps + sky tones + lit tones, built by blockoutScene; ≤ 256 each.
FORMAT     still PNG per area, 480×270, captured with shot.mjs --t 0 --strict, copied into apps/web/src/assets/backdrops/.
           BANNED: figures, text, copying any existing game's backgrounds. QA: the ground band under the heroes,
           the mid-plane masses, the sky's bands, the emitters' pools.

ROUND NOTES (deliberate, against the round's advice)
- "flat light" / "FLAT PLANE — play" on the ground band: kept on purpose. The ground is where the game's 32 px
  heroes and monsters stand; it is held calm (one pitched plane, a soft pattern, little light range) so the sprites,
  which carry their own painted light, read on it. Contrast lives above the ground line.
- No near plane: see PLANES.
