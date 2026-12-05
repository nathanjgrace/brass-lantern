# Browser Z-machine: decision record

**Decision (2026-12-05): ifvms.js ZVM 1.1.6 (MIT), driven by our own headless GlkOte.**

## What was tested
Both games ran under ZVM in Node (`test/*.test.ts`) and in headless Chromium through the
real interface (`tools/shot.mjs`), with panels driven only by reads of `vm.m`.

| | Zork I r119 (v3) | Beyond Zork r57 (v5) |
|---|---|---|
| Boots, takes commands | yes | yes, after the terminator fix below |
| Location from memory | global 0 | global 150 (also parent of object 197) |
| Score / moves | globals 1 / 2 | moves global 124, cash global 211 |
| Object tree, attributes, properties | yes (9-byte v3 entries) | yes (14-byte v5 entries) |
| Exits decoded | ZIL v3 UEXIT/NEXIT/FEXIT/CEXIT/DEXIT, doors and flags live | exit tables via props 52-63 |
| Stats | troll/thief strength, property 7 | EN ST DX IQ CM LK AC XP at 0x7799, maxima at +16 |
| Character creation (char input, arrow keys) | n/a | yes |

## Why ZVM over Bocfel (emglken WASM)
- **Memory access is the whole point.** ZVM keeps story memory in a JavaScript DataView
  (`vm.m`); reading it is one call. The emglken 0.7.2 Bocfel build exports no memory
  handle (Emscripten exports are minified, `HEAPU8` is not exposed), so reading Z-machine
  memory would need our own Emscripten build of Bocfel with an exported pointer.
- Version coverage is enough: ZVM runs versions 3, 4, 5 and 8, which covers every Zork
  and almost all Infocom and Inform games. It does not run version 6 (Zork Zero,
  Shogun, Journey, Arthur). If a v6 game is ever wanted, a custom Bocfel build is the path.
- Pure JS, MIT, no WASM toolchain, small, runs identically in Node for tests.
- Speed is not a concern for these games (a turn takes well under a millisecond).

## Known issues and our shims
1. **Line terminator bug (ifvms 1.1.6).** A line ended with plain Enter reaches
   `handle_line_input` with terminator 0 and ZVM stores 0 as the READ result. Beyond Zork
   accepts input only when the terminator is 13 or 10, so it ignores every command.
   `src/engine/story.ts` maps 0 to 13 (and Glk keycodes to ZSCII). Worth reporting upstream.
2. **glkapi.js is sloppy-mode script code** (implicit globals `Glk`, `split`), which throws
   in ES modules. `tools/vendor-glkapi.mjs` writes `src/vendor/glkapi.js`, which runs the
   unmodified source through `new Function`. A strict Content-Security-Policy without
   `unsafe-eval` would block this; GitHub Pages sets none.
3. Beyond Zork starts in its enhanced display mode, which writes room descriptions into
   its own upper window. Typing `MODE` switches to normal mode so all prose reaches our
   transcript; the pack should do this automatically after character setup.

## Not yet done
Save/restore goes through Glk file prompts into localStorage (`src/engine/dialog.ts`) but
the UI does not answer the prompt yet. Undo for v3 games (which have no undo opcode) can be
built on Quetzal snapshots ZVM already makes.
