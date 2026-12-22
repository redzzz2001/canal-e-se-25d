import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const EASINGS = {
  linear: (x) => x,
  easeInCubic: (x) => x * x * x,
  easeOutCubic: (x) => 1 - Math.pow(1 - x, 3),
  easeInOutCubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  easeOutExpo: (x) => (x === 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  easeOutBack: (x) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  },
  easeInOutExpo: (x) =>
    x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2,
  spring: (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
  }
};

/**
 * CameraSystem: keyframed 2.5D cinematic camera (Perspective low-FOV or Orthographic),
 * deterministic breathing, and OrbitControls free-camera inspector.
 */
export class CameraSystem {
  constructor(rendererDomElement, width = 1920, height = 1080, mode = 'perspective') {
    this.domElement = rendererDomElement;
    this.aspect = width / height;
    this.mode = mode;
    this.orthoSize = 4.2;

    this.camera = this._createCamera(mode, this.aspect);
    this.controls = new OrbitControls(this.camera, this.domElement);
    this.controls.enableDamping = false;
    this.controls.enabled = false;
    this.freeCamEnabled = false;

    this.currentLookAt = new THREE.Vector3(0, 1.1, 0);
    this.breathingEnabled = true;
    this.breathingAmplitude = 0.025;
  }

  _createCamera(mode, aspect) {
    if (mode === 'orthographic') {
      const s = this.orthoSize;
      const cam = new THREE.OrthographicCamera(-s * aspect, s * aspect, s, -s, 0.1, 120);
      cam.position.set(0, 2.2, 7.5);
      return cam;
    }
    const cam = new THREE.PerspectiveCamera(32, aspect, 0.25, 120);
    cam.position.set(0, 2.2, 7.5);
    return cam;
  }

  setMode(mode) {
    if (mode === this.mode) return;
    const pos = this.camera.position.clone();
    this.mode = mode;
    this.camera = this._createCamera(mode, this.aspect);
    this.camera.position.copy(pos);
    this.camera.lookAt(this.currentLookAt);

    this.controls.dispose();
    this.controls = new OrbitControls(this.camera, this.domElement);
    this.controls.enableDamping = false;
    this.controls.target.copy(this.currentLookAt);
    this.controls.enabled = this.freeCamEnabled;
  }

  resize(width, height) {
    this.aspect = width / height;
    if (this.camera.isPerspectiveCamera) {
      this.camera.aspect = this.aspect;
    } else {
      const s = this.orthoSize;
      this.camera.left = -s * this.aspect;
      this.camera.right = s * this.aspect;
      this.camera.top = s;
      this.camera.bottom = -s;
    }
    this.camera.updateProjectionMatrix();
  }

  setFreeCam(enabled) {
    this.freeCamEnabled = enabled;
    this.controls.enabled = enabled;
    if (enabled) {
      this.controls.target.copy(this.currentLookAt);
      this.controls.update();
    }
  }

  /**
   * Deterministically evaluate camera transform at scene local time t.
   * Supports keyframe roll (dutch angle) and deterministic impact shakes.
   */
  updateAtTime(keyframes, localT, globalT, shakes = null) {
    if (this.freeCamEnabled) {
      this.controls.update();
      return;
    }

    if (!keyframes || keyframes.length === 0) {
      this.camera.position.set(0, 2.2, 7.5);
      this.currentLookAt.set(0, 1.1, 0);
      this.camera.lookAt(this.currentLookAt);
      return;
    }

    const sorted = [...keyframes].sort((a, b) => a.time - b.time);

    let prev = sorted[0];
    let next = sorted[sorted.length - 1];

    if (localT <= prev.time) {
      next = prev;
    } else if (localT >= next.time) {
      prev = next;
    } else {
      for (let i = 0; i < sorted.length - 1; i++) {
        if (localT >= sorted[i].time && localT <= sorted[i + 1].time) {
          prev = sorted[i];
          next = sorted[i + 1];
          break;
        }
      }
    }

    const span = next.time - prev.time;
    const rawAlpha = span > 0 ? Math.max(0, Math.min(1, (localT - prev.time) / span)) : 1;
    const easeFn = EASINGS[next.easing || prev.easing || 'easeInOutCubic'] || EASINGS.easeInOutCubic;
    const alpha = easeFn(rawAlpha);

    const p0 = new THREE.Vector3(...(prev.pos || [0, 2.2, 7.5]));
    const p1 = new THREE.Vector3(...(next.pos || prev.pos || [0, 2.2, 7.5]));
    const pos = p0.lerp(p1, alpha);

    const l0 = new THREE.Vector3(...(prev.lookAt || [0, 1.1, 0]));
    const l1 = new THREE.Vector3(...(next.lookAt || prev.lookAt || [0, 1.1, 0]));
    const look = l0.lerp(l1, alpha);

    // Deterministic subtle camera breathing
    if (this.breathingEnabled) {
      const amp = this.breathingAmplitude;
      pos.x += Math.sin(globalT * 0.75) * amp;
      pos.y += Math.cos(globalT * 1.15) * (amp * 0.75);
      look.y += Math.sin(globalT * 0.9) * (amp * 0.3);
    }

    // Deterministic impact camera shake (e.g. lever pull, big reveal, comedic punch)
    if (Array.isArray(shakes)) {
      for (const sh of shakes) {
        const st = Number(sh.time) || 0;
        const dur = Math.max(0.05, Number(sh.duration) || 0.3);
        if (localT >= st && localT <= st + dur) {
          const p = (localT - st) / dur;
          const env = (1 - p) * (1 - p);
          const amp = (Number(sh.intensity) || 0.14) * env;
          pos.x += Math.sin(localT * 62.0) * amp;
          pos.y += Math.cos(localT * 74.0) * amp * 0.8;
          look.x += Math.sin(localT * 55.0) * amp * 0.35;
        }
      }
    }

    this.camera.position.copy(pos);
    this.currentLookAt.copy(look);
    this.camera.lookAt(look);

    // Optional dutch-angle roll
    const roll0 = prev.roll ?? 0;
    const roll1 = next.roll ?? roll0;
    const roll = roll0 + (roll1 - roll0) * alpha;
    if (Math.abs(roll) > 0.0001) {
      this.camera.rotateZ(roll);
    }

    const fov0 = prev.fov ?? 32;
    const fov1 = next.fov ?? fov0;
    const fov = fov0 + (fov1 - fov0) * alpha;
    if (this.camera.isPerspectiveCamera && Math.abs(this.camera.fov - fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * Export current camera state as a JSON snippet ready to paste into video.json.
   */
  getCurrentKeyframeJSON(currentTime = 0) {
    const r = (n) => Math.round(n * 1000) / 1000;
    const pos = this.camera.position;
    const target = this.freeCamEnabled ? this.controls.target : this.currentLookAt;
    const fov = this.camera.isPerspectiveCamera ? r(this.camera.fov) : 32;

    return {
      time: r(currentTime),
      pos: [r(pos.x), r(pos.y), r(pos.z)],
      lookAt: [r(target.x), r(target.y), r(target.z)],
      fov,
      easing: 'easeInOutCubic'
    };
  }
}
