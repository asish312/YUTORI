# YUTORI living universe

Open **docs/universe.html** from a downloaded checkout for a standalone visit. The textures and renderer are embedded. All three destinations open in the current tab. No external requests are needed to see the scene.

Open **docs/index.html** for the integrated demo. The Sun takes you into YUTORI. Use the orbit button to explore the map or Settings → Appearance → Replay full opening to watch the flight again. Deep links such as `?view=quick-add` and `?view=today` skip the opening.

Three 60-second stories follow light, gravity and our place in the Milky Way from an eclipse to Earth, the planets, our galaxy and its neighbours. They return to the Sun before Today. A local counter rotates the stories and each flight varies the sky, Earth longitude and camera angle. Without browser storage, the first story is random and replays rotate in memory. The distances are illustrative. The Moon returns to its selected phase after the eclipse. The cloud layers, winds and shadows are simulated from embedded maps, with no weather or location request.

- `?view=cinema` and the older `?view=light` link play the next full story. The 8-second preference keeps just the short introduction. The first frame waits for texture decoding with a bounded fallback.
- Use the top-right control to pause or resume. The corner prompt or Escape enters early. Reduced motion bypasses the flight. Manually reopening the map keeps it open.
- `voyage.js` projects seeded 3D particles and draws the light path. The hidden orbital scene pauses during opaque shots. The animation clock stops while the tab is hidden and releases the projection buffers on exit.

- Select a world or its name. The three dots open fixed destinations. Drag empty space to turn the orbits.
- The framed circle enters Zen. Use Universe settings for HTTPS addresses, reduced motion, sound and haptics. Sound and haptics start on and can be muted from the header or settings.
- The three destination names appear when exploring the map. Mercury, Venus, Mars, Jupiter, Uranus and Neptune show brief NASA-linked facts. Their textures rotate on tilted spheres lit from the Sun. Positions and sizes are illustrative.
- The sky follows the device clock. Hardware WebGL 2 draws a tone-mapped solar surface and instanced particles. Software renderers use a lighter Canvas path. Recent memory, habit and win dates affect the corresponding trails without sending data to a new service.
- Use the clock to revisit this calendar year. Select a date before adding a memory, habit or financial win. Replay moves through the year. Undo removes the latest addition. Automatic dates appear only when the optional owner library is configured.
- In the standalone and private pages, local storage holds the year, date offsets and categories on this browser origin. Anyone using the same browser profile can see them. No free text, identity, health records or amounts are read or stored by this feature. The demo keeps moments and link changes in tab storage.

## Integration

The shared scene is assembled by `universe/build.mjs`. Edit the source in this directory and run `npm run build` from the repository root. The command produces the standalone file and both existing HTML bundles. Do not edit those generated files by hand. The app signals `universeopen` after startup or when the brand is activated. A modal dialog keeps keyboard focus in the universe. The existing app animation loops yield while it is open.

The single component also powers GrowingTogether and FINORA. Use [the setup and release guide](../docs/WORLDS.md) for server configuration, access controls, optional date sync, and regenerating the embedded copies. The review server and GitHub Pages navigate to fictional demos. Private apps use the configured HTTPS destinations.

## Checks

```sh
npm ci
npm run validate
node universe/orbits.test.mjs
node universe/bridge.test.mjs
node tests/browser-smoke.mjs
```

The geometry check samples 72,960 positions and approximates label sizes. The smoke test needs Playwright Chromium. Inspect actual typography, first-load behavior, keyboard and touch interaction, frame pacing and thermal load on real devices before releasing.

## Rendering

Earth lighting uses the local clock without geolocation. Rotations and orbital speeds are accelerated. The Moon phase is an approximation based on the mean synodic month. Its phase follows the selected day during replay. FINORA moves along a wider solar orbit. A comet crosses every 47 seconds, and the tail points away from the Sun. Nearby stars connect when the pointer approaches or a moment is recorded.

[Image credits](textures/README.md) cover Earth, clouds, city lights, surface relief and the sky. Distant stars, textures, sphere coordinates and ring layers are cached. Slow frames reduce pixel and particle counts. This is an artistic illustration designed for navigation.
