# Bridges: Ages

A 3D bridge building game that climbs through the ages. Build a bridge, press Go, and see who makes it across.

**Play:** https://nightmarishwolf.github.io/bridges-of-the-ages/

## What is in it

- **Stone Age**, 8 levels: log road, timber, vines (only pull) and stone (only likes being squeezed).
- **Bronze Age**, 8 levels: bronze beams, and a ship that you have to build over.
- **Iron Age**, 8 levels: catapults keep firing at the bridge, on one side and then the other, which twists it. Chains.
- **Middle Ages**, 8 levels: drawbridges that winches must raise for a passing ship.
- **Age of Sail**, 8 levels: storm gusts shove and twist the bridge. Masts and ropes.
- **Age of Steam**, 8 levels: long trains with an engine that pounds the rails. Steel.
- **Electric Age**, 8 levels: live wires. Metal that joins a live point to the ground shorts out, so insulate with wood or rope. Trams.
  From here on traffic wanders: you build your own elevators and jumpers out of springs, pistons and winches.
- **Modern Age**, 8 levels: rush hour during earthquakes. Cables.
- **Space Age**, 8 levels: gravity flips, and magnetic wheels pull the bridge up with them. Carbon.
- **Far Future**, 8 levels: portals. Whatever goes in one comes out of the other at the same speed. Hover trains and giant robots.
- **The Void**, 10 levels: the last age, where all things and time end. Every map is about 540 m long, goes through all ten ages, offers every material and sends 50 of the heaviest vehicles.
- **Bridges: Worlds**, 20 levels: a portal on the map that opens after the last Far Future level. Here bridges are fully 3D: roads curve, and every joint goes anywhere. The first world is the Brass Isles, floating islands full of brass and steam. Parts unlock along the way and then work in every level, and players build their own machines: winches, pistons, weights on pulleys, propellers and stop signs, each worked by a button from 1 to 9 during the test.

The title screen runs real bridges, one age after another: your own where you have beaten a level of that age, otherwise a stored solution. Its scenes are `SHOW` in `js/main.js`.

The menu is a world map: one road from the Stone Age to the Space Age, broken by the river of every level. Finished rivers show the bridge you built. At the end of the Modern Age a ship carries you to the Space Age.

The two sides of a bridge are joined by crossbars. They are solid: leave headroom, or traffic gets stuck. The Crossbar tool takes one off: nothing can hit it any more, but the pieces at that joint hold half as much and the bridge twists there.

Pieces normally go on both sides at once. With the side button they go only in the foreground or only in the background, for half the price, weight and strength, and new joints then exist on that side alone. That is for bracing the side that gets hit: a load on one side also twists the bridge. A boulder flies past pieces on the other side, and a joint on one side has no crossbar. Adding the other half of a piece makes it an ordinary one.

When something breaks, the piece that failed first is marked in red, during the test and afterwards in the editor, with what did it: stretched, squeezed, twisted, burned or swept away. Click the label to hide it.

## Music

The world map, every age but the Void, and the Brass Isles have their own tracks, made by NightmarishWolf with Suno. To give a new age a track, put the file in `audio/` and add one line to `TRACKS` in `js/music.js`.

## Controls

