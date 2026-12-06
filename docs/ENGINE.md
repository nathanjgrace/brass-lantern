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
3. Beyond Zork's enhanced display mode writes room descriptions into its own upper
   window. We leave it in that mode: the modern display reads the description out of the
   game's box (`readBox`), and the classic display draws the window as the game drew it.

4. **Tables print at column 0 (ifvms 1.1.6).** `print_table` in the upper window should
   start every row under the first; ZVM starts rows after the first at column 0. Beyond
   Zork draws its mini map this way, and it was landing on top of the description box.
   The Story's screen tap replaces `print_table` for the upper window.
5. **No font 3, reverse video or colour through Glk.** ZVM refuses font 3 and this Glk
   carries no reverse or colour. The Story taps the interpreter's own screen calls
   (`set_font`, `set_style`, `set_colour`, `set_cursor`, `split_window`, `erase_window`,
   `_print`) and records every upper-window cell in `src/engine/screen.ts`. Font-3 glyph
   bitmaps come from the pack; without them the classic display uses Unicode stand-ins.
6. **The story buffer is live memory.** ZVM uses the bytes it is given in place. Two
   machines given the same buffer share RAM, so `Story` copies the bytes for each instance.

7. **Sound effects compile to nothing.** ZVM's `@sound_effect` is a no-op. The Story swaps in
   a real call after each restart; the app plays sound 1 (beep) and 2 (boop) with Web Audio in
   a voice per machine look (`src/ui/sound.ts`). Sampled sounds (numbers 3 and up, used by
   The Lurking Horror and Sherlock) would need the games' sound files and are not played.

## Snapshots (2026-12-06)
Glk autosaves after every update, and ZVM can boot from such an autosave. `Story` turns
that into a snapshot per input request (`story.latest`), with each Story on its own Glk
instance (`createGlk()` in the vendored module). Everything else is built on it:
- **Undo** for every game, including v3 games with no undo opcode: boot from the
  previous turn's snapshot.
- **Save slots and resume after reload**: snapshots plus the interface's own memory
  (visited rooms, map positions, hint tally) in IndexedDB.
- **Peek**: `Story.peek(bytes, snapshot, 'look')` runs a command on a throwaway copy and
  returns what it printed. The location panel uses it every turn, so the room description
  is always current and costs no move. A turn including the peek takes well under 100 ms.

## Interpreter number
The header's interpreter number (and colour flag) is set at boot from the chosen classic
system: 1 DEC-20, 2 Apple IIe, 3 Macintosh, 4 Amiga, 5 Atari ST, 6 IBM PC, 8 C64. Beyond
Zork reads it at start-up and changes its own colours, key handling and screen mode.

## Not yet done
Timed input is not supported by ZVM. Version 6 games need a different engine.
The four shims above are worth reporting upstream to ifvms.
