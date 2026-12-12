# Afterburn

**[Play Afterburn in your browser ↗](https://afterburn-racing.vercel.app/)** · [Controls](#controls) · [Run locally](#run-locally)

[![The red Vortex GT boosting through Neon Harbor at night](docs/cover.jpg)](https://afterburn-racing.vercel.app/)

Afterburn is a single-player 3D racing game for the browser. Race five rivals across 20.6 km of point-to-point roads, chase your best time, or spend a run trying to fly through every sky ring.

## First run

Pick **Azure Coast** and start a **Quick Race**. Hold **W** to accelerate. Line up with the yellow arrows for a burst of speed, then steer right toward the first cyan ramp. Hold **Shift** and **W** in the air to climb. Fly through the ring to refill your boost tank.

Try **Time Trial** for a solo run, or pick **Free Drive** to practice flips without a clock. The **Garage** lets you rotate the Vortex GT, Nova RS and Apex XR, try six paint colors, and equip your favorite. Your choice, best times and wins stay in your browser.

## Courses

| Preview | Route | Distance | Difficulty | Conditions |
| --- | --- | ---: | --- | --- |
| <img src="assets/track0.jpg" width="154" alt="Palm trees and a suspension bridge"> | **Azure Coast** | 3.64 km | Easy | Day |
| <img src="assets/track1.jpg" width="154" alt="Red sandstone cliffs at sunset"> | **Ember Mesa** | 3.98 km | Medium | Sunset |
| <img src="assets/track2.jpg" width="154" alt="A lakeside run beneath snowy peaks"> | **Alpine Rush** | 4.03 km | Hard | Day |
| <img src="assets/track3.jpg" width="154" alt="A waterfront road lit by neon towers"> | **Neon Harbor** | 4.39 km | Medium | Night |
| <img src="assets/track4.jpg" width="154" alt="Pines and a moonlit mountain road"> | **Midnight Pass** | 4.61 km | Hard | Night |

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate, brake or reverse | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Boost | Hold Shift |
| Powerslide | Hold X while steering |
| Jump | Space |
| Double jump | Press Space again in the air with no direction held |
| Flip | Hold a direction and press Space again in the air |
| Pitch up or down | W / S in the air |
| Air roll | Q / E |
| Change camera or recover the car | C / R |
| Pause or resume | Esc or P |
| Toggle sound or fullscreen | M / F |

**On touchscreens**, turn your device sideways and use the left buttons to steer. Hold the accelerator on the right and tap Jump twice while steering to flip. You can reset the car from the pause menu.

**Running low on boost?** Release Shift to recharge. Powersliding charges the tank faster.

## Run locally

Use Node.js 22 or 24 with npm and a WebGL 2 browser. The build and tests have been run on Node.js 24.

```sh
git clone https://github.com/akshdeeps001/afterburn.git
cd afterburn
npm ci
npm test
npm run build
```

Open `dist/index.html` in your browser after building. The file includes the game, fonts and course previews, so you can copy it to another computer and play offline. If the frame rate drops, select **Settings → Graphics → Performance**.

## How it works

- [Driving simulation](src/drive.js) runs at 120 fixed steps per second. It handles tire grip, drift, airborne thrust, directional flips and the five rivals.
- [Route data](src/routes.js) defines each course with headings and elevation changes. [World generation](src/world.js) places the road, scenery, checkpoints, launch ramps and rings along it.
- [Car geometry](src/car.js) builds the body panels, wheels, brake lights and animated exhausts in Three.js. [The camera](src/view.js) follows the car and widens the view as it gains speed.
- [Web Audio](src/audio.js) synthesizes the engine, shifts, tire noise, boost and race cues locally.
- [Driving tests](sim-tests/test.mjs) simulate three driving strategies on every course and check jumps, flips, boost and recovery.

## Deploy

[The Vercel configuration](vercel.json) installs the locked dependencies, runs `npm run build` and serves `dist/`. Any static host can serve the same folder. The game needs no backend or API keys.

The build embeds the MIT license for Three.js and the SIL Open Font License for Barlow and Barlow Condensed in the generated HTML.
