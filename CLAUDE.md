# modern-if

Home of Brass Lantern (README.md), and space on the claude box for working through Nathan's ideas about modern interactive fiction: design notes, prototypes, experiments.
Separate from ~/if-solver, which plays classic Z-machine games. Don't read or edit if-solver from here unless Nathan asks.

## Layout
- `ideas/`: one markdown file per idea, with the pitch, open questions and decisions so far.
- The web front end (README.md) lives at the top level: `src/`, `public/packs/`, `tools/`,
  `test/`, `docs/`. `private/` is git-ignored and holds story files and the Beyond Zork pack.

## Tooling
- Node is installed inside the project at `.tools/node-v26.14.0-linux-x64` (git-ignored);
  put its `bin` on PATH per command. Playwright's Chromium is in `.tools/pw`
  (set `PLAYWRIGHT_BROWSERS_PATH`). Nothing is installed system-wide.
- `tools/shot.mjs` starts Vite and Chromium and tears both down; don't leave dev servers running.
- Art: `tools/art-gen.mjs <pack dir>` fetches from Pollinations at one image per 45 s (run it in the
  background, it resumes), then `tools/art-convert.mjs <pack dir>`. Raw files live in `private/art-raw/`.
  Beyond Zork's prompts and builder are `private/packs/beyondzork/art-src.py` and `build.py`.
- Before pushing: `npm run check`, `npm test`, and `node tools/e2e.mjs` (18 browser checks). Pushing to
  `main` redeploys the public site, so only push work that passes all three.
- Beyond Zork for development: `?game=beyondzork` on the dev server; `private/bz-start.txt` holds a
  script that gets through character set-up for `tools/shot.mjs`.

## Rights
Beyond Zork's story file and pack, Lore and Legends material and InvisiClues text never go
into git or a public build. Hints and captions are written fresh.

## Box limits
- The box has 6 GB RAM shared by every project, and this project's service is capped at 1.5 GB. Don't leave browsers or long jobs running, and put a timeout on anything heavy.