| | |
|---|---|
| Left-drag, wheel, arrow keys, hold A or D on the map | Travel along the road |
| Drag from a joint, or click one joint then the next | Place a piece |
| Options, at the bottom left, or O | Every tool, undo, the hint and the sound. The button names what is switched on. On a computer every button shows its key |
| Shift + drag a joint | Move it, whichever tool is on |
| 1 to 6 | Choose a material |
| Right-click a piece | Remove it. Where pieces overlap, the road goes last |
| Hold the left button (or a finger) where there is no joint, and drag | Move the camera |
| Middle-drag | Turn the camera around the bridge |
| Double middle click in Worlds | Focus on that spot |
| Hold W, A, S, D | Pan the camera |
| Wheel | Zoom, towards the pointer |
| Two fingers together, pinch | Turn the camera, zoom (touch screens). With Select, two fingers move it |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| N | Anchor, only in the Void: a last resort that fixes an anchor in mid-air, 5 on each map |
| M, E, B, H | Move, erase, build, hint (the numbers in a hint are the materials, and the material buttons show the same numbers) |
| Q | Build on both sides, only in the foreground, or only in the background |
| C, then drag a box, then click | Select that part of the bridge and place a copy of it |
| F, V with pieces selected | Flip them left to right, or upside down |
| Ctrl+X, Delete with pieces selected | Cut them to put them somewhere else, or delete them |
| X, then click a joint | Take its crossbar off, or put it back |
| J, then click a joint | Split it, so that it opens for ships (Middle Ages). Click a piece's number to choose its side |
| G | Turn the grid off, to put joints anywhere, or back on |
| R | Back to the straight view from the front, which every level and test starts in |
| Space | Start or stop the test |
| T during a test | Stress colours on or off |
| + and − during a test | Faster, slower |
| 1 to 9 during a test in Worlds | Work your machines |
| P in Worlds, then drag from joint to joint | Trace: a guide line. Drag its blue grip to bend it into an arch or a road path, pick a material, and Fill (Enter) builds it |
| Wheel while placing road in Worlds | Raise or lower that piece. Ctrl and wheel still zooms |

## The apps

`android/` and `desktop/` wrap the game in apps for Android and Windows: full screen, playable offline, with their own fonts. `android/build.sh` makes an `.apk` and the `.aab` for Google Play; `desktop/build.sh` makes the Windows installer, with Electron. Both say what they need. `android/test.sh` tests saving and updating without a phone.

- The apps keep progress in their own files, reached from the game through `window.BridgesApp`.
- At every start they look at `main` here and fetch the game files that changed, for the next start. So a change to the game reaches the apps by itself, and only a change inside `android/` or `desktop/` needs a new version of the app. A version of the game that twice fails to reach the title screen is dropped again. New folders are included by themselves; `tools/gamefiles.sh` has the rule.
- The app on Google Play is the 'ages' edition: the ten ages with an end screen after the Far Future, without the Void and Worlds. The app itself says so (`edition()`), and `ONLY_AGES` in `js/main.js` acts on it, so updates keep it that way. The website, the Windows app and the `.apk` have everything.
- The Android app fetches the music once after install, to keep the download small.
- Always sign the Android app with the same key, or phones and Google Play refuse the update.

The logo is `logo/icon.svg`; `node logo/render.mjs` makes every icon from it. What the apps do with data is in [PRIVACY.md](PRIVACY.md).

## Working on it

There is no build step. `npm start` serves the folder at http://localhost:8080, and `npm test` checks that every level can be beaten by its own stored solution within budget.

- `js/physics.js`: materials, vehicles and the simulation. No drawing in here.
- `js/levels.js`: ages, levels and solutions. **New ages and levels go here.**
- `js/stand.js`: stands buildings and trees on the land as it is drawn. Anything new in the landscape should go through it; `test/stand.test.js` finds what hangs in the air.
- `js/scenery.js`: the look of each age. `js/vehicles.js`: Iron Age and later vehicles.
- `js/models.js`, `js/scene.js`: bridge pieces, early vehicles, landscape, camera.
- `js/map.js`: the world map. It builds itself from the levels, so new ones appear on it.
- `js/grid.js`: where joints may go, with the grid on or off.
- `js/main.js`: menus, building tools, results.

