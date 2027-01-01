# Keyboard Switches

A 3D mechanical keyboard you can play in the browser. Intended for testing out different Cherry MX switches. Select a switch then type on your own keyboard, click the keys or tap them. Each switch has its own sound and feel.

**[Try it live](https://finnmidd.github.io/keyboard-switches/)**

![A white 75% keyboard with blue Esc and Enter keys, and a switch menu in the corner](docs/screenshot.jpg)

It comes with MX Red, Brown, Blue, Clear, Green and Black. The sounds are cut from real recordings, except Green, which is adapted from the Blue recording. Sources and licences are in [CREDITS.md](CREDITS.md).

![The keyboard seen up close from the left, looking along the space bar](docs/screenshot-angle.jpg)

## Running it

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open the address it prints. `npm test` runs the tests, and `npm run build` puts a static site in `dist/`.

## Adding a switch

1. Put your clips in `public/sounds/`, numbered from 1:

   ```
   my-switch-press-1.wav
   my-switch-press-2.wav
   my-switch-release-1.wav
   my-switch-release-2.wav
   ```

   Each clip should hold one press or one release, with no silence at the start. Several of each stops typing from sounding repetitive; the included switches have 8 presses and 6 releases.

2. Add an entry to the list in `src/data/switches.ts`:

   ```ts
   {
     id: 'my-switch',
     name: 'My Switch',
     type: 'tactile', // linear, tactile, clicky or silent
     description: 'One short line for the menu.',
     stemColor: '#7b4d30',
     feel: { travel: 4, actuation: 2, spring: { top: 30, bottom: 60 }, bump: 12 },
     sound: recordings('my-switch', 2, 2), // number of presses, number of releases
   },
   ```

   `travel` and `actuation` are in millimetres. `spring` and `bump` are in grams; use a `bump` of 0 for linear switches.

3. If the recordings aren't yours, check that their licence allows sharing and add them to `CREDITS.md`.

The switch then appears in the menu.
