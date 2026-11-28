import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Asset categories derived from filenames. Readable names, not "Building".
export const ASSET_CATALOG = [
  // Buildings (Office / Warehouse / Factory / Silo)
  { id: 'building-a',  file: 'building-a.glb',  category: 'buildings', name: 'Office A',  footprint: 1 },
  { id: 'building-b',  file: 'building-b.glb',  category: 'buildings', name: 'Office B',  footprint: 1 },
  { id: 'building-c',  file: 'building-c.glb',  category: 'buildings', name: 'Warehouse C', footprint: 2 },
  { id: 'building-d',  file: 'building-d.glb',  category: 'buildings', name: 'Warehouse D', footprint: 1 },
  { id: 'building-e',  file: 'building-e.glb',  category: 'buildings', name: 'Factory E',   footprint: 2 },
  { id: 'building-f',  file: 'building-f.glb',  category: 'buildings', name: 'Factory F',   footprint: 1 },
  { id: 'building-g',  file: 'building-g.glb',  category: 'buildings', name: 'Plant G',     footprint: 1 },
  { id: 'building-h',  file: 'building-h.glb',  category: 'buildings', name: 'Plant H',     footprint: 1 },
  { id: 'building-i',  file: 'building-i.glb',  category: 'buildings', name: 'Unit I',      footprint: 1 },
  { id: 'building-j',  file: 'building-j.glb',  category: 'buildings', name: 'Unit J',      footprint: 1 },
  { id: 'building-k',  file: 'building-k.glb',  category: 'buildings', name: 'Silo K',      footprint: 1 },
  { id: 'building-l',  file: 'building-l.glb',  category: 'buildings', name: 'Complex L',   footprint: 2 },
  { id: 'building-m',  file: 'building-m.glb',  category: 'buildings', name: 'Complex M',   footprint: 2 },
  { id: 'building-n',  file: 'building-n.glb',  category: 'buildings', name: 'Tower N',     footprint: 1 },
  { id: 'building-o',  file: 'building-o.glb',  category: 'buildings', name: 'Shed O',      footprint: 1 },
  { id: 'building-p',  file: 'building-p.glb',  category: 'buildings', name: 'Shed P',      footprint: 1 },
  { id: 'building-q',  file: 'building-q.glb',  category: 'buildings', name: 'Hall Q',      footprint: 2 },
  { id: 'building-r',  file: 'building-r.glb',  category: 'buildings', name: 'Hall R',      footprint: 2 },
  { id: 'building-s',  file: 'building-s.glb',  category: 'buildings', name: 'Block S',     footprint: 2 },
  { id: 'building-t',  file: 'building-t.glb',  category: 'buildings', name: 'Block T',     footprint: 1 },

  // Chimneys
  { id: 'chimney-basic',  file: 'chimney-basic.glb',  category: 'chimneys',  name: 'Chimney Basic',  footprint: 1 },
  { id: 'chimney-small',  file: 'chimney-small.glb',  category: 'chimneys',  name: 'Chimney Small',  footprint: 1 },
  { id: 'chimney-medium', file: 'chimney-medium.glb', category: 'chimneys',  name: 'Chimney Medium', footprint: 1 },
  { id: 'chimney-large',  file: 'chimney-large.glb',  category: 'chimneys',  name: 'Chimney Large',  footprint: 1 },

  // Tanks
  { id: 'detail-tank',       file: 'detail-tank.glb',       category: 'tanks',   name: 'Tank Small',   footprint: 1 },
  { id: 'detail-tank-large', file: 'detail-tank-large.glb', category: 'tanks',   name: 'Tank Large',   footprint: 2 },

  // Containers
  { id: 'shipping-container-a', file: 'shipping-container-a.glb', category: 'containers', name: 'Container A', footprint: 1 },
  { id: 'shipping-container-b', file: 'shipping-container-b.glb', category: 'containers', name: 'Container B', footprint: 1 },
  { id: 'shipping-container-c', file: 'shipping-container-c.glb', category: 'containers', name: 'Container C', footprint: 1 },

  // Energy
  { id: 'solar-panel-flat',          file: 'solar-panel-flat.glb',          category: 'energy', name: 'Solar Flat',        footprint: 1 },
  { id: 'solar-panel-landscape',     file: 'solar-panel-landscape.glb',     category: 'energy', name: 'Solar Landscape',   footprint: 1 },
  { id: 'solar-panel-portrait',      file: 'solar-panel-portrait.glb',      category: 'energy', name: 'Solar Portrait',    footprint: 1 },
  { id: 'solar-panel-landscape-group', file: 'solar-panel-landscape-group.glb', category: 'energy', name: 'Solar Group L', footprint: 2 },
  { id: 'solar-panel-portrait-group',  file: 'solar-panel-portrait-group.glb',  category: 'energy', name: 'Solar Group P', footprint: 2 },
  { id: 'windmill-low',   file: 'windmill-low.glb',   category: 'energy', name: 'Windmill Low',   footprint: 1 },
  { id: 'windmill',       file: 'windmill.glb',       category: 'energy', name: 'Windmill',       footprint: 1 },

  // Water
  { id: 'water-tower', file: 'water-tower.glb', category: 'water', name: 'Water Tower', footprint: 1 },
];

export const CATEGORY_ORDER = [
  { key: 'buildings', label: 'Buildings' },
  { key: 'chimneys',  label: 'Chimneys' },
  { key: 'tanks',     label: 'Tanks' },
  { key: 'containers', label: 'Containers' },
  { key: 'energy',    label: 'Energy' },
  { key: 'water',     label: 'Water' },
];