Uses [three.js](https://threejs.org) (MIT), kept in `vendor/`.

Each age also has a side road with four much harder levels. It leaves the main road on the map and opens once all eight of the age's levels are done.

When a level is replaced it gets a new id, `was` with the old one (so nothing a player opened locks again) and `fresh: true` for a star on the map.

`js/movers.js` finds the machines in a design; levels only have to offer the materials. Road that hangs on nothing but `piston`, `winch`, `spring`, `damper` and ropes is a platform: drivers stop in its middle, a piston then doubles its length and a winch halves it, and the next one waits until it is back. A `spring` with an end on a road joint throws whatever is right over it. The more springs and the lighter the vehicle, the higher. On levels with `lift` (a ship) pistons and winches follow the ship's timetable instead. `reach: { winch: 20 }` lets a level's pieces be longer than usual. An elevator level needs a rise of at least 1.2 m for every metre of gap, because traffic can climb anything gentler on ordinary road.

Long levels can be journeys: a pier with `land: true` is an island to drive over, `leap` can hold one jump or several, `pace: [[x, speed], ...]` changes the speed of traffic along the way, and `wind: { first, every, push, lift }` brings gusts.

`live: [[x, y], ...]` makes anchors carry current, and `wires: [[x1, y1, x2, y2], ...]` strings live lines through the air. `wiring()` in `js/physics.js` finds what is live and what is shorted.

`portals: [{ from: [x, y], to: [x, y] }, ...]`, in the order they are driven through, moves traffic from one place to another. Both points are at road height and should be anchors. `Sim.warp()` moves every wheel on its own, so a train can be half here and half there. With portals, `pace` counts the distance along the way as if there were none.

Two kinds of road replace elevators, on the Void's first map so far. `gear` (Cog road) grips every wheel, so traffic drives up walls, and `boost` (Booster) sends whatever leaves its end flying at exactly its own speed. `isRoad(m)` is true for every kind of road. On a level, `flow: true` means drivers never stop to wait for each other before a jump, and `free: true` means nothing but bracing holds a structure stiff: every joint swivels, also under platforms. Levels without `free` hold pistons and hoisted platforms straight.

The Void's maps are in `js/void.js`. A gap over 200 m makes a map huge: the simulation then sorts pieces by place and stops moving vehicles that have reached the end. `zones: [[x, age], ...]` says which age begins where, `trail` is the line the camera follows up and down, `cliffs: { l, r }` and a pier's `edge: { l, r }` are the outlines of banks and islands as `[how far out, height]` from the top down, and a boulder can have `from: [x, y]`, the height `y` it aims at, and `sky: true` for a meteor. A `noBuild` zone with a fifth value of 1 lets ropes through. `land: [{ p: [[x, y], ...] }]` is land of any shape, clockwise from the top left: floating rocks, overhangs, necks. `convoy: true` lets a platform take as many vehicles as fit on it, and makes drivers wait until the landing of a jump (`leap`) is clear. The map menu shows these maps as small models.

In Worlds, every level has a fixed number (`no`, 1 to 20) and `UNLOCK` in `physics3.js` says with which number a part arrives. Parts on a joint live in `design.parts`; `key` is their button. A level with `starts` and `ends` has several roads in and out: each vehicle drives the shortest built way to its own flag, and `design.hubs` are the junctions. In Worlds, red anchors stay put and purple ones sit on a rock that drifts. Bridges: Worlds lives in `worlds/` and is only loaded when opened. It has its own 3D engine (`physics3.js`), so changes there never touch the ages. Maps are data in `level.js`, and their worked bridges, which the Hint button shows, are in `solutions.js`. `node tools/worlds.js w3` plays one; add `prune` to look for a cheaper one and save it. Its levels save as `w1` to `w8` next to the others.

Vehicles can have several `bodies` joined by a `hinge` or a loose `pole` (see `VEHICLES` in `js/physics.js`). Hinges only turn in the ages listed in `HINGED`; elsewhere, and on levels with `stiff: true`, the same vehicle drives as one solid piece.

Every level hides a broom that can be clicked. `node tools/brooms.js` finds a place for levels that have none, or whose place stopped working because the landscape changed, and writes `js/brooms.js`. Run it after adding a level or changing scenery; `npm test` checks that each broom is out of sight at first and can be found by turning the camera. Name level ids after it to move those brooms.
