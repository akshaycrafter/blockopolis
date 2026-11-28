import * as THREE from 'three';

// Curated industrial/pastel color palette
export const PALETTE = [
  0x4a90d9, 0xf5a623, 0x7ed6df, 0xff9aa2, 0xb5ead7,
  0x6a4c93, 0xffeaa7, 0x81ecec, 0xfdcb6e, 0x74b9ff,
];

// Generate a window-strip CanvasTexture (lit windows variation)
export function createWindowTexture(width = 256, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Frame color
  ctx.fillStyle = '#2d3436';
  ctx.fillRect(0, 0, width, height);

  const paneW = 22;
  const paneH = 34;
  const gap = 8;
  const cols = Math.floor(width / (paneW + gap));
  const rows = Math.floor(height / (paneH + gap));
  const startX = (width - (cols * paneW + (cols - 1) * gap)) / 2;
  const startY = (height - (rows * paneH + (rows - 1) * gap)) / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > 0.35;
      const x = startX + c * (paneW + gap);
      const y = startY + r * (paneH + gap);
      // Glass pane
      ctx.fillStyle = lit ? '#ffeaa7' : '#0b1320';
      ctx.globalAlpha = lit ? 0.9 : 0.4;
      ctx.fillRect(x, y, paneW - 2, paneH - 2);
      // Pane border
      ctx.fillStyle = '#2d3436';
      ctx.globalAlpha = 1;
      ctx.strokeRect(x, y, paneW - 2, paneH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ProceduralBuilder {
  constructor(scene) {
    this.scene = scene;
    this.blocks = []; // { mesh, x, z, width, height, depth, color, floors }
    this.group = new THREE.Group();
    scene.add(this.group);
  }

  // Create a procedural building block
  addBlock(x, z, width = 1, depth = 1, height = 1, color = 0x4a90d9) {
    const g = new THREE.Group();

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.7,
      metalness: 0.05,
    });

    const geo = new THREE.BoxGeometry(width, height, depth);
    const block = new THREE.Mesh(geo, mat);
    block.position.y = height / 2;
    block.castShadow = true;
    block.receiveShadow = true;
    g.add(block);

    // Window texture on front face (facing +X) and right face (+Z)
    const winTex = createWindowTexture();
    const winMat = new THREE.MeshStandardMaterial({
      map: winTex,
      transparent: true,
      opacity: 0.9,
      roughness: 0.3,
      metalness: 0.0,
    });

    // Front window strip (thin box in front)
    const winGeo = new THREE.BoxGeometry(0.02, height * 0.8, depth * 0.8);
    const winMesh = new THREE.Mesh(winGeo, winMat);
    winMesh.position.set(width / 2 + 0.01, height / 2, 0);
    g.add(winMesh);

    g.position.set(x, height / 2, z);
    this.group.add(g);

    const blockData = {
      mesh: g,
      x, z,
      width, depth, height,
      color,
      floors: 1,
      material: mat,
      blockMesh: block,
      windowMesh: winMesh,
      windowTexture: winTex,
      windowMaterial: winMat,
    };
    this.blocks.push(blockData);
    return blockData;
  }

  // Stack a floor on top of an existing block
  stackFloor(blockData) {
    const nextHeight = blockData.height + 1;
    const mat = new THREE.MeshStandardMaterial({
      color: blockData.color,
      roughness: 0.7,
      metalness: 0.05,
    });

    const geo = new THREE.BoxGeometry(blockData.width, 1, blockData.depth);
    const block = new THREE.Mesh(geo, mat);
    block.position.y = blockData.height + 0.5;
    block.castShadow = true;
    block.receiveShadow = true;
    blockData.mesh.add(block);

    // Add window strip on new floor front face
    const winTex = createWindowTexture();
    const winMat = new THREE.MeshStandardMaterial({
      map: winTex,
      transparent: true,
      opacity: 0.9,
      roughness: 0.3,
      metalness: 0.0,
    });
    const winGeo = new THREE.BoxGeometry(0.02, 0.8, blockData.depth * 0.8);
    const winMesh = new THREE.Mesh(winGeo, winMat);
    winMesh.position.set(blockData.width / 2 + 0.01, blockData.height + 0.5, 0);
    blockData.mesh.add(winMesh);

    blockData.height = nextHeight;
    blockData.floors++;
    blockData.blockMesh.position.y = nextHeight / 2;
    blockData.blockMesh.scale.set(1, nextHeight, 1);
    blockData.blockMesh.geometry.dispose();
    blockData.blockMesh.geometry = new THREE.BoxGeometry(blockData.width, nextHeight, blockData.depth);

    return blockData;
  }

  setBlockColor(blockData, colorHex) {
    blockData.color = colorHex;
    blockData.material.color.setHex(colorHex);
    blockData.mesh.traverse((c) => {
      if (c.isMesh && c.material === blockData.material) {
        c.material.color.setHex(colorHex);
      }
    });
  }

  removeBlock(blockData) {
    this.group.remove(blockData.mesh);
    blockData.mesh.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    });
    blockData.windowTexture.dispose();
    const idx = this.blocks.indexOf(blockData);
    if (idx !== -1) this.blocks.splice(idx, 1);
  }

  clear() {
    this.blocks.forEach((b) => this.removeBlock(b));
    this.blocks = [];
  }

  dispose() {
    this.clear();
  }
}
