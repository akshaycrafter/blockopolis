# PLAN.md — Isometric City Builder (Kenney Industrial Kit)

## Step 0 — Research Findings

### GLB inspection (all 35 models loaded successfully)
| Category | Files | Size range (units) | Footprint | Base Y | Pivot |
|----------|-------|-------------------|-----------|--------|-------|
| Buildings | building-a..t.glb (20) | 0.88–2.48 x, 0.72–1.93 y, 0.91–2.11 z | ~1–2.5 | ≈0 | Centered at base |
| Chimneys | chimney-basic/large/medium/small.glb (4) | 0.2–1.08 x, 0.75–1.93 y, 0.2–1.08 z | ≤1.1 | ≈0 | Centered at base |
| Tanks | detail-tank.glb, detail-tank-large.glb (2) | 0.85–1.51 x, 0.42–0.96 y, 0.52–1.65 z | ≤1.65 | ≈0 | Centered at base |
| Containers | shipping-container-a/b/c.glb (3) | 0.37 x, 0.35 y, 0.82 z | 0.82 | ≈0 | Centered at base |
| Solar | solar-panel-flat/landscape/portrait + groups (6) | 0.42–1.51 x, 0.06–0.41 y, 0.40–1.25 z | ≤1.5 | ≈0 | Centered at base |
| Water Tower | water-tower.glb (1) | 0.85 x, 2.14 y, 0.83 z | ~0.85 | ≈0 | Centered at base |
| Windmill | windmill.glb, windmill-low.glb (2) | 0.61 x, 1.79–2.31 y, 1.13 z | ~1.1 | ≈0 | Centered at base |

### Materials
- All: `MeshStandardMaterial`, color=0xFFFFFF, roughness=1.0, metalness=0.0, transparent=false, side=DoubleSide
- Two material slots per building: `colormap` + `colormap-specular`
- Texture `Textures/colormap.png` is referenced but was missing — now copied to `assets/Textures/colormap.png`
- Textures are flat-color palette maps (Kenney style). Must use `SRGBColorSpace` for texture and `renderer.outputColorSpace = SRGBColorSpace` to avoid washed-out look.

### Key risks from previous attempt (DO NOT REPEAT)
1. **Washed-out ghost-white models** → Fix: SRGBColorSpace on renderer + textures + ACESFilmic tone mapping, exposure ~1.0, saturated color tints applied to materials
2. **Tilted ground** → Fix: OrthographicCamera with true isometric (azimuth 45°, elevation 35.264°), ground plane flat at y=0
3. **Tiny models** → Fix: Normalize scale so footprint fits 1x1 or 2x2 cell; min on-screen size ~0.8 units
4. **Objects outside grid** → Fix: Occupancy map, grid-snapped placement, reject out-of-bounds
5. **All buttons "Building"** → Fix: Readable names from filename (Office A, Warehouse B, etc.), categorized UI

## Architecture

### File structure
```
D:\3D games code\
├── index.html          # Entry point, import map, UI shell
├── style.css           # All styles
├── PLAN.md             # This file
├── assets\             # 35 GLB + 4 textures (colormap, variation-a/b/c)
├── js\
│   ├── main.js         # App bootstrap, scene, renderer, camera, animate loop
│   ├── assets.js       # GLB loader, model registry, normalization, thumbnail generation
│   ├── grid.js         # 24x24 grid, occupancy map, cell math, ground/base slab
│   ├── ui.js           # Dock, cards, toolbars, modals, tool state
│   ├── input.js        # Pointer/raycast, placement, delete, rotate, camera controls
│   ├── procedural.js   # Block builder (BoxGeometry/CylinderGeometry), window CanvasTexture, stacking
│   ├── roads.js        # Road auto-tiling, InstancedMesh for roads/trees
│   ├── decor.js        # Trees, bushes, fences, street lamps
│   ├── save.js         # localStorage save/load, JSON export/import, undo/redo
│   └── daynight.js     # Day/Night cycle lighting + sky
└── _inspect.html       # Temp inspection page (delete before final)
```

### Tech stack
- Three.js @0.160.0 via import map (CDN)
- ES modules, split into `js/` modules
- OrbitControls + GLTFLoader addons
- No bundler, served via Live Server

### Rendering spec (anti-faded)
- `renderer.outputColorSpace = THREE.SRGBColorSpace`
- Textures: `texture.colorSpace = THREE.SRGBColorSpace`
- Tone mapping: `ACESFilmicToneMapping`, exposure=1.0
- Antialias: true, pixelRatio capped at 2
- Fog: `Fog(0x87CEEB, 20, 90)` — soft gradient sky
- Lighting: HemisphereLight (sky/ground) + warm DirectionalLight (sun) + fill light
- Shadows: PCFSoftShadowMap, 2048 map, bias=-0.0005, tight shadow camera

### Camera
- OrthographicCamera, isometric: azimuth 45°, elevation 35.264° (true isometric)
- Zoom via scroll (clamped), pan via right-drag, rotate 90° via Q/E
- Grid always centered

### Grid & placement
- 24×24 grid, 1 cell = 1 unit
- Occupancy map: `Map<"x,z", PlacedObject>`
- Model normalization: Box3 → scale footprint to fit cell (1×1 or 2×2), pivot at base center, y=0
- Ghost preview: translucent, green=valid, red=blocked/OOB, snaps to cell
- R = rotate 90°, right-click/X = delete, Esc = cancel
- Placement: scale 0→1 pop-in with overshoot + dust particle puff
- Removal: quick shrink-out
- Undo/Redo: Ctrl+Z / Ctrl+Y (50-step history)
- Save/Load: localStorage + JSON Export/Import

### Content
1. Kenney models: categorized with readable names (Office, Warehouse, Factory, Silo, etc.)
2. Procedural Block Builder: modular BlockGeometry pieces, CanvasTexture windows, color palette picker
3. Roads: click-drag paint, auto-tiling (straight/corner/T/cross/end), dashed center lines, InstancedMesh
4. Decor: low-poly trees, bushes, fences, street lamps (emissive)
5. Day/Night: sun color/intensity, sky color, window/lamp emissive

### UI
- Bottom dock: category tabs + scrollable item cards with REAL thumbnails (offscreen renderTarget)
- Top-left: title, counters. Top-right: Undo/Redo/Save/Load/Export/Clear/DayNight/Help
- Tools: Place, Delete, Road, Stack, Paint-color. Help overlay (H key)
- Font: Inter via Google Fonts, glass panels, rounded corners

### Performance
- Load each GLB once, clone for placement (shared geometries/materials)
- Loading screen with progress bar
- InstancedMesh for roads/trees
- Dispose on delete
- Debug overlay: ?debug=1 (FPS, draw calls, model count, occupancy)

## Verification (per phase)
After each phase: (1) run app, (2) check console for errors, (3) debug overlay, (4) check colors not washed out, ground flat, models on grid, shadows no acne.

## Delete
- `_inspect.html` and `inspect_test.cjs` before final delivery
