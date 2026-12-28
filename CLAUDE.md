# Mitey Isle: notes for whoever builds next

A three.js exploration game for iPads and PCs, played by kids and their family. See README.md for how it is put together.

## The treasure hunt
- The pirate is **Captain Quillon Quandary, the Puzzling Pirate** (name approved). The hoard is Quandary's Quarry. Names live in `src/world/story.js`.
- Six map pieces, each with its own kind of puzzle: sun (mirrors, done), mine (runaway carts, done), ice (sliding blocks and a flame, done), witch (potions that shrink and grow, done), song (stone animals that each change a tune, done), tide (linked pools of water, done). All six are done; the way into Quandary's Quarry itself is not built yet.

## Difficulty: match this
The mirror temple was judged "good difficulty", after two harder rooms were added because the first version was a bit too easy. Every later piece should follow the same curve:
- About eight rooms. Each one introduces a single new idea, and the last two mix everything and are much harder than the rest.
- Exactly one real answer per room, proven by a script (`tools/suncheck.mjs`, `tools/railcheck.mjs`, `tools/gridcheck.mjs`). Never ship a room that has not been proven.
- Hard means thinking ahead: controls that are linked, order that matters. Never fast reflexes, never punishment. Nobody gets hurt and nothing is lost by trying.
- Biscuit helps at 60, 120 and 180 seconds without progress, never sooner: two spoken hints, then a sparkle on the next thing to change.
- Things should come from the world (light is caught by a lens, a cart is ridden), not appear from nowhere, and the player does the fun part by hand.
- No spoilers: menus never name a puzzle until it has been finished once.

## Music
The cove uses Lyria 3.5 with a screenshot of the place as the mood (three minutes at most) and the `drift` rules: soft held chords, no pattern, no percussion. Waiting to hear if that style is approved before using it elsewhere. The other areas are still Lyria 4 (`tools/music`, needs the Gemini key). With Lyria 4 always ask for a five minute track, it costs the same as a short one, and use as much of it as will loop seamlessly. One track per area, matched to its theme. It must be background: light, laid back, no lead melody, three soft instruments at most (the `calm` prompt rules). Busy or tuneful tracks were rejected as distracting.

## House rules
- Run `npm run bake` after changing `layout.js` heights, paths, sites or tunnels, then `npm run build`.
- No enemies. Storybook look. Must run well on an iPad: Low, Medium and High graphics.
