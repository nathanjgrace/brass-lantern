# Web front end for classic text adventures: Brass Lantern

## Pitch
"A reference to, reimagining, and (re)introduction to text-based gaming for 2027." The
same game engine, a crisp modern interface, and a framework other old games (Z-machine
files plus an enrichment layer) or new works can be put into. Origin: the handoff brief
at ~/if-solver/WEB-REIMAGINING-BRIEF.md.

## Decisions so far
- 2026-12-06: project name Brass Lantern, repository `brass-lantern`. Zork I public on
  GitHub Pages; Beyond Zork private. Deploy key recommended for push access.
- 2026-12-05: browser Z-machine is ifvms ZVM (docs/ENGINE.md). Tested Zork I and Beyond
  Zork in Node and Chromium, reading memory each turn.
- 2026-12-05: data-pack format proposed (docs/DATA-PACK.md), Zork I pack drafted.
- 2026-12-05: interface: three columns (scene and "you see" / story / map, compass,
  creature, character, carrying), inventory and hints as flyouts, full-map callout.
  Dark "lantern-lit" theme, Literata for story text, Cinzel for titles, Inter for UI.
- Art for now is drawn-in-code SVG placeholders in one style.

- 2026-12-06 (after Nathan's first play): layout rethought around Beyond Zork's enhanced
  mode. Main column: the room (picture, name, the game's own description, things here)
  above the story and prompt. Side column: map, character, inventory, always visible.
  The room is named and described in one place only.
- Map redrawn as boxes with exits leaving from the side walked, curved links for crooked
  routes, arrowheads for one-way, loops for exits that return. No animation beyond the pan.
- Suggested commands and untried exits are off by default; using suggestions counts as
  a hint. Clicking a thing types its name and never sends.
- "Original" display with ten machine looks; "Modern" has dark, light and auto.
- Menu: save, load, undo, restart, title screen, display, text size, help toggles,
  transcript download. Title screen with Continue from the autosave.
- Every room gets a picture from the scene kit (vector pieces composed per room) until
  finished art exists.

- 2026-12-06 (second round): maps are planned ahead from the whole exit graph (offline
  for fixed geography, in the browser for generated regions) and split into sheets;
  off-compass links take the facing side and carry a direction letter. The story shows
  room descriptions again (brief on return, as the game does). Carried items open a card
  with a large picture and the game's examine text. Pictures come from Pollinations.ai
  in one "aged 1980s gamebook plate" style, with per-state variants for rooms.

- 2026-12-06 (third round): three columns. Left: picture, things here, inventory. Centre: room
  name and description as a header exactly as tall as its text, then story and prompt on one
  centred text column. Right: map, encounter, character. Beyond Zork's map is drawn from the
  game's own map data. No fade mask on the scrolling story (it made scrolling stutter).

## Open questions for Nathan
1. Art source: an image model he runs or pays for, commissioned art, or vector art drawn
   in code (what exists now).
2. First public game: Zork I public with Beyond Zork as a private showcase, or Beyond Zork
   only for now.
3. Repository name(s) and access from the box (fine-grained token or deploy key).
4. Hosting: GitHub Pages, or served from the box for now.

## Next
Save/restore and undo UI, Beyond Zork startup and live auto-map, curated Zork I map and
art for the whole surface, a story picker for player-supplied files, mobile layout pass.
