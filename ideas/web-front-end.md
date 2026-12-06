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
