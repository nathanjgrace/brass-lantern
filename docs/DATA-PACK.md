# Data pack format (proposal, `mif-pack/1`)

A data pack is everything the interface knows about one game that the story file does not
say itself. The story file always runs unmodified; the pack only tells the interface where
to look in memory and how to present what it finds. Working example:
`public/packs/zork1/pack.json`. Types: `src/pack/types.ts`. Evaluator: `src/pack/state.ts`.

## Layout on disk
```
packs/<id>/
  pack.json        manifest, memory map, rooms, objects, hints
  art/rooms/*.svg|webp     scene art, 16:10
  art/objects/*.svg|webp   item art, square
  art/creatures/*.svg|webp creature art, square
```
Public packs live in `public/packs/` and ship with the site. Private packs (Beyond Zork)
live in `private/packs/` and are only served by the dev server; they never enter git.

## Sections of pack.json
- **story**: release and serial the pack was written for (checked against the header, so a
  pack never silently runs against the wrong release), file name, `bundled` or
  `player-supplied`, licence.
- **description**: where the current room's text comes from. `look` (default): a LOOK
  on a throwaway copy of the machine each turn. `box`: the game draws its own description
  window (Beyond Zork) and the interface reads it from the screen model.
- **map** (see also `chart()` in src/pack/nativemap.ts: with `source: "native"` the interface lays every room out
  once from the game's exit tables and passage lengths, so rooms never move as you walk, and shows the
  rooms next door as blank boxes): `showUnexploredExits`, on only when the game itself shows exits (Beyond Zork).
  `source: "native"` draws the map from the game's own map data (src/pack/nativemap.ts follows
  Beyond Zork's CLOSE-MAP walk: visited rooms, exits the designers marked, and their chosen
  passage lengths), so the layout always agrees with the game's own map; the small map uses
  the game's 17 by 11 window and the full map keeps walking through every visited room.
- **font3**: a JSON file of 8x8 glyph bitmaps for font 3, for games that use it.
- **memory**: the game's memory map.
  - `player` object, `location` / `score` / `moves` as *sources*, `maxScore`, extra
    top-bar `meters`, and `started`: a condition that is true once title pages and
    character set-up are over (until then the interface shows the game's own screen).
  - `roomsParent`: the object that holds every room.
  - `exits`: format (`zil-v3`, `bz-table`; more decoders as games need them), and the
    property number to direction table.
  - `attrs`: which attribute numbers mean visited, open, container, creature, takeable,
    scenery, invisible, light source, lit, weapon, worn, wielded.
  - `stats`: player statistics (Beyond Zork), each a source with an optional maximum.
- **rooms**, keyed by object number: stable `id` slug, game `name` (validated against the
  story), optional display `title`, `region`, `map {x, y, layer}`, finished `art` or a
  `scene` recipe for the scene kit (backdrop, pieces, sky), and `auto: true` while the
  layout is a machine draft. Rooms the pack does not place are laid out live as the
  player walks; rooms with neither art nor a recipe get a scene chosen from their name.
- **objects**, keyed by object number: `id`, `name`, `kind` (item, treasure, creature,
  scenery, door, container, vehicle), `art`, `caption`, `hidden`, creature `stats`, and
  `variants` that swap art or caption by condition (the lantern shows lit when attribute
  19 is set).
- Rooms may carry **variants**: pictures for particular states, each with a condition,
  first match wins. **nameArt** maps displayed room names to pictures for rooms a game
  names only when it generates them. `art/manifest.json` lists every picture with the
  prompt it was generated from.
- **regions** and **layers**: names, tints, map decorations such as the house outline. A region may carry
  `art`, shown for its rooms that have no picture of their own.
- **documents**: what came in the box (`title`, `file` relative to the pack, optional `note`); listed in
  the menu and opened in a viewer on request.
- **hints**: sections of questions. Each question has `when` (the puzzle is in play, so
  the question appears), optional `done` (solved, so it dims), and graduated `clues`,
  vaguest first, stored rot13 so reading the file does not spoil anything by accident.

## Sources (where a number comes from)
`{"global": n}`, `{"addr": "0x7799", "size": 2}`, `{"prop": 7, "obj": "troll"}` (or the
object the stat belongs to), `{"const": n}`; any of them can be `signed`.

## Conditions (hints, variants, later: events and achievements)
JSON, composable: `all`, `any`, `not`, `here`, `visited`, `seen`, `carrying`, `in`,
`within`, `attr`, `open`, `value` (source, op, number), `score`, `moves`, `flag`.
`visited` is true if the game's own visited bit is set or the interface saw the player
there; `seen` is tracked by the interface (the object was listed in a panel).
Ids refer to rooms and objects by slug; `player` is built in.

## Spoiler rules the interface follows
- The map draws only rooms the player has stood in. Exits not yet tried are drawn only
  when the pack or the player turns that on.
- Suggested commands are off until the player turns them on, and each use is counted
  with the hints.
- Conditional exits that are still shut are never shown (the Stone Barrow stays secret).
- Hint questions appear only when `when` holds.

## Building a pack
1. `node tools/zdump.ts story [filter]` lists objects, attributes and properties.
2. `node tools/rooms.ts story <roomsParent> <format>` lists rooms with decoded exits.
3. `node tools/bootstrap-pack.ts story anchors.json` lays out the map from hand anchors
   and seeds, breadth-first along exits; curate the result by hand.
4. Find attribute and global meanings by diffing memory across a few turns
   (see `private/visit.mjs` style scripts) or from released source.

## Open points
- Events (sound, a toast on the troll's death, achievements) would reuse conditions.
