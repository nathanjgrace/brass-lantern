# Brass Lantern

A modern web front end for classic text adventures: the real story file running
unmodified in a browser Z-machine, with panels (the room in the game's own words beside a
picture, a hand-drawn-style map, inventory, creatures, character stats, graduated hints)
driven by reading interpreter memory every turn, never by parsing prose. Each game gets a
data pack; see `docs/DATA-PACK.md`.

Two displays, switchable at any time: **Modern** (dark, light or automatic) and
**Original**, which shows only what the game itself drew, in the look of a machine of the
time (DEC PDP-10 terminal, TRS-80, Apple II, Atari 800, Commodore 64, IBM PC, Macintosh,
Atari ST, Amiga, Unix terminal). Undo, save slots and resume-after-reload work for every
game. Suggested commands are off by default and count as hints when used.

Status: prototype. Zork I is public; Beyond Zork runs privately for development.

## Run
Node lives in `.tools/` (not committed). From this folder:
```
export PATH=$PWD/.tools/node-v26.14.0-linux-x64/bin:$PATH
npm install
npm run dev                       # http://<box>:5180/?game=zork1
npm test                          # headless play-throughs of both games
npm run check                     # TypeScript
PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/e2e.mjs   # the interface, in a real browser
PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/shot.mjs out.png zork1 "open mailbox;n"
```
Zork I (MIT) ships in `public/stories/`. Other story files are read from `private/stories/`
by the dev server only (`/local/stories/...`). Pushing to `main` deploys to GitHub Pages.

## Layout
- `src/zmachine/zmem.ts`: Z-machine memory decoder (v3 and v4+).
- `src/engine/`: ZVM wrapper with snapshots, headless GlkOte, screen model, save-file store.
- `src/pack/`: pack types, exit decoders, per-turn state and condition evaluator.
- `src/ui/`: Preact interface. `src/ui/systems.ts`: the machine looks.
- `public/packs/zork1/`: the Zork I pack and its art.
- `tools/`: pack building and screenshot tools. `test/`: Node tests.
- `docs/`: engine decision, data-pack format.
- `private/` (git-ignored): story files, the Beyond Zork pack, scratch.

## Artwork
Pictures are made ahead of time, never while you play, and each one is looked at before it
goes into a pack. They come from Pollinations.ai (free, no account, one image every 45
seconds). A room's brief is a shared style, a line of setting (underground, lantern light,
no windows: the things a description takes for granted) and the game's own description of
the room; a thing's brief comes from what the game says when you examine it.
```
node tools/harvest.ts <pack.json> <story> <start script or -> <out.json>   # the game's own descriptions
node tools/art-gen.mjs public/packs/zork1                     # fetch what is missing (slow, resumable)
PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/art-sheet.mjs public/packs/zork1 private/review   # contact sheets
node tools/art-review.mjs public/packs/zork1 --ok 1,2,5-9 --no 3,4   # rejected ones are drawn again
PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/art-convert.mjs public/packs/zork1   # approved only
```
Rooms can have pictures per state (`variants`: the rug moved, the trap door open), drawn
with the same seed as the base picture so the scene stays recognisable. Where there is no
approved picture the interface shows none, rather than a guess.

## Maps
`node tools/layout.ts tools/zork1-layout.json private/rooms-draft.json private/layout-preview`
plans every sheet of a game's map from the full exit graph (src/pack/layout.ts), then
`python3 tools/build-zork1-pack.py private/rooms-draft.json > public/packs/zork1/pack.json`.
Regions a game generates at run time are planned by the same code in the browser.

## Rights
Zork I-III are MIT-licensed (Microsoft, 2025-11-20). Beyond Zork's story file, the Lore
and Legends of Quendor text and art, and the original InvisiClues stay out of this
repository; hints and captions here are written fresh.
