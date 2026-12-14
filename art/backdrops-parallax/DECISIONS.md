# Decisions — Pixel Wave Dungeon backdrops (parallax layers)

- **Deliverable:** still layers, 5 areas × 4 PNG (sky, far, mid, ground). Each layer wraps in x (left edge meets
  right edge). Spec: Art_Design_v1.md §3–§5, §9.
- **Budget:** 90 min for all 5 areas.
- **Frame:** game view 640×240 (×2 on screen = 1280×480). Feet line y150. Layers: sky 640×150, far 960×150,
  mid 1280×170, ground 640×90. Camera locked per render (each layer is rendered alone, at its own width + 64 px
  seam margin; every layer px = screen px).
- **Input:** the 5 current stills of the game (480×270): authority for each area's subject and colours only.
  Composition redone for a wide, repeating strip.
- **Planes:** sky (parallax .05), far (.25), mid (.55), play/ground (1.0). Lightest light: sky/moon or crystal and
  lava glows. Darkest dark: mid trunks / pillars. Ground mid value, calm, so 32 px sprites read.
- **Shapes:** per area, 3–8 masses per layer, periodic in x with the layer width (shapes that cross an edge are
  duplicated at ±W). Hero pieces (pyramid, castle tower) once per layer, ≥15 % from the edges.
- **Forms:** far = flat/relief silhouettes; mid = relief masses, round trunks/pillars; ground = flat plane, grain.
- **Materials:** foliage clumps, stone courses, sand streaks, ice cells, basalt marks.
- **Light:** key from straight above (azimuth 90) so nothing changes along x; haze per plane in the area's air colour.
  Glows (crystals, lava) are emissive bodies baked in their layer, kept away from edges.
- **Motion:** none in the files: parallax is done by the game (tileSprite).
- **Palette:** per area from the plan (blockout palette).
- **Seam:** render W+64; the first 64 px are a dithered cross-fade with px W…W+63, so px 0 continues px W−1.
- **Alpha:** far / mid / ground keep only px whose depth is nearer than the sky (depth view).
- **Regions to check:** seam strip 16 px per layer (tiled 2× and zoomed ×4); ground band under the feet.
- **Anchor:** none
- **Out of scope:** Nightmare variants (game tint), FX particles, moon/sun as separate sprite files (kept off the sky
  strip: sky is a gradient + stars/clouds that repeat).
