# Mitey Isle: notes for whoever builds next

A three.js exploration game for iPads and PCs, played by kids and their family. See README.md for how it is put together.

## The treasure hunt
- The pirate is **Captain Quillon Quandary, the Puzzling Pirate** (name approved). The hoard is Quandary's Quarry. Names live in `src/world/story.js`.
- Six map pieces, each with its own kind of puzzle: sun (mirrors, done), mine (runaway carts, done), ice (sliding blocks and a flame, done), witch (potions that shrink and grow, done), song (stone animals that each change a tune, done), tide (linked pools of water, done). All six are done. Each piece comes with a keepsake; the six keepsakes, set in the ring at the Heart of the Labyrinth, wake the Captain (`captain.js`).
- The finale, Quandary's Quarry (`riddles.js`, `quarry.js`), mixes all six kinds in eight rooms, then the great chest: its six locks open in the order a rhyme gives. Finishing it earns the golden hat. Menus never name the Quarry until it has been finished.

## Difficulty: match this
The mirror temple was judged "good difficulty", after two harder rooms were added because the first version was a bit too easy. Every later piece should follow the same curve:
- About eight rooms. Each one introduces a single new idea, and the last two mix everything and are much harder than the rest.
- The song rooms were judged "quite tough" and made easier: the old sixth room (two birds, six stands) is now the last and hardest, with the others climbing gently to it. Do not go past that there.
- Exactly one real answer per room, proven by a script (`tools/suncheck.mjs`, `tools/railcheck.mjs`, `tools/gridcheck.mjs`). `tools/riddlegen` is the search that found the Quarry rooms. Never ship a room that has not been proven.
- Hard means thinking ahead: controls that are linked, order that matters. Never fast reflexes, never punishment. Nobody gets hurt and nothing is lost by trying.
- Biscuit helps at 60, 120 and 180 seconds without progress: two spoken hints, then a sparkle on the next thing to change (`sparkle.js`: always drawn in front, above whatever it points to). That is the "Some" setting, and the default. Players can choose Lots, Some, Few or None in Settings (`HINTS` in `settings.js`); every puzzle must time its hints with `nudge()` so that the setting works there too.
- Things should come from the world (light is caught by a lens, a cart is ridden), not appear from nowhere, and the player does the fun part by hand.
- No spoilers: menus never name a puzzle until it has been finished once. One that is only partly done can be started again from the Puzzles menu, under the name of its place on the map.

## How puzzle rooms should look
- Griselda's cellar went back to its first, simple look: low stone blocks with clutter on top, plain bright water. A busier version (tall furniture, frames round the potions, weeds over the water, shelves round the walls) was judged distracting.
- Put detail into the surface of things (separate stones, crate boards, book spines, spots on toadstools), never around or over a puzzle. Water stays plain. Low obstacles that cannot be jumped are fine.
- Water you fill to make a stepping stone is a puddle sunk into the floor, as in Griselda's cellar, never a block of standing water: pushing ice into a wall of water to step over it "made no sense". In the Quarry the linked pools have a stone floor that rises as they empty. The Quarry's water sits half a metre down, see-through and slowly rippling, because flat colour near the brim "looks too solid".
- Any song the player has to match can be heard first ("Hear the song"), and songs play gently and unhurried.

## Music
Every area uses Lyria 3.5 with a screenshot of the place as the mood (`tools/music/places`) and the `drift` rules: soft held chords, no pattern, no percussion. The cove was approved in this style ("that's better music, replace the rest"). Tracks are three minutes at most; make four takes, keep the calmest (few attacks, small loudness swing) that also loops cleanly, at about -20 LUFS. Needs the Gemini key. One track per area, matched to its theme. It must be background: light, laid back, no lead melody, three soft instruments at most (the `calm` prompt rules). Busy or tuneful tracks were rejected as distracting.

## House rules
- Every chest drawn with `chest()` can be opened and holds its own named treasure. After adding, moving or removing one, update `src/world/treasures.js` until `node tools/chestlist.mjs` finds no problems. Ids are site # number in building order and are saved, so put new chests last in their site. The Quarry's stacked chests are puzzle walls, not treasure.
- Run `npm run bake` after changing `layout.js` heights, paths, sites or tunnels, then `npm run build`.
- No enemies. Storybook look. Must run well on an iPad: Low, Medium and High graphics.
