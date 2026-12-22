import * as THREE from 'three';
import { drawCartoon2DCharacter, normalizeCharacterConfig } from './characterGenerator.js';

const MOUTH_MORPH_CANDIDATES = [
  'mouthOpen',
  'jawOpen',
  'viseme_aa',
  'viseme_O',
  'mouth_open',
  'JawOpen',
  'MouthOpen',
  'A'
];

/**
 * CharacterSystem:
 * Supports 3 character modes in video.json:
 *  1. "cartoon2d" (high-res 2D cutout on PlaneGeometry using characterGenerator.js,
 *     with thick black outlines, customizable skin/hair/outfit/accessories/freckles,
 *     dynamic expressions, deterministic blinking, 2D lip-sync, Y-billboard, squash & stretch).
 *  2. "sprite2d" (imported transparent PNGs per expression/mouth).
 *  3. "glb" (3D glTF/GLB with AnimationMixer.setTime + morph targets, falls back to cartoon2d).
 */
export class CharacterSystem {
  constructor(threeScene, assetLoader) {
    this.scene = threeScene;
    this.assetLoader = assetLoader;
    this.root = new THREE.Group();
    this.root.name = 'characters_root';
    this.scene.add(this.root);

    this.characters = new Map();
  }

  async loadCast(projectConfig) {
    this.clear();

    const cast = projectConfig.cast || [];
    const charAssets = projectConfig.assets?.characters || {};
    const shading = projectConfig.meta?.shading || 'toon';

    for (let idx = 0; idx < cast.length; idx++) {
      const member = cast[idx];
      const def = charAssets[member.assetId] || { type: 'cartoon2d' };
      const instance = await this._createCharacter(member, def, shading, idx);
      this.characters.set(member.id, instance);
      this.root.add(instance.group);
    }
  }

  /**
   * Live-update a cartoon2d character's appearance from the Character Generator UI.
   */
  updateCartoon2DConfig(charId, patch) {
    const char = this.characters.get(charId);
    if (!char || char.kind !== 'cartoon2d') return null;
    char.config = { ...char.config, ...patch };
    char.lastDrawKey = ''; // Force immediate redraw on next renderAtTime
    return char.config;
  }

  getCartoon2DConfig(charId) {
    const char = this.characters.get(charId);
    if (!char || char.kind !== 'cartoon2d') return null;
    return { ...char.config };
  }

  async addDroppedGLB(blobUrl, id = 'dropped_char') {
    this._removeIfExists(id);
    const member = { id, position: [0, 0, 1.2], rotationY: 0 };
    const def = { type: 'glb', path: blobUrl, scale: 1.0 };
    const instance = await this._createCharacter(member, def, 'toon', 9);
    this.characters.set(id, instance);
    this.root.add(instance.group);
    return instance;
  }

  async addDroppedSprite2D(blobUrl, id = 'dropped_sprite2d') {
    this._removeIfExists(id);
    const member = { id, position: [0, 0, 1.2], rotationY: 0 };
    const def = { type: 'sprite2d', path: blobUrl, scale: 1.0 };
    const instance = await this._createCharacter(member, def, 'toon', 10);
    this.characters.set(id, instance);
    this.root.add(instance.group);
    return instance;
  }

  _removeIfExists(id) {
    if (this.characters.has(id)) {
      const prev = this.characters.get(id);
      this.root.remove(prev.group);
      this._disposeChar(prev);
      this.characters.delete(id);
    }
  }

  async _createCharacter(member, def, shading, seedIdx = 0) {
    const basePos = member.position || [0, 0, 0];
    const baseRotY = member.rotationY ?? 0;

    if (def.type === 'glb' && def.path) {
      const glbChar = await this._createGLBCharacter(member, def, shading, basePos, baseRotY);
      if (glbChar) return glbChar;
    }

    if (def.type === 'sprite2d') {
      const spriteChar = await this._createSprite2DCharacter(member, def, basePos, baseRotY, seedIdx);
      if (spriteChar) return spriteChar;
    }

    return this._createCartoon2DCharacter(member, def, basePos, baseRotY, seedIdx);
  }

