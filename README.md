# Bridges of the Ages

A 3D bridge building game that climbs through the ages. Build a bridge, press Go, and see who makes it across.

**Play:** https://nightmarishwolf.github.io/bridges-of-the-ages/

## What is in it

- **Stone Age**, 8 levels: log road, timber, vines (only pull) and stone (only likes being squeezed).
- **Bronze Age**, 4 levels: bronze beams, and a ship that you have to build over.

The two sides of a bridge are joined by crossbars. They are solid: leave headroom, or traffic gets stuck.

## Controls

| | |
|---|---|
| Drag from a joint, or click one joint then the next | Place a piece |
| 1 to 5 | Choose a material |
| Right-click a piece | Remove it |
| Right-drag, wheel, Shift + right-drag | Orbit, zoom, pan |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| M, E, B, H | Move, erase, build, hint |
| Space | Start or stop the test |

## Working on it

There is no build step. `npm start` serves the folder at http://localhost:8080, and `npm test` checks that every level can be beaten by its own stored solution within budget.

- `js/physics.js`: materials, vehicles and the simulation. No drawing in here.
- `js/levels.js`: ages, levels and solutions. **New ages and levels go here.**
- `js/models.js`, `js/scene.js`: models, landscape, camera.
- `js/main.js`: menus, building tools, results.

Uses [three.js](https://threejs.org) (MIT), kept in `vendor/`.
