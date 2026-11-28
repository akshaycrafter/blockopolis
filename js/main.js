import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AssetLoader, ASSET_CATALOG, CATEGORY_ORDER } from './assets.js';
import { GridSystem, GRID_SIZE, CELL_SIZE } from './grid.js';
import { DayNightCycle } from './daynight.js';
import { SaveManager } from './save.js';
import { UI } from './ui.js';
import { InputHandler } from './input.js';
import { Roads } from './roads.js';
import { Decor } from './decor.js';
import { ProceduralBuilder, PALETTE } from './procedural.js';

const CELL = 1;
const GRID_HALF = (GRID_SIZE * CELL) / 2;

export class CityBuilder {
  constructor() {
    this.renderer = null;
    this.camera = null;
    this.controls = null;
    this.scene = null;
    this.lights = null;
    this.daynight = null;

    this.assets = null;
    this.grid = null;
    this.ui = null;
    this.input = null;
    this.roads = null;
    this.decor = null;
    this.procedural = null;
    this.save = null;

    this.clock = new THREE.Clock();
    this.debug = document.location.search.includes('debug=1');
    this.debugEl = null;

    this.isNight = false;
    this.selectedAssetId = null;

    this._init();
  }

  _init() {
    // ---- Scene & renderer ----
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB);
    this.scene.fog = new THREE.Fog(0x87CEEB, 20, 90);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('canvas-container').appendChild(this.renderer.domElement);