  async _createSprite2DCharacter(member, def, basePos, baseRotY, seedIdx) {
    const textures = new Map();
    const spriteMap = def.sprites || {};

    if (def.path) {
      const tex = await this.assetLoader.loadTexture(def.path);
      if (tex) textures.set('idle', tex);
    }
    for (const [key, path] of Object.entries(spriteMap)) {
      const tex = await this.assetLoader.loadTexture(path);
      if (tex) textures.set(key.toLowerCase(), tex);
    }

    if (textures.size === 0) return null;

    const defaultTex = textures.get('idle') || textures.get('neutral') || textures.values().next().value;
    const scale = def.scale ?? 1.0;
    const height = 1.9 * scale;
    const aspect =
      defaultTex.image && defaultTex.image.height
        ? defaultTex.image.width / defaultTex.image.height
        : 0.68;
    const width = height * aspect;

    const group = new THREE.Group();
    group.name = member.id;
    group.position.set(...basePos);

    const pivot = new THREE.Group();
    group.add(pivot);

    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      map: defaultTex,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide
    });

    const plane = new THREE.Mesh(geo, mat);
    plane.position.y = height / 2;
    plane.castShadow = true;
    pivot.add(plane);

    group.add(this._createContactShadow(width * 0.4));

    return {
      id: member.id,
      kind: 'sprite2d',
      group,
      pivot,
      plane,
      material: mat,
      textures,
      defaultTex,
      basePos: [...basePos],
      baseRotY,
      baseHeight: height,
      seedOffset: seedIdx * 1.37
    };
  }

  _createCartoon2DCharacter(member, def, basePos, baseRotY, seedIdx) {
    const config = normalizeCharacterConfig(def, seedIdx);
    const height = 1.9 * config.scale;
    const width = height * (512 / 768);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 768;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    const group = new THREE.Group();
    group.name = member.id;
    group.position.set(...basePos);

    const pivot = new THREE.Group();
    group.add(pivot);

    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide
    });

    const plane = new THREE.Mesh(geo, mat);
    plane.position.y = height / 2;
    plane.castShadow = true;
    pivot.add(plane);

    group.add(this._createContactShadow(0.38 * config.scale));

    const instance = {
      id: member.id,
      kind: 'cartoon2d',
      group,
      pivot,
      plane,
      canvas,
      ctx,
      texture,
      config,
      basePos: [...basePos],
      baseRotY,
      baseHeight: height,
      seedOffset: seedIdx * 1.43,
      lastDrawKey: ''
    };

    drawCartoon2DCharacter(ctx, 512, 768, config, {});
    texture.needsUpdate = true;
    return instance;
  }

  _createContactShadow(radius) {
    const geo = new THREE.CircleGeometry(radius, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x16141a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });
    const disc = new THREE.Mesh(geo, mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.012;
    return disc;
  }

  async _createGLBCharacter(member, def, shading, basePos, baseRotY) {
    const loaded = await this.assetLoader.loadGLTF(def.path, {
      name: member.id,
      scale: def.scale ?? 1.0,
      shading
    });
    if (!loaded) return null;

    const group = loaded.group;
    group.position.set(...basePos);
    group.rotation.y = baseRotY;

    const mixer = new THREE.AnimationMixer(loaded.model);
    const actions = new Map();
    for (const clip of loaded.animations) {
      actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
    }

    const morphTargets = [];
    let headBone = null;
    let jawBone = null;
    loaded.model.traverse((node) => {
      if (node.isMesh && node.morphTargetDictionary && node.morphTargetInfluences) {
        for (const candidate of MOUTH_MORPH_CANDIDATES) {
          if (candidate in node.morphTargetDictionary) {
            morphTargets.push({ mesh: node, index: node.morphTargetDictionary[candidate] });
            break;
          }
        }
      }
      if (node.isBone || node.type === 'Object3D') {
        const lower = node.name.toLowerCase();
        if (!jawBone && lower.includes('jaw')) jawBone = node;
        if (!headBone && lower.includes('head')) headBone = node;
      }
    });

    return {
      id: member.id,
      kind: 'glb',
      group,
      model: loaded.model,
      basePos: [...basePos],
      baseRotY,
      mixer,
      actions,
      activeAction: null,
      morphTargets,
      headBone,
      jawBone,
      headBaseRotX: headBone ? headBone.rotation.x : 0,
      jawBaseRotX: jawBone ? jawBone.rotation.x : 0,
      modelBaseScaleY: loaded.model.scale.y
    };
  }

  updateAtTime(charStates, globalTime, cameraPos = null) {
    for (const [id, char] of this.characters.entries()) {
      const st = charStates.get(id) || {
        visible: true,
        action: 'idle',
        expression: 'neutral',
        mouthShape: 'closed',
        localTime: globalTime,
        lipSync: 0,
        flipX: false
      };

      char.group.visible = st.visible !== false;
      if (!char.group.visible) continue;

      const pos = st.position || char.basePos;
      char.group.position.set(pos[0], pos[1], pos[2]);

      if (char.kind === 'glb') {
        char.group.rotation.y = st.rotationY ?? char.baseRotY;
        this._updateGLBCharacter(char, st, globalTime);
      } else {
        if (cameraPos) {
          const dx = cameraPos.x - char.group.position.x;
          const dz = cameraPos.z - char.group.position.z;
          char.group.rotation.y = Math.atan2(dx, dz);
        } else {
          char.group.rotation.y = st.rotationY ?? char.baseRotY;
        }

        if (char.kind === 'cartoon2d') {
          this._updateCartoon2DCharacter(char, st, globalTime);
        } else if (char.kind === 'sprite2d') {
          this._updateSprite2DCharacter(char, st, globalTime);
        }
      }
    }
  }

  _apply25DCartoonMotion(char, st, globalTime) {
    const t = st.localTime;
    const action = st.action || 'idle';
    const lip = Math.max(0, Math.min(1, st.lipSync || 0));
    const flipSign = st.flipX ? -1 : 1;

    let scaleX = 1.0;
    let scaleY = 1.0;
    let wobbleZ = 0.0;
    let hopY = 0.0;
    let offsetX = 0.0;

    if (action === 'collapse' || st.expression === 'dead') {
      // Collapsed / dead lying flat on the ground, centered in camera frame
      hopY = 0.58;
      offsetX = -0.85 * flipSign;
      wobbleZ = -Math.PI / 2 * flipSign;
      scaleX = 0.85;
      scaleY = 0.85;
    } else if (action === 'walk') {
      const step = t * 9.0;
      hopY = Math.abs(Math.sin(step)) * 0.14;
      wobbleZ = Math.sin(step) * 0.085;
      scaleY = 1.0 + Math.abs(Math.sin(step)) * 0.04;
      scaleX = 1.0 - Math.abs(Math.sin(step)) * 0.03;
    } else if (st.expression === 'pain') {
      // Shivering / trembling in pain
      wobbleZ = Math.sin(globalTime * 28 + char.seedOffset) * 0.055;
      scaleY = 0.96 + Math.abs(Math.sin(globalTime * 14)) * 0.04;
      scaleX = 1.04 - Math.abs(Math.sin(globalTime * 14)) * 0.03;
    } else if (st.expression === 'sick') {
      // Slow dizzy swaying
      wobbleZ = Math.sin(globalTime * 3.4 + char.seedOffset) * 0.085;
      scaleY = 0.97 + Math.sin(globalTime * 2.4) * 0.02;
      scaleX = 1.02;
    } else if (action === 'talk' || lip > 0.1) {
      const talkPulse = lip * 0.065 + Math.sin(globalTime * 8.2 + char.seedOffset) * 0.022;
      hopY = Math.abs(Math.sin(globalTime * 5.2 + char.seedOffset)) * 0.05;
      scaleY = 1.0 + talkPulse;
      scaleX = 1.0 - talkPulse * 0.55;
      wobbleZ = Math.sin(t * 4.6 + char.seedOffset) * 0.048;
    } else if (action === 'point') {
      scaleY = 1.05 + Math.sin(globalTime * 6.0) * 0.02;
      scaleX = 0.96;
      wobbleZ = -0.065 * flipSign;
      hopY = Math.abs(Math.sin(globalTime * 4.5)) * 0.04;
    } else if (st.expression === 'happy' || st.expression === 'surprised') {
      // Lively bouncy squash & stretch reaction!
      const bounce = Math.abs(Math.sin(globalTime * 5.8 + char.seedOffset));
      hopY = bounce * 0.11;
      scaleY = 0.96 + bounce * 0.08;
      scaleX = 1.04 - bounce * 0.06;
      wobbleZ = Math.sin(globalTime * 3.8 + char.seedOffset) * 0.055;
    } else if (st.expression === 'angry') {
      // Tense rapid bobbing
      const pulse = Math.abs(Math.sin(globalTime * 9.5 + char.seedOffset));
      hopY = pulse * 0.05;
      scaleY = 0.97 + pulse * 0.05;
      scaleX = 1.04 - pulse * 0.04;
      wobbleZ = Math.sin(globalTime * 11 + char.seedOffset) * 0.04;
    } else {
      // Cozy lively idle: gentle breathing + expressive head/body weight shift (never stiff!)
      const breath = Math.sin(globalTime * 3.4 + char.seedOffset) * 0.032;
      hopY = Math.max(0, Math.sin(globalTime * 3.4 + char.seedOffset)) * 0.035;
      scaleY = 1.0 + breath;
      scaleX = 1.0 - breath * 0.5;
      wobbleZ = Math.sin(globalTime * 2.1 + char.seedOffset) * 0.042;
    }

    char.pivot.position.x = offsetX;
    char.pivot.position.y = hopY;
    char.pivot.rotation.z = wobbleZ;
    char.pivot.scale.set(scaleX * flipSign, scaleY, 1);
  }

  _updateSprite2DCharacter(char, st, globalTime) {
    this._apply25DCartoonMotion(char, st, globalTime);

    const expr = (st.expression || 'idle').toLowerCase();
    const isSpeaking = (st.lipSync || 0) > 0.25;
    let tex = null;

    if (isSpeaking && char.textures.has('talk')) {
      tex = char.textures.get('talk');
    } else if (char.textures.has(expr)) {
      tex = char.textures.get(expr);
    } else {
      tex = char.defaultTex;
    }

    if (tex && char.material.map !== tex) {
      char.material.map = tex;
      char.material.needsUpdate = true;
    }
  }

  _updateCartoon2DCharacter(char, st, globalTime) {
    this._apply25DCartoonMotion(char, st, globalTime);

    const blinkCycle = (globalTime + char.seedOffset) % 3.5;
    const noBlinkExpr = ['surprised', 'dead', 'pain', 'sick'].includes(st.expression);
    const isBlinking = st.expression === 'blink' || (blinkCycle > 3.36 && !noBlinkExpr);

    const expr = st.expression || 'neutral';
    const mouth = st.mouthShape || 'closed';
    const action = st.action || 'idle';
    const poseStep =
      ['talk', 'walk', 'point'].includes(action) || ['happy', 'surprised', 'angry'].includes(expr)
        ? Math.floor((globalTime * 5.5 + char.seedOffset) % 4)
        : Math.floor((globalTime * 2.2 + char.seedOffset) % 2);

    const drawKey = `${expr}|${mouth}|${isBlinking ? 1 : 0}|${action}|${poseStep}`;
    if (drawKey !== char.lastDrawKey) {
      char.lastDrawKey = drawKey;
      drawCartoon2DCharacter(char.ctx, char.canvas.width, char.canvas.height, char.config, {
        expression: expr,
        mouthShape: mouth,
        isBlinking,
        action,
        poseStep
      });
      char.texture.needsUpdate = true;
    }
  }

  _updateGLBCharacter(char, st, globalTime) {
    const actionName = (st.action || 'idle').toLowerCase();
    let clipAction = char.actions.get(actionName);

    if (!clipAction && char.actions.size > 0) {
      for (const [name, act] of char.actions.entries()) {
        if (name.includes(actionName)) {
          clipAction = act;
          break;
        }
      }
      if (!clipAction) clipAction = char.actions.values().next().value;
    }

    if (clipAction) {
      if (char.activeAction !== clipAction) {
        for (const act of char.actions.values()) act.stop();
        clipAction.reset().play();
        char.activeAction = clipAction;
      }
      char.mixer.setTime(st.localTime);
    }

    const lip = Math.max(0, Math.min(1, st.lipSync || 0));
    if (char.morphTargets.length > 0) {
      for (const mt of char.morphTargets) mt.mesh.morphTargetInfluences[mt.index] = lip;
    } else if (char.jawBone) {
      char.jawBone.rotation.x = char.jawBaseRotX + lip * 0.35;
    } else if (char.headBone) {
      char.headBone.rotation.x = char.headBaseRotX + lip * 0.08 * Math.sin(globalTime * 16);
    }
  }

  _disposeChar(char) {
    if (char.texture) char.texture.dispose();
    char.group?.traverse?.((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => m.dispose?.());
      }
    });
  }

  clear() {
    for (const char of this.characters.values()) {
      this.root.remove(char.group);
      this._disposeChar(char);
    }
    this.characters.clear();
  }
}
