import * as THREE from 'three';

export const GRID_SIZE = 24;
export const CELL_SIZE = 1;
export const GRID_HALF = (GRID_SIZE * CELL_SIZE) / 2;

export class GridSystem {
  constructor() {
    this.occupied = new Map(); // key: "x,z" -> { x, z, mesh, id, footprint, rotation }
    this.group = new THREE.Group();
    this.gridHelper = null;
    this.baseSlab = null;
    this.groundPlane = null;
  }

  init(scene) {
    // Ground plane (flat, not tilted)
    const groundGeo = new THREE.PlaneGeometry(GRID_SIZE * CELL_SIZE + 4, GRID_SIZE * CELL_SIZE + 4);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.groundPlane = new THREE.Mesh(groundGeo, groundMat);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.y = 0.01;
    this.groundPlane.receiveShadow = true;
    this.group.add(this.groundPlane);

    // Base slab - raised diorama platform with thickness
    const slabGeo = new THREE.BoxGeometry(GRID_SIZE * CELL_SIZE, 0.6, GRID_SIZE * CELL_SIZE);
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x2e2e2e,
      roughness: 0.85,
      metalness: 0.1,
    });
    this.baseSlab = new THREE.Mesh(slabGeo, slabMat);
    this.baseSlab.position.y = -0.3;
    this.baseSlab.receiveShadow = true;
    this.group.add(this.baseSlab);

    // Grid helper (thin, low opacity)
    const divisions = GRID_SIZE;
    this.gridHelper = new THREE.GridHelper(
      GRID_SIZE * CELL_SIZE,
      divisions,
      0x666666,
      0x2a2a2a
    );
    this.gridHelper.position.y = 0.02;
    this.gridHelper.material.opacity = 0.35;
    this.gridHelper.material.transparent = true;
    this.group.add(this.gridHelper);

    // Border around the slab edge
    const borderGeo = new THREE.BoxGeometry(
      GRID_SIZE * CELL_SIZE + 0.2,
      0.12,
      GRID_SIZE * CELL_SIZE + 0.2
    );
    const borderMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 1.0,
      metalness: 0.0,
    });
    const border = new THREE.Mesh(borderGeo, borderMat);
    border.position.y = -0.66;
    border.receiveShadow = true;
    this.group.add(border);

    scene.add(this.group);
  }

  // World -> grid cell coords (snapped)
  worldToCell(wx, wz) {
    const x = Math.round(wx / CELL_SIZE);
    const z = Math.round(wz / CELL_SIZE);
    return { x, z };
  }

  cellToWorld(x, z) {
    return { x: x * CELL_SIZE, z: z * CELL_SIZE };
  }

  isInBounds(x, z) {
    return x >= -GRID_HALF / CELL_SIZE && x < GRID_HALF / CELL_SIZE &&
           z >= -GRID_HALF / CELL_SIZE && z < GRID_HALF / CELL_SIZE;
  }

  isOccupied(x, z, footprint = 1, ignoreKey = null) {
    const half = Math.floor(footprint / 2);
    for (let dx = -half; dx <= half; dx++) {
      for (let dz = -half; dz <= half; dz++) {
        const cx = x + dx;
        const cz = z + dz;
        const key = `${cx},${cz}`;
        if (ignoreKey && key === ignoreKey) continue;
        if (this.occupied.has(key)) return true;
      }
    }
    return false;
  }

  place(x, z, mesh, id, footprint = 1, rotation = 0) {
    const half = Math.floor(footprint / 2);
    for (let dx = -half; dx <= half; dx++) {
      for (let dz = -half; dz <= half; dz++) {
        const key = `${x + dx},${z + dz}`;
        this.occupied.set(key, { x, z, mesh, id, footprint, rotation });
      }
    }
  }

  remove(x, z, footprint = 1) {
    const half = Math.floor(footprint / 2);
    for (let dx = -half; dx <= half; dx++) {
      for (let dz = -half; dz <= half; dz++) {
        this.occupied.delete(`${x + dx},${z + dz}`);
      }
    }
  }

  getOccupantAt(x, z) {
    return this.occupied.get(`${x},${z}`);
  }

  get count() {
    // Count unique placements (by mesh reference)
    const seen = new Set();
    for (const v of this.occupied.values()) {
      seen.add(v.mesh);
    }
    return seen.size;
  }

  clear() {
    this.occupied.clear();
  }

  setGridVisibility(visible) {
    if (this.gridHelper) this.gridHelper.visible = visible;
  }
}
