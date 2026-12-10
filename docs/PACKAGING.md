# Packaging decision: browser first, `.exe` maybe later

Decided by Dylan, 2026-12-10: no Godot. Stay in the browser; consider a full `.exe` eventually if it is necessary.

## Where we are
The whole game is one file, `dist/game.js`, plus `index.html` and the data packs. It runs by opening `index.html` or serving the folder. The simulation (`src/sim`, `src/core`) has no browser code in it and runs in Node, which is how all the tests work. The only browser parts are the canvas drawing, the UI and the sound.

## The plan
1. **Now to Alpha: browser only.** Everything improves in one place and a playtester needs nothing but a link or a folder. The simulation stays deterministic and free of the DOM.
2. **When an `.exe` is worth it:** a Steam or itch release, play with no internet, or wanting saves and mods in a normal folder. Not before the Slice is proven fun.
3. **How, when the time comes (not built, not tested here):**
   | Option | Size | Good | Bad |
   |---|---|---|---|
   | Wrap in **Electron** | about 150 MB | Works the same as Chrome, easiest, Steam tools exist | Big download |
   | Wrap in **Tauri** | about 10 MB | Small, fast | Uses the system web view (small differences between machines), needs a Rust toolchain |
   | **PWA** (install from the browser) | none | Free, works offline | Not a real `.exe`, no Steam |
   My recommendation when we get there: Electron, because it behaves exactly like the browser we test in. These sizes are from general knowledge; I have not built either here.

## What to keep true now so the `.exe` is cheap later
- No DOM in `src/sim` and `src/core` (already a rule; `CLAUDE.md`).
- All content in `data/packs/` as data, so mods and a different folder layout are easy.
- Saves must be exportable to a file (today it is browser storage; add export and import before Alpha).
- No network calls; sound and graphics through standard browser APIs.
- Keyboard and mouse only, with a settings and hotkey sheet (on the roadmap).
- Keep the frame cost low: the sim runs at 20 steps a second in about 0.4 ms a step in tests, so there is lots of room for better graphics.

## What would change the decision
A need for much better graphics than canvas can do (then use WebGL in the same browser game, still no engine change); heavy audio work; or a publisher requirement. None of these exist today.
