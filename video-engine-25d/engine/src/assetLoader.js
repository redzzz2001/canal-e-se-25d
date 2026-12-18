import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/**
 * AssetLoader: loads and caches GLB/GLTF models and textures,
 * normalizes GLB bounding boxes so min.y === 0, and supports
 * drag-and-drop Blob URLs for instant preview.
 */
export class AssetLoader {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.textureLoader = new THREE.TextureLoader();
    this.gltfCache = new Map();
    this.textureCache = new Map();
  }

  /**
   * Load a GLB/GLTF file and return a cloned, ground-normalized wrapper group + animations.
   * Returns null gracefully if the file is missing or fails to load.
   */
  async loadGLTF(path, options = {}) {
    if (!path) return null;
    try {
      let cached = this.gltfCache.get(path);
      if (!cached) {
        const gltf = await new Promise((resolve, reject) => {
          this.gltfLoader.load(path, resolve, undefined, reject);
        });
        cached = gltf;
        this.gltfCache.set(path, cached);
      }

      const clonedScene = SkeletonUtils.clone(cached.scene);
      const wrapper = new THREE.Group();
      wrapper.name = options.name || 'glb_wrapper';
      wrapper.add(clonedScene);

      const scale = options.scale ?? 1.0;
      clonedScene.scale.setScalar(scale);

      // Apply shading & shadows
      const shading = options.shading || 'matte';
      clonedScene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const updated = mats.map((m) => this._styleMaterial(m, shading));
            obj.material = Array.isArray(obj.material) ? updated : updated[0];
          }
        }
      });

      // Normalize bounding box so base (min.y) sits strictly at y = 0
      wrapper.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clonedScene);
      if (isFinite(box.min.y)) {
        clonedScene.position.y -= box.min.y;
      }

      return {
        group: wrapper,
        model: clonedScene,
        animations: cached.animations ? cached.animations.map((c) => c.clone()) : [],
        boundingBox: new THREE.Box3().setFromObject(wrapper)
      };
    } catch (err) {
      console.warn(`[AssetLoader] Could not load GLTF "${path}":`, err?.message || err);
      return null;
    }
  }

  /**
   * Load a texture from URL/path with optional repeat and sRGB colorSpace.
   */
  async loadTexture(path, options = {}) {
    if (!path) return null;
    const cacheKey = `${path}|${JSON.stringify(options.repeat || [1, 1])}`;
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey);
    }

    try {
      const tex = await new Promise((resolve, reject) => {
        this.textureLoader.load(path, resolve, undefined, reject);
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      if (options.repeat && Array.isArray(options.repeat)) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(options.repeat[0], options.repeat[1]);
      }
      tex.needsUpdate = true;
      this.textureCache.set(cacheKey, tex);
      return tex;
    } catch (err) {
      console.warn(`[AssetLoader] Could not load texture "${path}":`, err?.message || err);
      return null;
    }
  }

  /**
   * Create a material consistent with the 2.5D matte or toon style.
   */
  createMaterial({ color = '#888888', map = null, emissive = null, emissiveIntensity = 0, shading = 'matte', transparent = false, alphaTest = 0, side = THREE.FrontSide } = {}) {
    if (shading === 'toon') {
      return new THREE.MeshToonMaterial({
        color: new THREE.Color(color),
        map,
        emissive: emissive ? new THREE.Color(emissive) : new THREE.Color(0x000000),
        emissiveIntensity,
        transparent,
        alphaTest,
        side
      });
    }
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      map,
      roughness: 0.85,
      metalness: 0.06,
      emissive: emissive ? new THREE.Color(emissive) : new THREE.Color(0x000000),
      emissiveIntensity,
      transparent,
      alphaTest,
      side
    });
  }

  _styleMaterial(mat, shading) {
    const cloned = mat.clone();
    if (shading === 'toon') {
      return new THREE.MeshToonMaterial({
        color: cloned.color ? cloned.color.clone() : new THREE.Color(0xffffff),
        map: cloned.map || null,
        transparent: cloned.transparent,
        opacity: cloned.opacity
      });
    }
    if ('roughness' in cloned) {
      cloned.roughness = Math.max(0.75, Math.min(0.95, cloned.roughness ?? 0.85));
    }
    if ('metalness' in cloned) {
      cloned.metalness = Math.min(0.15, cloned.metalness ?? 0.05);
    }
    return cloned;
  }

  clearCache() {
    this.gltfCache.clear();
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
  }
}