const ASSETS_DIR = 'assets';
const CELL_SIZE = 1;
const MAX_FOOTPRINT = 2;

const loader = new GLTFLoader();

export class AssetLoader {
  constructor() {
    this.cache = new Map();      // id -> { scene, box, size, footprint, materials }
    this.thumbnails = new Map(); // id -> dataURL
    this.loadCount = 0;
    this.totalCount = ASSET_CATALOG.length;
    this.onProgress = null;
  }

  async loadAll() {
    for (const entry of ASSET_CATALOG) {
      try {
        const data = await this.loadOne(entry);
        this.cache.set(entry.id, data);
      } catch (err) {
        console.error(`Failed to load ${entry.file}:`, err);
      }
      this.loadCount++;
      if (this.onProgress) this.onProgress(this.loadCount, this.totalCount);
    }
    return this.cache;
  }

  loadOne(entry) {
    return new Promise((resolve, reject) => {
      loader.load(
        `${ASSETS_DIR}/${entry.file}`,
        (gltf) => {
          const scene = gltf.scene;
          scene.updateMatrixWorld();
          const box = new THREE.Box3().setFromObject(scene);
          const size = box.getSize(new THREE.Vector3());
          const min = box.min;
          const max = box.max;

          // Normalize: recenter pivot at base-center, bottom at y=0
          const centerX = (min.x + max.x) / 2;
          const centerZ = (min.z + max.z) / 2;
          scene.position.set(-centerX, -min.y, -centerZ);
          scene.updateMatrixWorld();

          const box2 = new THREE.Box3().setFromObject(scene);
          const size2 = box2.getSize(new THREE.Vector3());

          // Determine footprint category: if either dim > 1.2, treat as 2x2
          const footprint = (size2.x > 1.2 || size2.z > 1.2) ? 2 : 1;

          // Capture original materials (do NOT replace with flat colors)
          const materials = [];
          scene.traverse((c) => {
            if (c.isMesh && c.material) {
              const mats = Array.isArray(c.material) ? c.material : [c.material];
              mats.forEach((m) => {
                if (!materials.includes(m)) materials.push(m);
              });
            }
          });

          resolve({
            id: entry.id,
            name: entry.name,
            category: entry.category,
            file: entry.file,
            footprint,
            size: size2.clone(),
            box: box2,
            scene,        // master template (kept in cache, never placed directly)
            materials,
          });
        },
        undefined,
        reject
      );
    });
  }

  get(id) {
    return this.cache.get(id);
  }

  // Clone a cached model for placement. Shares geometry/material (no reload).
  clone(id) {
    const data = this.cache.get(id);
    if (!data) return null;
    const clone = data.scene.clone();
    clone.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return { clone, data };
  }

  // Generate a thumbnail for each model using offscreen render
  async generateThumbnails(renderer, camera, scene) {
    const rtSize = 256;
    const renderTarget = new THREE.WebGLRenderTarget(rtSize, rtSize);
    const origCamera = camera.clone();

    // Thumbnail camera: orthographic, framed to model
    const thumbCam = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 50);
    thumbCam.position.set(3, 4, 3);
    thumbCam.lookAt(0, 0, 0);

    for (const [id, data] of this.cache) {
      try {
        const model = data.scene.clone();
        model.position.set(0, 0, 0);
        model.updateMatrixWorld();

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const camDist = maxDim * 3.2;

        thumbCam.position.set(camDist * 0.55, camDist * 0.65, camDist * 0.55);
        thumbCam.lookAt(0, size.y / 2, 0);
        const half = maxDim * 0.85;
        thumbCam.left = -half; thumbCam.right = half;
        thumbCam.top = half; thumbCam.bottom = -half;
        thumbCam.near = 0.1; thumbCam.far = camDist * 3;
        thumbCam.updateProjectionMatrix();

        const tempScene = new THREE.Scene();
        tempScene.add(new THREE.AmbientLight(0xffffff, 0.6));
        const dl = new THREE.DirectionalLight(0xffffff, 0.8);
        dl.position.set(5, 10, 5);
        tempScene.add(dl);
        tempScene.add(model);

        renderer.setRenderTarget(renderTarget);
        renderer.clear();
        renderer.render(tempScene, thumbCam);
        renderer.setRenderTarget(null);

        // Read pixels from renderTarget into a canvas for data URL
        const w = renderTarget.width;
        const h = renderTarget.height;
        const buffer = new Uint8Array(w * h * 4);
        renderer.readRenderTargetPixels(renderTarget, 0, 0, w, h, buffer);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        const imgData = ctx.createImageData(w, h);
        // Flip vertically (OpenGL -> canvas)
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const src = ((h - 1 - y) * w + x) * 4;
            const dst = (y * w + x) * 4;
            imgData.data[dst] = buffer[src];
            imgData.data[dst + 1] = buffer[src + 1];
            imgData.data[dst + 2] = buffer[src + 2];
            imgData.data[dst + 3] = buffer[src + 3];
          }
        }
        ctx.putImageData(imgData, 0, 0);
        const dataURL = canvas.toDataURL('image/png');
        this.thumbnails.set(id, dataURL);

        tempScene.remove(model);
        model.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
      } catch (err) {
        console.error(`Thumbnail failed for ${id}:`, err);
      }
    }

    renderTarget.dispose();
    camera.copy(origCamera);
  }

  getThumbnail(id) {
    return this.thumbnails.get(id);
  }
}
