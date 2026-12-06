# Brass Lantern

A modern web front end for classic text adventures: the real story file running
unmodified in a browser Z-machine, with panels (scene art, map with fog of war, inventory,
creatures, character stats, graduated hints) driven by reading interpreter memory every
turn, never by parsing prose. Each game gets a data pack; see `docs/DATA-PACK.md`.

Status: prototype. Zork I opening is enriched; Beyond Zork runs privately for testing.

## Run
Node lives in `.tools/` (not committed). From this folder:
```
export PATH=$PWD/.tools/node-v26.14.0-linux-x64/bin:$PATH
npm install
npm run dev                       # http://<box>:5180/?game=zork1
npm test                          # headless play-throughs of both games
npm run check                     # TypeScript
PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/shot.mjs out.png zork1 "open mailbox;n"
```
Zork I (MIT) ships in `public/stories/`. Other story files are read from `private/stories/`
by the dev server only (`/local/stories/...`). Pushing to `main` deploys to GitHub Pages.

## Layout
- `src/zmachine/zmem.ts`: Z-machine memory decoder (v3 and v4+).
- `src/engine/`: ZVM wrapper, headless GlkOte, save-file store.
- `src/pack/`: pack types, exit decoders, per-turn state and condition evaluator.
- `src/ui/`: Preact interface.
- `public/packs/zork1/`: the Zork I pack and its art.
- `tools/`: pack building and screenshot tools. `test/`: Node tests.
- `docs/`: engine decision, data-pack format.
- `private/` (git-ignored): story files, the Beyond Zork pack, scratch.

## Rights
Zork I-III are MIT-licensed (Microsoft, 2025-11-20). Beyond Zork's story file, the Lore
and Legends of Quendor text and art, and the original InvisiClues stay out of this
repository; hints and captions here are written fresh.
