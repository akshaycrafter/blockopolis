import * as THREE from 'three';
import { GRID_SIZE, CELL_SIZE } from './grid.js';

export class InputHandler {
  constructor(renderer, camera, scene, grid, assets, ui) {
    this.renderer = renderer;
    this.camera = camera;
    this.scene = scene;
    this.grid = grid;
    this.assets = assets;
    this.ui = ui;

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Ghost preview
    this.ghost = null;
    this.ghostData = null;
    this.ghostX = 0;
    this.ghostZ = 0;
    this.ghostRotation = 0;
    this.ghostVisible = false;

    // Placed objects list
    this.placedObjects = [];

    // Tool state
    this.tool = 'place';
    this.selectedId = null;
    this.selectedFootprint = 1;

    // Selection for paint / stack
    this.selectedMesh = null;

    // Road drag tracking
    this.roadLastCell = null;

    // Daynight reference
    this.daynight = null;

    // Road reference
    this.roads = null;

    this.isPlacing = false;

    this._bind();
  }

  setDayNight(dn) { this.daynight = dn; }
  setRoads(r) { this.roads = r; }
  setProcedural(p) { this.procedural = p; }
  setDecor(d) { this.decor = d; }

  _bind() {
    const canvas = this.renderer.domElement;

    canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
    canvas.addEventListener('mousemove', (e) => this._onPointerMove(e));
    canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    canvas.addEventListener('mousedown', (e) => this._onPointerDown(e));
    canvas.addEventListener('pointerup', () => { this.roadLastCell = null; });
    canvas.addEventListener('mouseup', () => { this.roadLastCell = null; });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); this._onRightClick(e); });

    // Keyboard
    document.addEventListener('keydown', (e) => this._onKeyDown(e));
  }

  // Public API set by main.js
  onPlace = null;
  onDelete = null;
  onRotate = null;
  onUndo = null;
  onRedo = null;

  // Get world position from mouse on ground plane
  _getWorldFromMouse(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const target = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.plane, target)) {
      return target;
    }
    return null;
  }

  _onPointerMove(e) {
    if (this.tool !== 'place' || !this.selectedId) {
      this._hideGhost();
      return;
    }

    const pos = this._getWorldFromMouse(e.clientX, e.clientY);
    if (!pos) { this._hideGhost(); return; }

    const cell = this.grid.worldToCell(pos.x, pos.z);
    if (!this.grid.isInBounds(cell.x, cell.z)) {
      this._showGhost(cell.x, cell.z, false);
      return;
    }

    const blocked = this.grid.isOccupied(cell.x, cell.z, this.selectedFootprint);
    this._showGhost(cell.x, cell.z, !blocked);
  }

  _onPointerMove(e) {
    if (this.tool === 'road') {
      this._handleRoadMove(e);
      return;
    }
    if (this.tool !== 'place' || !this.selectedId) {
      this._hideGhost();
      return;
    }

    const pos = this._getWorldFromMouse(e.clientX, e.clientY);
    if (!pos) { this._hideGhost(); return; }

    const cell = this.grid.worldToCell(pos.x, pos.z);
    if (!this.grid.isInBounds(cell.x, cell.z)) {
      this._showGhost(cell.x, cell.z, false);
      return;
    }

    const blocked = this.grid.isOccupied(cell.x, cell.z, this.selectedFootprint);
    this._showGhost(cell.x, cell.z, !blocked);
  }

  _handleRoadMove(e) {
    const pos = this._getWorldFromMouse(e.clientX, e.clientY);
    if (!pos) return;
    const cell = this.grid.worldToCell(pos.x, pos.z);
    if (!this.grid.isInBounds(cell.x, cell.z)) return;
    // Don't place road on occupied cells
    if (this.grid.getOccupantAt(cell.x, cell.z)) return;
    if (this.roadLastCell && this.roadLastCell.x === cell.x && this.roadLastCell.z === cell.z) return;
    this.roads.add(cell.x, cell.z);
    this.roadLastCell = cell;
  }

  _onPointerDown(e) {
    if (this.tool === 'road') {
      if (e.button !== 0) return;
      const pos = this._getWorldFromMouse(e.clientX, e.clientY);
      if (!pos) return;
      const cell = this.grid.worldToCell(pos.x, pos.z);
      if (!this.grid.isInBounds(cell.x, cell.z)) return;
      if (this.grid.getOccupantAt(cell.x, cell.z)) return;
      this.roads.add(cell.x, cell.z);
      this.roadLastCell = cell;
      return;
    }
    if (e.button !== 0) return;
    if (this.tool !== 'place' || !this.selectedId) return;

    const pos = this._getWorldFromMouse(e.clientX, e.clientY);
    if (!pos) return;
    const cell = this.grid.worldToCell(pos.x, pos.z);
    if (!this.grid.isInBounds(cell.x, cell.z)) return;
    if (this.grid.isOccupied(cell.x, cell.z, this.selectedFootprint)) return;

    this._placeAt(cell.x, cell.z, this.ghostRotation);
  }

  _onRightClick(e) {
    if (this.tool === 'road') {
      e.preventDefault();
      const pos = this._getWorldFromMouse(e.clientX, e.clientY);
      if (!pos) return;
      const cell = this.grid.worldToCell(pos.x, pos.z);
      if (!this.grid.isInBounds(cell.x, cell.z)) return;
      this.roads.remove(cell.x, cell.z);
      this.roadLastCell = null;
      return;
    }
    const pos = this._getWorldFromMouse(e.clientX, e.clientY);
    if (!pos) return;
    const cell = this.grid.worldToCell(pos.x, pos.z);
    if (!this.grid.isInBounds(cell.x, cell.z)) return;
    this._deleteAt(cell.x, cell.z);
  }

  _onKeyDown(e) {
    if (e.key === 'r' || e.key === 'R') {
      if (this.tool === 'place' && this.selectedId) {
        this.ghostRotation = (this.ghostRotation + 90) % 360;
        this._onRotate && this._onRotate(this.ghostRotation);
        this._updateGhost();
      }
      return;
    }
    if (e.key === 'Escape') {
      this.isPlacing = false;
      this._hideGhost();
      this.ui.setTool('Place', 'Select a building from the dock');
      return;
    }
    // Undo / Redo
    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      this.onUndo && this.onUndo();
      return;
    }
    if (e.key === 'y' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      this.onRedo && this.onRedo();
      return;
    }
    // Tool shortcuts
    if (e.key === 'p' || e.key === 'P') { this.setTool('place'); this._hideGhost(); return; }
    if (e.key === 'd' || e.key === 'D') { this.setTool('delete'); this._hideGhost(); return; }
    if (e.key === 'v' || e.key === 'V') { this.setTool('road'); this._hideGhost(); return; }
    // Number keys 1-9 for quick select handled in main.js
  }

  // Called by UI when an item card is clicked
  selectItem(id, footprint) {
    this.selectedId = id;
    this.selectedFootprint = footprint;
    this.ghostRotation = 0;
    this.isPlacing = true;
    this.ui.setTool('Place', 'Click to place • R rotate • Right-click delete • Esc cancel');
    this._createGhost();
  }

  deselect() {
    this.selectedId = null;
    this.selectedFootprint = 1;
    this.isPlacing = false;
    this._hideGhost();
    this.ui.setTool('Place', 'Select a building from the dock');
  }

  setTool(tool) {
    this.tool = tool;
    this.isPlacing = tool === 'place';
    if (tool !== 'place') this._hideGhost();
    const labels = { place: 'Place', delete: 'Delete', road: 'Road', stack: 'Stack', paint: 'Paint' };
    const hints = {
      place: 'Click to place • R rotate • Right-click delete • Esc cancel',
      delete: 'Click a building to remove it',
      road: 'Click-drag to paint roads',
      stack: 'Click a building to add a floor',
      paint: 'Click a building to recolor',
    };
    this.ui.setTool(labels[tool], hints[tool]);
  }

  // ---- Ghost preview ----

  _createGhost() {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null;
    }
    const result = this.assets.clone(this.selectedId);
    if (!result) return;
    this.ghost = result.clone;
    this.ghostData = result.data;
    this.ghost.position.set(0, 0, 0);
    this.scene.add(this.ghost);
    this._updateGhost();
  }

  _applyGhostMaterial(mesh, color, alpha) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const newMats = mats.map((m) => {
      const gm = m.clone();
      gm.transparent = true;
      gm.opacity = alpha;
      gm.color.setHex(color);
      return gm;
    });
    if (Array.isArray(mesh.material)) {
      mesh.material = newMats;
    } else {
      mesh.material = newMats[0];
    }
  }

  _restoreGhostMaterial(mesh) {
    // Ghost materials were freshly cloned, nothing to restore on the mesh itself.
    // The mesh will be removed from scene and GC'd.
  }

  _showGhost(x, z, valid) {
    this.ghostX = x;
    this.ghostZ = z;
    const world = this.grid.cellToWorld(x, z);
    this.ghost.position.set(world.x, 0, world.z);
    this.ghost.rotation.y = (this.ghostRotation * Math.PI) / 180;
    this.ghost.visible = true;
    this.ghostVisible = true;

    const color = valid ? 0x00ff00 : 0xff0000;
    const alpha = valid ? 0.55 : 0.45;
    this.ghost.traverse((c) => {
      if (c.isMesh) this._applyGhostMaterial(c, color, alpha);
    });
  }

  _updateGhost() {
    if (!this.ghostVisible || !this.ghost) return;
    const world = this.grid.cellToWorld(this.ghostX, this.ghostZ);
    this.ghost.position.set(world.x, 0, world.z);
    this.ghost.rotation.y = (this.ghostRotation * Math.PI) / 180;
    const blocked = this.grid.isOccupied(this.ghostX, this.ghostZ, this.selectedFootprint);
    const color = blocked ? 0xff0000 : 0x00ff00;
    const alpha = blocked ? 0.45 : 0.55;
    this.ghost.traverse((c) => {
      if (c.isMesh) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => {
          if (m) { m.opacity = alpha; m.color.setHex(color); }
        });
      }
    });
  }

  _hideGhost() {
    if (this.ghost) this.ghost.visible = false;
    this.ghostVisible = false;
  }

  _cleanupGhost() {
    if (this.ghost) {
      this.scene.remove(this.ghost);
      this.ghost = null;
    }
    this.ghostVisible = false;
  }

  // ---- Placement ----

  _placeAt(x, z, rotation) {
    const result = this.assets.clone(this.selectedId);
    if (!result) return;

    const mesh = result.clone;
    const data = result.data;
    const world = this.grid.cellToWorld(x, z);
    mesh.position.set(world.x, 0, world.z);
    mesh.rotation.y = (rotation * Math.PI) / 180;

    // Apply footprint-aware occupancy
    this.grid.place(x, z, mesh, data.id, data.footprint, rotation);

    const placed = {
      id: data.id,
      name: data.name,
      x, z,
      rotation,
      footprint: data.footprint,
      mesh,
      category: data.category,
    };
    this.placedObjects.push(placed);
    this.scene.add(mesh);

    // Animation: pop-in
    mesh.scale.set(0, 0, 0);
    this._animatePopIn(mesh);

    this._hideGhost();
    this.isPlacing = false;
    this.ui.setTool('Place', 'Select another building or press Esc');

    this.onPlace && this.onPlace(placed);
    return placed;
  }

  _animatePopIn(mesh) {
    let t = 0;
    const duration = 400;
    const animate = () => {
      t += 16;
      const p = Math.min(t / duration, 1);
      // Overshoot spring
      const s = 1 + 0.15 * Math.sin(p * Math.PI);
      const scale = p * s;
      mesh.scale.set(scale, scale, scale);
      if (p < 1) requestAnimationFrame(animate);
    };
    animate();
  }

  // ---- Delete ----

  _deleteAt(x, z) {
    const occupant = this.grid.getOccupantAt(x, z);
    if (!occupant) return;

    // Find the placed object by mesh
    const idx = this.placedObjects.findIndex((o) => o.mesh === occupant.mesh);
    if (idx === -1) return;

    const removed = this.placedObjects[idx];

    // Shrink-out animation then remove
    this._animateShrinkOut(removed.mesh, () => {
      this.scene.remove(removed.mesh);
      this.grid.remove(removed.x, removed.z, removed.footprint);
      this.placedObjects.splice(idx, 1);

      // Dispose geometry/materials if not shared
      removed.mesh.traverse((c) => {
        if (c.geometry && c.geometry.__shared !== true) c.geometry.dispose();
        if (c.material && c.material.__shared !== true) c.material.dispose();
      });

      this.onDelete && this.onDelete(removed);
    });
  }

  _animateShrinkOut(mesh, onComplete) {
    let t = 0;
    const duration = 200;
    const animate = () => {
      t += 16;
      const p = Math.min(t / duration, 1);
      const s = 1 - p;
      mesh.scale.set(s, s, s);
      if (p < 1) {
        requestAnimationFrame(animate);
      } else {
        onComplete();
      }
    };
    animate();
  }

  // ---- Selection for paint/stack ----

  selectMesh(mesh) {
    this.selectedMesh = mesh;
  }

  clearSelection() {
    this.selectedMesh = null;
  }

  // Apply color to selected mesh (paint tool)
  paintSelected(colorHex) {
    if (!this.selectedMesh) return;
    this.selectedMesh.traverse((c) => {
      if (c.isMesh && c.material) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => {
          if (!m.__paintOrig) m.__paintOrig = { color: m.color.clone() };
          m.color.setHex(colorHex);
        });
      }
    });
  }

  resetPaint(mesh) {
    if (!mesh) return;
    mesh.traverse((c) => {
      if (c.isMesh && c.material && c.material.__paintOrig) {
        m.color.copy(c.material.__paintOrig.color);
        delete c.material.__paintOrig;
      }
    });
  }

  // Expose placed objects for save system
  getPlacedObjects() {
    return this.placedObjects;
  }

  setPlacedObjects(objects) {
    this.placedObjects = objects;
  }

  get count() { return this.placedObjects.length; }

  clearAll() {
    this.placedObjects.forEach((o) => this.scene.remove(o.mesh));
    this.placedObjects = [];
    this.grid.clear();
  }

  // For loading: rebuild from serialized data
  rebuildFromData(objects, assetLoader) {
    this.clearAll();
    objects.forEach((o) => {
      const result = assetLoader.clone(o.id);
      if (!result) return;
      const mesh = result.clone;
      const world = this.grid.cellToWorld(o.x, o.z);
      mesh.position.set(world.x, 0, world.z);
      mesh.rotation.y = (o.rotation || 0) * Math.PI / 180;
      this.grid.place(o.x, o.z, mesh, o.id, o.footprint || 1, o.rotation || 0);
      this.scene.add(mesh);
      this.placedObjects.push({
        id: o.id,
        name: o.name,
        x: o.x, z: o.z,
        rotation: o.rotation || 0,
        footprint: o.footprint || 1,
        mesh,
        category: o.category,
      });
    });
  }
}
