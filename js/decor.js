import * as THREE from 'three';
import { GRID_SIZE, CELL_SIZE } from './grid.js';

const GREENS = [0x2d5a27, 0x4a7c59, 0x6b9a4a];

export class Decor {
  constructor(scene) {
    this.scene = scene;
    this.trees = [];
    this.bushes = [];
    this.lamps = [];
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  // Low-poly tree: cone trunk + sphere foliage layers
  addTree(x, z) {
    const g = new THREE.Group();

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.45;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    // Foliage layers (3 cones stacked)
    for (let i = 0; i < 3; i++) {
      const h = 1.0 - i * 0.25;
      const r = 0.55 - i * 0.12;
      const foliageGeo = new THREE.ConeGeometry(r, h, 6);
      const foliageMat = new THREE.MeshStandardMaterial({
        color: GREENS[i % GREENS.length],
        roughness: 0.9,
      });
      const foliage = new THREE.Mesh(foliageGeo, foliageMat);
      foliage.position.y = 1.1 + i * 0.45;
      foliage.castShadow = true;
      foliage.receiveShadow = true;
      g.add(foliage);
    }

    g.position.set(x * CELL_SIZE, 0, z * CELL_SIZE);
    this.group.add(g);
    this.trees.push({ x, z, mesh: g });
    return g;
  }

  addBush(x, z) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const r = 0.22 - i * 0.05;
      const geo = new THREE.SphereGeometry(r, 6, 6);
      const mat = new THREE.MeshStandardMaterial({
        color: GREENS[(i + 1) % GREENS.length],
        roughness: 0.9,
      });
      const b = new THREE.Mesh(geo, mat);
      b.position.set((i - 1) * 0.18, 0.15, 0);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
    }
    g.position.set(x * CELL_SIZE, 0, z * CELL_SIZE);
    this.group.add(g);
    this.bushes.push({ x, z, mesh: g });
    return g;
  }

  // Street lamp with emissive bulb
  addLamp(x, z, emissiveIntensity = 0) {
    const g = new THREE.Group();

    // Pole
    const poleGeo = new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.3, metalness: 0.6 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 0.7;
    pole.castShadow = true;
    pole.receiveShadow = true;
    g.add(pole);

    // Bulb (emissive)
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffee88,
      emissive: 0xffee88,
      emissiveIntensity,
      roughness: 0.1,
      metalness: 0.0,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = 1.45;
    bulb.castShadow = false;
    g.add(bulb);

    // Light cone (subtle)
    const light = new THREE.PointLight(0xffee88, emissiveIntensity * 2, 8);
    light.position.set(0, 1.45, 0);
    light.castShadow = true;
    g.add(light);

    g.position.set(x * CELL_SIZE, 0, z * CELL_SIZE);
    this.group.add(g);
    this.lamps.push({ x, z, mesh: g, bulb, light, baseIntensity: emissiveIntensity * 2 });
    return g;
  }

  setLampIntensity(index, intensity) {
    const lamp = this.lamps[index];
    if (!lamp) return;
    lamp.bulb.emissiveIntensity = intensity;
    lamp.light.intensity = intensity;
  }

  clear() {
    this.trees.forEach((t) => this.group.remove(t.mesh));
    this.bushes.forEach((b) => this.group.remove(b.mesh));
    this.lamps.forEach((l) => this.group.remove(l.mesh));
    this.trees = [];
    this.bushes = [];
    this.lamps = [];
  }

  dispose() {
    this.trees.forEach((t) => {
      t.mesh.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
    });
    this.bushes.forEach((b) => {
      b.mesh.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
    });
    this.lamps.forEach((l) => {
      l.mesh.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
    });
  }
}
