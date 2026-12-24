# Wayne's Wild Catch

A small, relaxing 2D fishing game for phones, played in portrait. Tap to cast, wait
for a bite, tap to set the hook, then tug at the right moments to land the fish.

Plain JavaScript modules and WebGL2: no dependencies and no build step. The pixel
art is defined in code, so there are no image files.

## Run

```
npm start
```

Then open http://localhost:5173. The page must be served over HTTP; opening
`index.html` straight from disk will not load the modules.

To play on a phone on the same Wi-Fi, run `npm start -- --host 0.0.0.0` and open
`http://<your computer's address>:5173` on the phone.

`npm test` runs the fishing-logic tests (no browser needed).

## Controls

- The game opens on a title screen; the first tap starts it.
- Tap or click anywhere, or press Space/Enter.
- While waiting, a tap reels the line back in empty.
- If you miss a bite the line stays in the water and another fish may come along.
- Once a fish is hooked it struggles: a marker slides up and down a meter, and you
  tap while it is inside the gold zone. Each good tug fills a pip and drags the fish
  closer; fill them all to land it. Common fish take 2 tugs, uncommon 3, rare 4 and
  legendary 5, and the marker moves faster for rarer fish. Three bad tugs, or 14
  seconds without landing it, and the fish breaks free.

## Tuning

Everything about how the game plays is in `src/config.js`: wait time, bite
probability, reaction window, the struggle (tugs needed, marker speed, zone size,
misses allowed, time limit), cast and reel durations, scene layout, hint and toast
behaviour, and the cost of the lighting (`lighting.rays` and `lighting.steps`; lower
them if a phone struggles).

Everything about how it looks is in `src/render/scene.js`: surface colours, the sun,
the lantern, sky light, how fast water absorbs light, and how many brightness steps
the lighting is snapped to.

## How the picture is made

1. The scene is drawn, unlit, into a small frame 144 pixels wide. Every pixel gets a
   colour and a material: air, water, solid, glow, or thin.
2. A WebGL2 shader lights that frame with ray-marched global illumination
   (`src/render/light/shaders.js`). Each pixel takes direct light from the sun and
   the lantern through shadow rays, and gathers sky light and bounced light by
   marching rays in all directions. A ray that hits a surface picks up that surface's
   lit colour from the previous frame, so light bounces and carries colour. Water
   absorbs light with distance, which darkens the depths and lets the hull cast a
   shadow below itself.
3. The result is snapped to a few brightness steps and scaled up with hard edges.

Browsers without WebGL2 show the same pixel art unlit; the game still plays.

## Structure

```
index.html, styles.css     page, play area and HUD styling
src/config.js              all tunable values
src/main.js                wires everything together, runs the frame loop
src/core/                  StateMachine and EventBus (generic, reusable)
src/game/                  rules: FishingGame (the state machine), fish table, GameState
src/input/                 touch, mouse and keyboard to one "action"
src/animation/             FishingRig: poses for boat, rod, line, bobber, fish; waves; effects
src/render/Renderer.js     draws a frame and hands it to the lighting
src/render/scene.js        colours and lights for the dusk scene
src/render/pixel/          pixel buffer, sprite type, the sprites themselves
src/render/draw/           backdrop, water, boat, tackle, effects
src/render/light/          global illumination shader, WebGL plumbing, unlit fallback
src/ui/                    Hud: counter, toast, hints; TitleScreen
tests/                     logic tests
tools/serve.mjs            local static server
```

The game rules never touch the screen. `FishingGame` is driven by `action()` and
`update(dt)` and announces what happened on the event bus (`cast`, `landed`,
`nibble`, `bite`, `hooked`, `struggleStart`, `tug`, `tugMiss`, `struggleWon`,
`missed`, `reelEarly`, `caught`, `state`). Its states are Idle, Casting, Waiting,
FishBiting, Struggling, Reeling and FishCaught. The rig and
the HUD listen to those events; the renderer draws whatever pose the rig is in.

## Where future features attach

- **More species:** add an entry to `src/game/fish.js` (name, `weight` for how often
  it bites, `rarity`, colours, and a `shape`). To give it a new silhouette, draw one
  in `src/render/pixel/fishShapes.js`.
- **Collection and inventory:** store the fish in `GameState.recordCatch`.
- **Save data:** `GameState` takes saved data in its constructor and has `toJSON()`;
  save on the `caught` event and load in `main.js`.
- **Rod upgrades:** `FishingGame` reads its numbers from the config object it is
  given, so an upgrade is a modified copy of `CONFIG.fishing`.
- **Boats and locations, day/night, weather:** a scene is one object (colours plus
  lights) passed to `Renderer`. Another time of day is another scene: move the sun,
  change the sky light, turn the lantern up. New boats are new sprites in
  `src/render/pixel/sprites.js`.
