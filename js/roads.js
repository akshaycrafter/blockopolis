import * as THREE from 'three';
import { GRID_SIZE, CELL_SIZE } from './grid.js';

// Road tile types: 0=none, 1=straight N-S, 2=straight E-W, 3=corner, 4=T, 5=cross, 6=end
const ROAD_COLOR = 0x4a4a4a;
const ROAD_LINE_COLOR = 0xffd700;
const ROAD_SIZE = 1;
const ROAD_THICKNESS = 0.06;

export class Roads {
  constructor(scene) {
    this.scene = scene;
    this.roads = new Map(); // key "x,z" -> { type, connections }
    this.instanced = null;
    this.instanceData = []; // { x, z, rotation }
    this.matrix = new THREE.Matrix4();
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  init() {
    // Create a single road tile geometry
    const tile = this._createTileGeometry();
    const mat = new THREE.MeshStandardMaterial({
      color: ROAD_COLOR,
      roughness: 0.8,
      metalness: 0.0,
    });
    this.instanced = new THREE.InstancedMesh(tile, mat, 576); // max 24x24
    this.instanced.castShadow = true;
    this.instanced.receiveShadow = true;
    this.group.add(this.instanced);
    this.instanced.visible = false; // hide until first road placed

    // Center line dashed material - separate instanced mesh for lines
    const lineGeo = new THREE.PlaneGeometry(0.8, 0.14);
    const lineMat = new THREE.MeshBasicMaterial({ color: ROAD_LINE_COLOR });
    this.lineInstanced = new THREE.InstancedMesh(lineGeo, lineMat, 576);
    this.group.add(this.lineInstanced);
    this.lineInstanced.visible = false;
  }

  _createTileGeometry() {
    // A flat road tile with slight border
    const geo = new THREE.BoxGeometry(ROAD_SIZE, ROAD_THICKNESS, ROAD_SIZE);
    // Move geometry so top face is at y=0 (road surface)
    geo.translate(0, ROAD_THICKNESS / 2, 0);
    return geo;
  }

  _neighborType(x, z) {
    const r = this.roads;
    const get = (cx, cz) => r.get(`${cx},${cz}`);
    const n = get(x, z - 1);
    const s = get(x, z + 1);
    const w = get(x - 1, z);
    const e = get(x + 1, z);
    return { n: !!n, s: !!s, w: !!w, e: !!e };
  }

  // Determine tile type from connections
  _typeFromConnections(conns) {
    const { n, s, w, e } = conns;
    const count = [n, s, w, e].filter(Boolean).length;
    if (count === 0) return 6; // end
    if (count === 4) return 5; // cross
    if (count === 3) return 4; // T
    if (count === 2) {
      // Straight or corner
      if ((n && s) || (w && e)) return (n && s) ? 1 : 2; // straight
      return 3; // corner
    }
    if (count === 1) return 6; // end
    return 6;
  }

  // Rotation for each type: 0=base orientation
  // Type 1 (NS straight): rotation 0, type 2 (EW straight): rotation 90
  // Type 3 corner: rotation depends on which sides connect
  // Type 4 T: rotation depends on missing side
  // Type 5 cross: rotation 0
  // Type 6 end: rotation depends on which side connects
  _rotationFor(type, conns) {
    const { n, s, w, e } = conns;
    if (type === 1) return 0;
    if (type === 2) return Math.PI / 2;
    if (type === 5) return 0;
    if (type === 6) {
      // End cap points toward the connection
      if (n) return 0;
      if (s) return Math.PI;
      if (e) return Math.PI / 2;
      if (w) return -Math.PI / 2;
      return 0;
    }
    if (type === 3) {
      // Corner: rotation so the two connected sides are the inner corner
      // Base corner connects N+E (NE quadrant). Rotate to match.
      if (n && e) return 0;
      if (e && s) return Math.PI / 2;
      if (s && w) return Math.PI;
      if (w && n) return -Math.PI / 2;
      return 0;
    }
    if (type === 4) {
      // T: base T connects N+E+S (missing W). Rotate so missing side is correct.
      if (!n) return Math.PI;   // missing N -> T points down
      if (!s) return 0;         // missing S -> T points up
      if (!e) return Math.PI / 2; // missing E
      if (!w) return -Math.PI / 2; // missing W
      return 0;
    }
    return 0;
  }

  _rebuild() {
    if (!this.instanced) return;

    // Count roads
    const keys = Array.from(this.roads.keys());
    const count = keys.length;

    if (count === 0) {
      this.instanced.count = 0;
      this.lineInstanced.count = 0;
      this.instanced.visible = false;
      this.lineInstanced.visible = false;
      return;
    }

    this.instanced.visible = true;
    this.lineInstanced.visible = true;

    let idx = 0;
    let lineIdx = 0;
    for (const key of keys) {
      const [x, z] = key.split(',').map(Number);
      const conns = this._neighborType(x, z);
      const type = this._typeFromConnections(conns);
      const rot = this._rotationFor(type, conns);

      this.matrix.makeRotationY(rot);
      this.matrix.setPosition(x * CELL_SIZE, ROAD_THICKNESS / 2, z * CELL_SIZE);
      this.instanced.setMatrixAt(idx, this.matrix);
      idx++;

      // Center line: only on straight segments going N-S or E-W
      if (type === 1 || type === 2) {
        const lineMatrix = new THREE.Matrix4();
        lineMatrix.copy(this.matrix);
        // Line plane faces up, rotate to align with road direction
        lineMatrix.rotateX(Math.PI / 2);
        if (type === 2) lineMatrix.rotateZ(Math.PI / 2);
        this.lineInstanced.setMatrixAt(lineIdx, lineMatrix);
        lineIdx++;
      }
    }

    this.instanced.count = count;
    this.lineInstanced.count = lineIdx;
    this.instanced.instanceMatrix.needsUpdate = true;
    this.lineInstanced.instanceMatrix.needsUpdate = true;
  }

  add(x, z) {
    const key = `${x},${z}`;
    if (this.roads.has(key)) return;
    this.roads.set(key, { type: 0, connections: {} });
    this._updateNeighbors(x, z);
    this._rebuild();
  }

  remove(x, z) {
    const key = `${x},${z}`;
    if (!this.roads.has(key)) return;
    this.roads.delete(key);
    this._updateNeighbors(x, z);
    this._rebuild();
  }

  has(x, z) {
    return this.roads.has(`${x},${z}`);
  }

  _updateNeighbors(cx, cz) {
    // Recompute types for neighbors since connections changed
    const dirs = [[0,-1],[0,1],[-1,0],[1,0]];
    for (const [dx, dz] of dirs) {
      const k = `${cx + dx},${cz + dz}`;
      if (this.roads.has(k)) {
        // type will be recomputed on rebuild
      }
    }
  }

  clear() {
    this.roads.clear();
    this._rebuild();
  }

  dispose() {
    if (this.instanced) {
      this.instanced.geometry.dispose();
      this.instanced.material.dispose();
    }
    if (this.lineInstanced) {
      this.lineInstanced.geometry.dispose();
      this.lineInstanced.material.dispose();
    }
  }
}
