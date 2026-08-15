# Procedural Level Generator Visualizer

A small browser laboratory for inspecting deterministic procedural level generation before porting the data model and algorithms to Unity/C#.

## Architecture

```text
Generation
    ↓
Level data
    ├── Three.js visualizer
    └── JSON export
            ↓
          Unity
```

Domain models and seven generation passes are plain TypeScript; they do not import Three.js. The renderer reads the immutable generation snapshots and supplies debug visuals, picking, and fallback meshes.

## Pipeline

1. Grid — creates rooms and adjacency.
2. Maze — seeded random neighbouring connections are created first; rooms still without a connection are removed before recursive-backtracker runs.
3. Validation — fixes reachability between the remaining active rooms.
4. Extra connections — adds seeded adjacent loops.
5. Status — marks one-connection rooms as dead ends, locks the configured number of furthest dead ends from the start, and assigns one key room per final while excluding the start and its neighbours.
6. Room groups — merges only fully connected 2×2, straight-three, or L-three patterns while excluding start and final rooms.
7. Geometry — creates tile occupancy, walls, and centred door openings.
8. Props — places seeded placeholders without using wall, door, clearance, occupied, or key tiles.

The same seed and settings always produce the same export. Stage selection renders stored snapshots; it never reruns generation.

## Local use

```bash
npm install
npm run dev
npm test
npm run build
```

Use the control panel to choose a seed and map settings, then click rooms to inspect their logical state. The JSON export contains settings, rooms, connections, groups, and props only—no Three.js objects.

## Assets

Optional GLBs belong in `public/models/` as `floor.glb`, `wall.glb`, and `door.glb`. Missing files automatically fall back to primitive meshes, so assets are never required for development.

## Unity mapping

The exported structures use enums, IDs, simple arrays, coordinates, and plain records so they can map directly to C# enums, classes, `List<T>`, and dictionaries. Physical representation remains outside logical connections.

## GitHub Pages

The included workflow tests and builds the app before publishing `dist` from `main`. In repository Settings → Pages, set the source to **GitHub Actions**. The Vite build uses `/MapGenerator/` on Actions, so the deployed app is served at `https://DefoNotGus.github.io/MapGenerator/`.
