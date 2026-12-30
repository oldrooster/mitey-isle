# Mitey Isle

A 3D exploration game for iPad and PC. You are Mitey, a young pirate captain, and the whole illustrated map (`public/map.jpg`) is a place you can walk, climb, glide, dive and sail around. There are no enemies and nothing to lose: 40 places to find, and a red flag on the map for each one so you can travel back. Doors open and houses have rooms inside, 35 islanders have something to say, and six hidden places wait behind doors in the cliffs (look for the skull).

## Controls

| | iPad | Keyboard and mouse |
| --- | --- | --- |
| Move | Drag on the left side | W A S D or arrows, Shift to sprint |
| Look | Drag on the right side, pinch to zoom | Mouse, wheel to zoom |
| Jump, then glide | Jump, then again in the air | Space, then Space again |
| Climb | Walk into any cliff or wall | Same. C lets go |
| Dive | Hold the down arrow while swimming | Hold C, Space to rise |
| Open doors, talk, push, board the boat | Gold button when close | E |
| Undo a move, start a room again | Buttons on screen, in rooms that have them | Z, R |
| Sprint | Double arrow (stays on) | Shift |
| Spyglass, map, menu | Buttons on screen | Hold Q, M, Esc |

Gamepads work too. Spirals of warm air lift the glider. On an iPad, use Share, then Add to Home Screen, to play full screen.

## Graphics settings

Menu, Settings. **High**, **Medium** and **Low** change view distance, plant and tree detail, shadows, water, textures and resolution, and can be switched while playing. "Adjust sharpness to keep it smooth" lowers the resolution a little whenever the frame rate drops. iPads start on Medium.

## Run it

```
npm install
npm run dev      # local server with live reload
npm run build    # static site in dist/
npm run preview  # serve dist/
npm run bake     # rebuild public/world/island.bin after changing the layout
```

## Put it online with GitHub Pages

1. On GitHub open Settings, Pages, and set Source to **GitHub Actions** (once).
2. Push. `.github/workflows/deploy.yml` builds and publishes the game.

## How it is put together

- `src/world/layout.js` is the island: coast, regions, mountains, paths, tunnels, buildings and landmarks, all in the pixel coordinates of the map image. Move something there, run `npm run bake`, and the world and the in-game map stay in step.
- `tools/bake.mjs` turns the layout into terrain (erosion, graded paths, building pads, materials, shading).
- `src/world/worker.js` builds terrain chunks, plants and buildings off the main thread. `src/world/world.js` loads them around Mitey, picks their level of detail and unloads what is far behind her.
- `src/world/sites/` and `src/world/flora.js` model every building, ship, tree and coral in code. `src/player/` holds Mitey, her movement and her boat.
- `src/world/doors.js` runs every door, `src/world/sites/interiors.js` furnishes the rooms, `src/world/sites/hidden.js` builds the hidden places, and `src/world/folk.js` lists the islanders and their lines.
- The Runaway Railway hides the second map piece. `src/world/railway.js` holds the cart puzzles as plain data and rolls the carts, `src/world/minecarts.js` runs the levers, carts, gates and the last ride, and `src/world/sites/railway.js` builds the mine and the trestle. After changing a puzzle, run `node tools/railcheck.mjs`: it proves every room has exactly one answer.
- The Frozen Observatory and Griselda's Cellar hide the third and fourth map pieces. Both are eight rooms of squares and share one engine. `src/world/ice.js` and `src/world/potions.js` hold the rules and the rooms as plain text grids, with no graphics. `src/world/gridsolve.js` finds the answer from any position, `src/world/gridrooms.js` runs a room (moves, undo, start again, hints, doors), and `src/world/frozen.js` and `src/world/cellar.js` add what is special to each, finales included. The walls come from `src/world/sites/griddungeon.js` and the floor plan from `src/world/gridplan.js`. After changing a room, run `node tools/gridcheck.mjs`: it tries every move from every position and proves the room has one answer.
- The Singing Pyramid and the Drowned Palace hide the fifth and sixth, and use the same engine. `src/world/songs.js` (animals that each change a song, vines that carry it) and `src/world/tides.js` (pools, taps, barrels and stones) are the rules and the rooms; `src/world/choir.js` and `src/world/palace.js` draw them and hold the finales. The song a stone ear wants can be heard at any time (`listen()` in `choir.js`, and in `quarry.js` for its singing gates), and `BEAT` in `choir.js` is the tempo of every song. `gridcheck` proves these rooms too, by trying every arrangement of the animals or every move with the water.
- Each map piece has a keepsake beside it (`KEEPS` in `src/world/story.js`, models in `src/world/keepsakes.js`). `src/world/captain.js` is the ring of six pedestals at the Heart of the Labyrinth, and the opening show once all six are placed: Captain Quandary rises out of the ground and his mouth is the way down.
- Quandary's Quarry is the finale, on the same engine. `src/world/riddles.js` holds the rules (sunlight, ice, carts, potions, songs and pools together) and the eight rooms, `src/world/quarry.js` runs them and the great chest, and `src/world/sites/quarry.js` furnishes the vault. `node tools/gridcheck.mjs quarry` proves the rooms. `tools/riddlegen` searches for new ones.
- Deep inside a grid dungeon the island is not drawn at all (`World.seal`), which keeps those rooms near 60 draw calls.
- Menu, Puzzles lists the dungeons finished at least once and any that are under way, and starts one again from the front door. One not finished yet goes by the name of its place on the map, and one not started is not listed, so no secret is spoiled. Map pieces already found are kept.
- Treasure chests: `chest()` in `src/world/sites/common.js` puts a solid block and a mark into a site, and `src/world/chests.js` draws every chest, swings the lid and sends the coins flying. `src/world/treasures.js` says what is in each one and which area it counts for. `node tools/chestlist.mjs` checks that every chest on the isle has a treasure. Opening all of them turns the glider gold.
- Music: one track per area, made with Lyria 3.5 from a screenshot of the place (`tools/music/places`). `tools/music/prompts.json` has the prompts, `gen.py` makes a raw take, `loop.py` finds the longest clean loop and cuts it into 20 second pieces in `public/music`, `check.py` compares the join with the track's own bar lines, and `loops.json` records what was used. `src/core/score.js` streams the pieces and blends between areas. After replacing a track, raise its number in `V` in `score.js`. Without a network, a synthesised shanty plays instead.
- The Temple of the Sun hides the first treasure map piece. `src/world/sunmaze.js` holds the mirror puzzles as plain data, `src/world/suntemple.js` runs the mirrors, light and gates, and `src/world/sites/suntemple.js` builds the rooms. After changing a puzzle, run `node tools/suncheck.mjs`: it proves every room has exactly one solution. The sky lens in the courtyard is aimed freely by the player (`steer` and `probe` in `suntemple.js`).
- `src/world/story.js` holds the treasure story, including the pirate's name.
- `node tools/zcheck.mjs` lists surfaces that overlap in the same plane and could flicker.
- `src/core/settings.js` has the numbers behind High, Medium and Low.
- `tools/textures.py` made the painted textures in `public/tex` with an image model. You only need it to make new ones.
