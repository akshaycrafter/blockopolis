import * as THREE from 'three';

export class DayNightCycle {
  constructor(scene, lights) {
    this.scene = scene;
    this.lights = lights; // { hemi, dir, fill }
    this.isNight = false;
    this.transitionSpeed = 0.02;

    // Day settings
    this.day = {
      sky: 0x87CEEB,
      ground: 0x4a4a4a,
      sunColor: 0xffffff,
      sunIntensity: 0.9,
      fogColor: 0x87CEEB,
      fogNear: 20,
      fogFar: 90,
      ambientIntensity: 0.6,
      fillIntensity: 0.3,
      emissive: 0x000000,
      emissiveIntensity: 0,
    };

    // Night settings
    this.night = {
      sky: 0x0a0a1a,
      ground: 0x1a1a1a,
      sunColor: 0x4444aa,
      sunIntensity: 0.15,
      fogColor: 0x0a0a1a,
      fogNear: 15,
      fogFar: 60,
      ambientIntensity: 0.15,
      fillIntensity: 0.05,
      emissive: 0xffaa00,
      emissiveIntensity: 0.4,
    };

    this.current = { ...this.day };
    this.target = { ...this.day };
  }

  setNight(isNight) {
    this.isNight = isNight;
    this.target = isNight ? { ...this.night } : { ...this.day };
  }

  update(delta) {
    // Lerp toward target
    const s = this.transitionSpeed;
    const props = ['sky', 'ground', 'sunColor', 'sunIntensity', 'fogColor', 'fogNear', 'fogFar', 'ambientIntensity', 'fillIntensity', 'emissive', 'emissiveIntensity'];
    let changed = false;

    for (const p of props) {
      if (typeof this.current[p] === 'number') {
        const next = this.lerp(this.current[p], this.target[p], s);
        if (Math.abs(next - this.target[p]) > 0.001) changed = true;
        this.current[p] = next;
      } else if (this.current[p] instanceof THREE.Color) {
        this.current[p].lerpColors(this.current[p], this.target[p], s);
        changed = true;
      }
    }

    // Apply
    this.scene.background.set(this.current.sky);
    this.scene.fog.color.set(this.current.fogColor);
    this.scene.fog.near = this.current.fogNear;
    this.scene.fog.far = this.current.fogFar;

    this.lights.hemi.color.set(this.current.sky);
    if (!this.lights.hemi.ground) this.lights.hemi.ground = new THREE.Color();
    this.lights.hemi.ground.set(this.current.ground);
    this.lights.hemi.intensity = this.current.ambientIntensity;

    this.lights.dir.color.set(this.current.sunColor);
    this.lights.dir.intensity = this.current.sunIntensity;

    this.lights.fill.intensity = this.current.fillIntensity;

    return changed;
  }

  lerp(a, b, t) {
    return a + (b - a) * t;
  }

  getEmissive() {
    return { color: this.current.emissive, intensity: this.current.emissiveIntensity };
  }
}
