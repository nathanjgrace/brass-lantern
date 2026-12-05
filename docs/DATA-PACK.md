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
- **memory**: the game's memory map.
  - `player` object, `location` / `score` / `moves` as *sources*, `maxScore`.
  - `roomsParent`: the object that holds every room.
  - `exits`: format (`zil-v3`, `bz-table`; more decoders as games need them), and the
    property number to direction table.
  - `attrs`: which attribute numbers mean visited, open, container, creature, takeable,
    scenery, invisible, light source, lit, weapon.
  - `stats`: player statistics (Beyond Zork), each a source with an optional maximum.
- **rooms**, keyed by object number: stable `id` slug, game `name` (validated against the
  story), optional display `title`, `region`, `map {x, y, layer}`, `art`, a one-line
  `caption` written fresh (never the game's own text), `dark`, and `auto: true` while the
  layout is a machine draft.
- **objects**, keyed by object number: `id`, `name`, `kind` (item, treasure, creature,
  scenery, door, container, vehicle), `art`, `caption`, `hidden`, creature `stats`, and
  `variants` that swap art or caption by condition (the lantern shows lit when attribute
  19 is set).
- **regions** and **layers**: names, tints, map decorations such as the house outline.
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
- The map draws only visited rooms; a visited room's exits draw stubs to "?" markers.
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
- A `startup` list (keys and lines played before the player takes over, e.g. Beyond
  Zork's `MODE`) is in the type but not yet run.
- Beyond Zork's world is partly generated at start, so its map needs a live auto-layout
  rather than fixed coordinates.
- Events (sound, a toast on the troll's death, achievements) would reuse conditions.