    // ---- Camera: true isometric orthographic ----
    const aspect = window.innerWidth / window.innerHeight;
    const d = 26;
    this.camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 1, 200);
    // Isometric: azimuth 45°, elevation 35.264°
    const elev = 35.264 * (Math.PI / 180);
    const az = 45 * (Math.PI / 180);
    const r = 42;
    this.camera.position.set(
      r * Math.cos(elev) * Math.sin(az),
      r * Math.sin(elev),
      r * Math.cos(elev) * Math.cos(az)
    );
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();

    // ---- Controls ----
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 15;
    this.controls.maxDistance = 80;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minPolarAngle = Math.PI / 5;
    this.controls.target.set(0, 0, 0);
    this.controls.enableRotate = false; // we handle rotate via Q/E
    this.controls.update();

    // ---- Lighting ----
    const hemi = new THREE.HemisphereLight(0x87CEEB, 0x4a4a4a, 0.6);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(30, 50, 30);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    const shadowSize = GRID_SIZE * CELL + 10;
    dir.shadow.camera.left = -shadowSize / 2;
    dir.shadow.camera.right = shadowSize / 2;
    dir.shadow.camera.top = shadowSize / 2;
    dir.shadow.camera.bottom = -shadowSize / 2;
    dir.shadow.camera.near = 1;
    dir.shadow.camera.far = 120;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);

    const fill = new THREE.DirectionalLight(0x4488ff, 0.2);
    fill.position.set(-30, 20, -30);
    this.scene.add(fill);

    this.lights = { hemi, dir, fill };

    // ---- Day/Night ----
    this.daynight = new DayNightCycle(this.scene, this.lights);

    // ---- Grid ----
    this.grid = new GridSystem();
    this.grid.init(this.scene);

    // ---- Modules ----
    this.save = new SaveManager();
    this.ui = new UI();
    this.roads = new Roads(this.scene);
    this.decor = new Decor(this.scene);
    this.procedural = new ProceduralBuilder(this.scene);
    this.roads.init();

    this.assets = new AssetLoader();
    this.assets.onProgress = (loaded, total) => {
      const pct = Math.round((loaded / total) * 100);
      this.ui.showLoading(true, pct, `Loading assets... ${loaded}/${total}`);
    };

    this.input = new InputHandler(this.renderer, this.camera, this.scene, this.grid, this.assets, this.ui);
    this.input.setDayNight(this.daynight);
    this.input.setRoads(this.roads);
    this.input.setProcedural(this.procedural);
    this.input.setDecor(this.decor);
    this.input.onPlace = (placed) => this._onPlaced(placed);
    this.input.onDelete = (removed) => this._onDeleted(removed);
    this.input.onUndo = () => this._undo();
    this.input.onRedo = () => this._redo();

    // ---- UI wiring ----
    this._wireUI();

    // ---- Resize ----
    window.addEventListener('resize', () => this._onResize());

    // ---- Debug overlay ----
    if (this.debug) {
      this.debugEl = document.createElement('div');
      this.debugEl.id = 'debug';
      document.body.appendChild(this.debugEl);
    }

    // ---- Start loading ----
    this._loadAssets();
  }

  _wireUI() {
    // Category tabs
    this.ui.renderCategories(CATEGORY_ORDER, (catKey) => {
      const items = ASSET_CATALOG.filter((a) => a.category === catKey);
      this.ui.renderItems(items, this.assets.thumbnails, (item) => {
        this.selectedAssetId = item.id;
        this.input.selectItem(item.id, item.footprint);
      });
    });
    // Show first category by default
    const firstCat = CATEGORY_ORDER[0].key;
    this.ui.selectedCategory = firstCat;
    const firstItems = ASSET_CATALOG.filter((a) => a.category === firstCat);
    this.ui.renderItems(firstItems, this.assets.thumbnails, (item) => {
      this.selectedAssetId = item.id;
      this.input.selectItem(item.id, item.footprint);
    });

    // Top actions
    this.ui.onUndo = () => this._undo();
    this.ui.onRedo = () => this._redo();
    this.ui.onSave = () => this._saveLocal();
    this.ui.onLoad = () => this._loadLocal();
    this.ui.onExport = () => this._export();
    this.ui.onClear = () => this._clear();
    this.ui.onDayNight = () => this._toggleDayNight();
    this.ui.onToggleHelp = () => this.ui.showHelp(!this.ui.helpOverlay.style.display || this.ui.helpOverlay.style.display === 'none' ? true : false);

    // Number keys 1-9: select items from current category
    document.addEventListener('keydown', (e) => {
      const key = e.key;
      if (key >= '1' && key <= '9') {
        const catKey = this.ui.selectedCategory;
        const items = ASSET_CATALOG.filter((a) => a.category === catKey);
        const idx = parseInt(key, 10) - 1;
        if (items[idx]) {
          this.selectedAssetId = items[idx].id;
          this.input.selectItem(items[idx].id, items[idx].footprint);
          // Highlight card
          this.ui.selectedItemId = items[idx].id;
          this.ui.updateItemSelection();
        }
      }
    });
  }

  async _loadAssets() {
    try {
      await this.assets.loadAll();
      // Generate thumbnails
      this.ui.showLoading(true, 95, 'Generating thumbnails...');
      await this.assets.generateThumbnails(this.renderer, this.camera, this.scene);
      // Re-render items with thumbnails now available
      const catKey = this.ui.selectedCategory;
      const items = ASSET_CATALOG.filter((a) => a.category === catKey);
      this.ui.renderItems(items, this.assets.thumbnails, (item) => {
        this.selectedAssetId = item.id;
        this.input.selectItem(item.id, item.footprint);
      });

      this.ui.showLoading(false);
      this._updateCounters();
    } catch (err) {
      console.error('Asset load failed:', err);
      this.ui.showLoading(false);
    }
  }

  _onResize() {
    const aspect = window.innerWidth / window.innerHeight;
    const d = 26;
    this.camera.left = -d * aspect;
    this.camera.right = d * aspect;
    this.camera.top = d;
    this.camera.bottom = -d;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _onPlaced(placed) {
    this.save.push(this.save.serializeCity(this.input.getPlacedObjects()));
    this._updateCounters();
  }

  _onDeleted(removed) {
    this.save.push(this.save.serializeCity(this.input.getPlacedObjects()));
    this._updateCounters();
  }

  _updateCounters() {
    let maxHeight = 0;
    this.input.getPlacedObjects().forEach((o) => {
      // Estimate height from footprint/bounding box
      const box = new THREE.Box3().setFromObject(o.mesh);
      maxHeight = Math.max(maxHeight, box.getSize(new THREE.Vector3()).y);
    });
    this.ui.setCounters(this.input.count, Math.round(maxHeight * 10) / 10);
    this.ui.setUndoRedoState(this.save.canUndo(), this.save.canRedo());
  }

  _undo() {
    const state = this.save.undo();
    if (!state) return;
    this.input.rebuildFromData(state, this.assets);
    this._updateCounters();
  }

  _redo() {
    const state = this.save.redo();
    if (!state) return;
    this.input.rebuildFromData(state, this.assets);
    this._updateCounters();
  }

  _saveLocal() {
    this.save.saveLocal(this.input.getPlacedObjects());
  }

  _loadLocal() {
    const data = this.save.loadLocal();
    if (data) {
      this.input.rebuildFromData(data, this.assets);
      this._updateCounters();
    }
  }

  _export() {
    this.save.exportJSON(this.input.getPlacedObjects());
  }

  _clear() {
    this.input.clearAll();
    this.roads.clear();
    this.decor.clear();
    this.procedural.clear();
    this.save.clearCity();
    this._updateCounters();
  }

  _toggleDayNight() {
    this.isNight = !this.isNight;
    this.daynight.setNight(this.isNight);
    this.ui.setDayNightIcon(this.isNight);
    // Update lamp emissive based on day/night
    const emissive = this.daynight.getEmissive();
    this.decor.lamps.forEach((lamp, i) => {
      this.decor.setLampIntensity(i, this.isNight ? lamp.baseIntensity : 0);
    });
  }

  // ---- Main loop ----
  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = this.clock.getDelta();

    // Day/night transition
    this.daynight.update(delta);

    this.controls.update();

    // Ghost preview follows mouse
    this.input._updateGhost && this.input._updateGhost();

    this.renderer.render(this.scene, this.camera);

    if (this.debug) this._updateDebug();
  }

  _updateDebug() {
    const info = `
      Objects: ${this.input.count}<br>
      Roads: ${this.decor ? this.decor.trees.length : 0} trees, ${this.decor ? this.decor.lamps.length : 0} lamps<br>
      Draw calls: ${this.renderer.info.render.calls}<br>
      Triangles: ${this.renderer.info.render.triangles}<br>
      FPS: ${Math.round(1 / this.clock.getDelta())}
    `;
    this.debugEl.innerHTML = info;
  }
}

// Bootstrap
const app = new CityBuilder();
app.animate();
