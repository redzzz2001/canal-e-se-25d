import * as THREE from 'three';
import { drawCartoon2DCharacter, normalizeCharacterConfig } from './characterGenerator.js';
import { buildKitProp } from './kitProps.js';
import {
  getV4ThemeDefaults,
  buildFarmPondTheme,
  buildLighthouseRoomTheme,
  buildBeachTownTheme,
  updateV4AnimatedProps
} from './themesV4.js';
import { buildDiyCutawayFarmTheme, updateDiyCutawayFarm } from './diyCutawayFarm.js';
import { buildDiyCutawayFarmFullTheme, updateDiyCutawayFarmFull } from './diyCutawayFarmFull.js';
import { buildViralCutawayTheme, updateViralCutaway } from './viralCutawayDiorama.js';
import { buildCustomHeroScene, spawnCustomObjectsOnStage, updateHeroPropAnim } from './heroScenes3D.js';
import { WORLD_RECIPES, hasWorldRecipe, buildWorldFromCatalog } from './worldCatalog.js';
import { buildMegaObject, updateMegaObjectAnim } from './megaObjectLibrary.js';

/**
 * SceneBuilder: builds 5+ distinct stylized 3D Toon / Cel-Shaded 2.5D environments
 * ("day_street", "park", "downtown", "bedroom_lab", "night", "studio")
 * with thick black cartoon outlines, deterministic 3D toon cars passing by,
 * and deterministic 2D cartoon pedestrians strolling in the background.
 */
export class SceneBuilder {
  constructor(threeScene, assetLoader) {
    this.scene = threeScene;
    this.assetLoader = assetLoader;

    this.root = new THREE.Group();
    this.root.name = 'environment_root';
    this.scene.add(this.root);

    this.backgroundLayer = new THREE.Group();
    this.backgroundLayer.name = 'layer_background';
    this.midgroundLayer = new THREE.Group();
    this.midgroundLayer.name = 'layer_midground';
    this.foregroundLayer = new THREE.Group();
    this.foregroundLayer.name = 'layer_foreground';
    this.lightsGroup = new THREE.Group();
    this.lightsGroup.name = 'lights_group';

    this.root.add(this.backgroundLayer, this.midgroundLayer, this.foregroundLayer, this.lightsGroup);

    this.toonGradient = this._createToonGradient();
    this.outlineLineMat = new THREE.LineBasicMaterial({ color: 0x111113 });
    this.outlineHullMat = new THREE.MeshBasicMaterial({
      color: 0x111113,
      side: THREE.BackSide,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2
    });

    this.particleSystem = null;
    this.particleSeeds = [];
    this.clouds = [];
    this.animatedProps = [];
    this.cutawayAnims = [];
    this.trafficCars = [];
    this.pedestrians = [];
    this.propsMap = new Map();
    this.floorMesh = null;
  }

  _createToonGradient() {
    const colors = new Uint8Array([115, 115, 115, 255, 195, 195, 195, 255, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  _makeToonMat(color, { map = null, emissive = null, emissiveIntensity = 0 } = {}) {
    return new THREE.MeshToonMaterial({
      color: new THREE.Color(color),
      map,
      gradientMap: this.toonGradient,
      emissive: emissive ? new THREE.Color(emissive) : new THREE.Color(0x000000),
      emissiveIntensity
    });
  }

  _createOutlinedMesh(
    geometry,
    color,
    { outline = 'edges', hullScale = 1.05, map = null, emissive = null, emissiveIntensity = 0 } = {}
  ) {
    const mat = this._makeToonMat(color, { map, emissive, emissiveIntensity });
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if (outline === 'edges') {
      const edges = new THREE.EdgesGeometry(geometry, 25);
      const line = new THREE.LineSegments(edges, this.outlineLineMat);
      mesh.add(line);
    } else if (outline === 'hull') {
      const hull = new THREE.Mesh(geometry, this.outlineHullMat);
      hull.scale.setScalar(hullScale);
      mesh.add(hull);
    }
    return mesh;
  }

  async build(sceneDef, projectConfig) {
    this.clear();

    const meta = projectConfig.meta || {};
    const assets = projectConfig.assets || {};
    const env = sceneDef.environment || {};
    const theme = env.theme || 'day_street';
    const shading = meta.shading || 'toon';

    const themeDefaults = this._getThemeDefaults(theme);

    const bgColor =
      (env.customScene && env.customScene.skyColor) ||
      env.backgroundColor ||
      meta.backgroundColor ||
      themeDefaults.sky;
    this.scene.background = new THREE.Color(bgColor);

    const fogCfg = env.fog || meta.fog;
    if (fogCfg && fogCfg.density > 0) {
      this.scene.fog = new THREE.FogExp2(fogCfg.color || bgColor, fogCfg.density);
    } else {
      this.scene.fog = new THREE.FogExp2(bgColor, themeDefaults.fogDensity);
    }

    this._setupLights(env.lights || {}, themeDefaults);

    const hasCustomObjects = Boolean(env.customScene && Array.isArray(env.customScene.objects) && env.customScene.objects.length > 0);

    if (env.cutaway3d) {
      await this._buildCutaway3DScene(env.cutaway3d);
    } else if (theme === 'viral_cutaway') {
      buildViralCutawayTheme(this, env);
    } else if (theme === 'diy_cutaway_farm_full') {
      buildDiyCutawayFarmFullTheme(this, env);
    } else if (theme === 'diy_cutaway_farm') {
      buildDiyCutawayFarmTheme(this, env);
    } else if (theme === 'farm_pond') {
      buildFarmPondTheme(this, env);
    } else if (theme === 'lighthouse_room') {
      buildLighthouseRoomTheme(this, env);
    } else if (theme === 'beach_town') {
      buildBeachTownTheme(this, env);
    } else if (hasWorldRecipe(theme)) {
      const res = buildWorldFromCatalog(this, theme, { forCutaway: false });
      if (!res.isIndoorOrNight) {
        this.clouds = [];
        for (const [cx, cy, cz, cs, cseed] of [[-3.1, 6.2, -14, 1.15, 1], [2.8, 6.8, -16, 1.25, 2]]) {
          const cl = buildKitProp('cloud', { scale: cs, seed: cseed });
          if (cl) {
            cl.position.set(cx, cy, cz);
            cl.userData.baseX = cx;
            cl.userData.speed = 0.08;
            this.backgroundLayer.add(cl);
            this.clouds.push(cl);
          }
        }
      }
      if (hasCustomObjects) {
        spawnCustomObjectsOnStage(this, env.customScene);
      }
    } else if (theme === 'underground') {
      await this._buildUndergroundScene();
      if (hasCustomObjects) spawnCustomObjectsOnStage(this, env.customScene);
    } else if (theme === 'elevator') {
      await this._buildElevatorScene();
      if (hasCustomObjects) spawnCustomObjectsOnStage(this, env.customScene);
    } else if (theme === 'ocean') {
      await this._buildOceanScene();
      if (hasCustomObjects) spawnCustomObjectsOnStage(this, env.customScene);
    } else if (theme === 'forest') {
      await this._buildForestScene();
      if (hasCustomObjects) spawnCustomObjectsOnStage(this, env.customScene);
    } else if (theme === 'office') {
      await this._buildOfficeScene();
      if (hasCustomObjects) spawnCustomObjectsOnStage(this, env.customScene);
    } else if (theme === 'hospital') {
      await this._buildHospitalScene();
      if (hasCustomObjects) spawnCustomObjectsOnStage(this, env.customScene);
    } else if (hasCustomObjects) {
      buildCustomHeroScene(this, env.customScene);
    } else if (theme === 'park') {
      await this._buildParkScene(env, assets);
    } else if (theme === 'downtown') {
      await this._buildDowntownScene(env, assets);
    } else if (theme === 'bedroom_lab') {
      await this._buildBedroomLabScene(env, assets);
    } else if (theme === 'day_street' || theme === 'night' || theme === 'night_street') {
      await this._buildCartoonStreet(env, assets, theme === 'night' || theme === 'night_street');
    } else {
      await this._buildParkScene(env, assets);
    }

    // Optional NESSA CIDADE visual magic effects (clean confetti / balloon)
    if (env.magicEffect === 'confetti' || env.magicEffect === 'balloon') {
      this._buildMagicEffect(env.magicEffect);
    }

    // Extra custom layers from video.json
    const layers = env.layers || {};
    for (const [layerName, targetGroup] of [
      ['background', this.backgroundLayer],
      ['midground', this.midgroundLayer],
      ['foreground', this.foregroundLayer]
    ]) {
      if (Array.isArray(layers[layerName])) {
        for (const item of layers[layerName]) {
          const mesh = await this._buildLayerElement(item, assets, shading);
          if (mesh) targetGroup.add(mesh);
        }
      }
    }

    // Scene Props from video.json
    for (const propInst of sceneDef.props || []) {
      const propObj = await this._buildPropInstance(propInst, assets, shading);
      if (propObj) {
        const targetLayer =
          propInst.layer === 'background'
            ? this.backgroundLayer
            : propInst.layer === 'foreground'
              ? this.foregroundLayer
              : this.midgroundLayer;
        targetLayer.add(propObj);
        this.propsMap.set(propInst.id, propObj);
      }
    }

    if (env.particles && env.particles.count > 0) {
      this._buildParticles(env.particles);
    }
  }

  _getThemeDefaults(theme) {
    const v4 = getV4ThemeDefaults(theme);
    if (v4) return v4;
    const rec = WORLD_RECIPES[String(theme || '').toLowerCase().trim()];
    if (rec) {
      return {
        sky: rec.sky[1] || rec.sky[0] || '#7ec0ee',
        fogDensity: rec.night ? 0.015 : 0.006,
        hemiSky: rec.sky[2] || '#ffffff',
        hemiGround: rec.floor || '#7ac774',
        hemiInt: rec.night ? 0.8 : 1.1,
        keyColor: rec.night ? '#c9dcff' : '#fff9db',
        keyInt: rec.night ? 1.4 : 1.85,
        fillColor: rec.sky[1] || '#b3e5fc',
        fillInt: 0.6,
        rimColor: rec.night ? '#38bdf8' : '#ffe066',
        rimInt: rec.night ? 1.3 : 0.8,
      };
    }
    if (theme === 'underground') {
      return {
        sky: '#1c120c',
        fogDensity: 0.045,
        hemiSky: '#6b4c35',
        hemiGround: '#1a0f08',
        hemiInt: 0.65,
        keyColor: '#f59e0b',
        keyInt: 1.3,
        fillColor: '#78350f',
        fillInt: 0.45,
        rimColor: '#fbbf24',
        rimInt: 1.1
      };
    }
    if (theme === 'elevator') {
      return {
        sky: '#1e293b',
        fogDensity: 0.018,
        hemiSky: '#cbd5e1',
        hemiGround: '#334155',
        hemiInt: 0.85,
        keyColor: '#f8fafc',
        keyInt: 1.35,
        fillColor: '#ef4444',
        fillInt: 0.55,
        rimColor: '#ef4444',
        rimInt: 1.4
      };
    }
    if (theme === 'ocean') {
      return {
        sky: '#38bdf8',
        fogDensity: 0.012,
        hemiSky: '#e0f2fe',
        hemiGround: '#0369a1',
        hemiInt: 1.1,
        keyColor: '#fffbeb',
        keyInt: 1.8,
        fillColor: '#0ea5e9',
        fillInt: 0.65,
        rimColor: '#7dd3fc',
        rimInt: 0.9
      };
    }
    if (theme === 'forest') {
      return {
        sky: '#4b7f52',
        fogDensity: 0.02,
        hemiSky: '#a7f3d0',
        hemiGround: '#14532d',
        hemiInt: 0.9,
        keyColor: '#fef9c3',
        keyInt: 1.55,
        fillColor: '#16a34a',
        fillInt: 0.55,
        rimColor: '#bbf7d0',
        rimInt: 0.8
      };
    }
    if (theme === 'office' || theme === 'hospital') {
      return {
        sky: theme === 'hospital' ? '#e0f2fe' : '#e2e8f0',
        fogDensity: 0.006,
        hemiSky: '#ffffff',
        hemiGround: '#cbd5e1',
        hemiInt: 1.1,
        keyColor: '#ffffff',
        keyInt: 1.75,
        fillColor: '#bae6fd',
        fillInt: 0.6,
        rimColor: '#38bdf8',
        rimInt: 0.8
      };
    }
    if (theme === 'night' || theme === 'night_street') {
      return {
        sky: '#151a33',
        fogDensity: 0.024,
        hemiSky: '#6b82c9',
        hemiGround: '#1a1d2e',
        hemiInt: 0.75,
        keyColor: '#c9dcff',
        keyInt: 1.45,
        fillColor: '#5c7cfa',
        fillInt: 0.55,
        rimColor: '#ffd43b',
        rimInt: 1.6
      };
    }
    if (theme === 'bedroom_lab') {
      return {
        sky: '#dce6f5',
        fogDensity: 0.008,
        hemiSky: '#ffffff',
        hemiGround: '#c4b5fd',
        hemiInt: 1.0,
        keyColor: '#fff9ef',
        keyInt: 1.65,
        fillColor: '#bae6fd',
        fillInt: 0.65,
        rimColor: '#38bdf8',
        rimInt: 1.0
      };
    }
    if (theme === 'downtown') {
      return {
        sky: '#9ad0f5',
        fogDensity: 0.008,
        hemiSky: '#e8f7ff',
        hemiGround: '#9aa5b8',
        hemiInt: 1.05,
        keyColor: '#fffbe6',
        keyInt: 1.9,
        fillColor: '#bfdbfe',
        fillInt: 0.6,
        rimColor: '#fef08a',
        rimInt: 0.75
      };
    }
    if (theme === 'park') {
      return {
        sky: '#8ed6ff',
        fogDensity: 0.007,
        hemiSky: '#f0faff',
        hemiGround: '#7ac774',
        hemiInt: 1.1,
        keyColor: '#fff9db',
        keyInt: 1.9,
        fillColor: '#b3e5fc',
        fillInt: 0.6,
        rimColor: '#ffe066',
        rimInt: 0.75
      };
    }
    return {
      sky: '#9cc8e6',
      fogDensity: 0.008,
      hemiSky: '#e8f7ff',
      hemiGround: '#98c379',
      hemiInt: 1.05,
      keyColor: '#fff9e6',
      keyInt: 1.85,
      fillColor: '#b3e5fc',
      fillInt: 0.55,
      rimColor: '#fff3bf',
      rimInt: 0.7
    };
  }

  _setupLights(lightsCfg, defaults) {
    const hemi = new THREE.HemisphereLight(defaults.hemiSky, defaults.hemiGround, defaults.hemiInt);
    this.lightsGroup.add(hemi);

    const keyLight = new THREE.DirectionalLight(
      lightsCfg.keyColor || defaults.keyColor,
      lightsCfg.keyIntensity ?? defaults.keyInt
    );
    keyLight.position.set(7.0, 12.0, 8.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 40;
    const d = 14;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 2;
    this.lightsGroup.add(keyLight);

    const fillLight = new THREE.DirectionalLight(
      lightsCfg.fillColor || defaults.fillColor,
      lightsCfg.fillIntensity ?? defaults.fillInt
    );
    fillLight.position.set(-7.0, 6.0, 5.0);
    this.lightsGroup.add(fillLight);

    const rimLight = new THREE.DirectionalLight(
      lightsCfg.rimColor || defaults.rimColor,
      lightsCfg.rimIntensity ?? defaults.rimInt
    );
    rimLight.position.set(-2.0, 7.0, -9.0);
    this.lightsGroup.add(rimLight);
  }

  _createSidewalkTexture(baseHex = '#dfd0b4', groutHex = '#7c6d56', repeatX = 9, repeatY = 4) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = groutHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 506);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    return tex;
  }

  _createSignTexture(text, bgHex = '#2c3e75', textHex = '#ffffff') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#16141a';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = textHex;
    ctx.font = 'bold 60px Inter, Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // =========================================================================
  // SCENARIO 1 & 5: CARTOON STREET (DAY & NIGHT) + CARS + PEDESTRIANS
  // =========================================================================
  async _buildCartoonStreet(env, assets, isNight) {
    // Foreground sidewalk (characters stand at z = 0..2)
    const floorMap = this._createSidewalkTexture(
      env.floorColor || (isNight ? '#6a687c' : '#dfd0b4'),
      isNight ? '#3d3948' : '#7b6c58'
    );
    const sidewalk = this._createOutlinedMesh(new THREE.BoxGeometry(36, 0.3, 6.5), '#ffffff', {
      outline: 'edges',
      map: floorMap
    });
    sidewalk.position.set(0, -0.15, 1.0);
    this.floorMesh = sidewalk;
    this.midgroundLayer.add(sidewalk);

    // Asphalt road RIGHT behind sidewalk (z = -2.3 to -6.5) so cars are clearly visible!
    const road = this._createOutlinedMesh(new THREE.BoxGeometry(44, 0.14, 4.4), isNight ? '#282d3c' : '#4a5060');
    road.position.set(0, -0.22, -4.4);
    this.backgroundLayer.add(road);

    for (let x = -14; x <= 14; x += 3.0) {
      const stripe = this._createOutlinedMesh(new THREE.BoxGeometry(1.5, 0.02, 0.18), '#ffd43b', { outline: 'none' });
      stripe.position.set(x, -0.14, -4.4);
      this.backgroundLayer.add(stripe);
    }

    // Opposite sidewalk behind road
    const farWalk = this._createOutlinedMesh(new THREE.BoxGeometry(40, 0.25, 4.5), isNight ? '#5c5a6e' : '#d5c6ab');
    farWalk.position.set(0, -0.15, -8.4);
    this.backgroundLayer.add(farWalk);

    // Buildings across the street
    const buildings = [
      { x: -5.6, z: -9.8, w: 4.2, h: 6.4, d: 3.4, color: '#e09168', roof: '#8f4754', awning: ['#d64550', '#f6f1e3'], sign: null },
      { x: 0.8, z: -9.8, w: 5.4, h: 5.8, d: 3.6, color: '#e6a953', roof: '#8f4754', awning: ['#2b9e8f', '#f6f1e3'], sign: 'PADARIA' },
      { x: -2.0, z: -13.6, w: 5.2, h: 10.6, d: 3.8, color: '#a9a9cf', roof: '#7c7ca6', awning: null, sign: null },
      { x: 3.8, z: -13.4, w: 4.8, h: 8.8, d: 3.6, color: '#88b3a8', roof: '#5e877d', awning: null, sign: null },
      { x: 6.4, z: -9.8, w: 4.2, h: 6.2, d: 3.4, color: '#d89a84', roof: '#8c4c46', awning: ['#457b9d', '#f6f1e3'], sign: null }
    ];
    for (const b of buildings) {
      this.backgroundLayer.add(this._createCartoonBuilding(b, isNight));
    }

    this.backgroundLayer.add(this._createCartoonTree(-3.4, 0, -1.6, 0.95, isNight, true));
    this.backgroundLayer.add(this._createStreetLamp(3.1, 0, -1.7, isNight));

    if (isNight) {
      this._buildMoonAndStars();
    } else {
      this._spawnClouds();
    }

    // Passing 3D toon cars + walking 2D pedestrians!
    this._spawnAmbientTraffic([-3.6, -5.2], isNight);
    this._spawnAmbientPedestrians([-1.3, -7.2], isNight ? 3 : 5);
  }

  // =========================================================================
  // SCENARIO 2: LUSH CARTOON PARK (TREES, POND, FOUNTAIN, PATH, PEDESTRIANS)
  // =========================================================================
  async _buildParkScene(env, assets) {
    // Vibrant green grass lawn
    const grass = this._createOutlinedMesh(new THREE.BoxGeometry(44, 0.3, 30), '#69db7c', { outline: 'none' });
    grass.position.set(0, -0.18, -4.0);
    this.backgroundLayer.add(grass);

    // Beige stone park pathway where characters stand
    const pathMap = this._createSidewalkTexture('#e8dcc4', '#9c8c72', 8, 2);
    const path = this._createOutlinedMesh(new THREE.BoxGeometry(36, 0.12, 4.2), '#ffffff', {
      outline: 'edges',
      map: pathMap
    });
    path.position.set(0, -0.05, 1.0);
    this.floorMesh = path;
    this.midgroundLayer.add(path);

    // Secondary park path in background for strolling pedestrians
    const backPath = this._createOutlinedMesh(new THREE.BoxGeometry(36, 0.1, 2.4), '#e8dcc4');
    backPath.position.set(0, -0.05, -2.6);
    this.backgroundLayer.add(backPath);

    // Sparkling cartoon blue pond + stone rim + fountain
    const pondRim = this._createOutlinedMesh(new THREE.CylinderGeometry(2.8, 3.0, 0.22, 20), '#cbd5e1', {
      outline: 'hull',
      hullScale: 1.04
    });
    pondRim.position.set(0.2, 0.08, -6.4);
    this.backgroundLayer.add(pondRim);

    const water = this._createOutlinedMesh(new THREE.CylinderGeometry(2.55, 2.55, 0.24, 20), '#38bdf8', {
      outline: 'none'
    });
    water.position.set(0.2, 0.1, -6.4);
    this.backgroundLayer.add(water);

    const fountainBase = this._createOutlinedMesh(new THREE.CylinderGeometry(0.45, 0.65, 1.1, 12), '#e2e8f0', {
      outline: 'hull',
      hullScale: 1.07
    });
    fountainBase.position.set(0.2, 0.65, -6.4);
    this.backgroundLayer.add(fountainBase);

    const fountainJet = this._createOutlinedMesh(new THREE.IcosahedronGeometry(0.42, 2), '#bae6fd', {
      outline: 'hull',
      hullScale: 1.08
    });
    fountainJet.position.set(0.2, 1.45, -6.4);
    this.backgroundLayer.add(fountainJet);
    this.animatedProps.push({ kind: 'fountain', mesh: fountainJet, baseY: 1.45 });

    // Lush park trees & colorful bushes
    this.backgroundLayer.add(this._createCartoonTree(-3.2, 0, -4.5, 1.15, false, false));
    this.backgroundLayer.add(this._createCartoonTree(3.5, 0, -4.2, 1.05, false, false));
    this.backgroundLayer.add(this._createCartoonTree(-6.2, 0, -8.5, 1.35, false, false));
    this.backgroundLayer.add(this._createCartoonTree(5.8, 0, -8.8, 1.25, false, false));

    // Distant pastel city skyline behind the park
    const skyline = [
      { x: -6.5, z: -15.0, w: 4.5, h: 9.0, d: 3.5, color: '#a5b4fc', roof: '#818cf8' },
      { x: 0.0, z: -16.0, w: 5.0, h: 11.0, d: 3.5, color: '#93c5fd', roof: '#60a5fa' },
      { x: 6.2, z: -15.0, w: 4.6, h: 8.5, d: 3.5, color: '#c4b5fd', roof: '#a78bfa' }
    ];
    for (const s of skyline) {
      this.backgroundLayer.add(this._createCartoonBuilding({ ...s, awning: null, sign: null }, false));
    }

    this._spawnClouds();
    this._spawnAmbientPedestrians([-2.5, -3.1], 5);
  }

  // =========================================================================
  // SCENARIO 3: DOWNTOWN FINANCIAL DISTRICT (SKYSCRAPERS + TRAFFIC + CROWD)
  // =========================================================================
  async _buildDowntownScene(env, assets) {
    const floorMap = this._createSidewalkTexture('#d6dce5', '#7b8794', 10, 3);
    const sidewalk = this._createOutlinedMesh(new THREE.BoxGeometry(36, 0.3, 6.2), '#ffffff', {
      outline: 'edges',
      map: floorMap
    });
    sidewalk.position.set(0, -0.15, 1.1);
    this.floorMesh = sidewalk;
    this.midgroundLayer.add(sidewalk);

    // Wide two-lane avenue right behind characters
    const avenue = this._createOutlinedMesh(new THREE.BoxGeometry(48, 0.14, 5.4), '#3b4252');
    avenue.position.set(0, -0.22, -4.6);
    this.backgroundLayer.add(avenue);

    // White crosswalk stripes
    for (let z = -6.6; z <= -2.6; z += 0.75) {
      const cw = this._createOutlinedMesh(new THREE.BoxGeometry(1.6, 0.02, 0.35), '#f8fafc', { outline: 'none' });
      cw.position.set(0, -0.14, z);
      this.backgroundLayer.add(cw);
    }

    // Tall stylized glass skyscrapers + stock market sign!
    const towers = [
      { x: -6.2, z: -10.8, w: 4.4, h: 14.0, d: 3.8, color: '#60a5fa', roof: '#1d4ed8', sign: null },
      { x: -0.8, z: -11.2, w: 5.2, h: 16.5, d: 4.0, color: '#38bdf8', roof: '#0369a1', sign: 'BOLSA +999%' },
      { x: 4.8, z: -10.6, w: 4.6, h: 13.5, d: 3.8, color: '#818cf8', roof: '#4338ca', sign: null },
      { x: -3.4, z: -15.5, w: 5.0, h: 19.0, d: 4.0, color: '#94a3b8', roof: '#475569', sign: null },
      { x: 2.8, z: -15.2, w: 5.0, h: 18.0, d: 4.0, color: '#2dd4bf', roof: '#0f766e', sign: null }
    ];
    for (const tw of towers) {
      this.backgroundLayer.add(this._createCartoonBuilding({ ...tw, awning: null }, false));
    }

    this._spawnClouds();
    this._spawnAmbientTraffic([-3.4, -5.6], false, 6);
    this._spawnAmbientPedestrians([-1.3, -8.0], 6);
  }

  // =========================================================================
  // SCENARIO 4: COZY CARTOON BEDROOM / SECRET LAB (INTERIOR!)
  // =========================================================================
  async _buildBedroomLabScene(env, assets) {
    // Warm wooden floor
    const floorMap = this._createSidewalkTexture('#d9a97c', '#9c6b43', 8, 6);
    const floor = this._createOutlinedMesh(new THREE.BoxGeometry(16, 0.2, 12), '#ffffff', {
      outline: 'edges',
      map: floorMap
    });
    floor.position.set(0, -0.1, 0);
    this.floorMesh = floor;
    this.midgroundLayer.add(floor);

    // Colorful round rug
    const rug = this._createOutlinedMesh(new THREE.CylinderGeometry(2.3, 2.3, 0.04, 24), '#3b82f6', {
      outline: 'hull',
      hullScale: 1.03
    });
    rug.position.set(0, 0.01, 0.9);
    this.midgroundLayer.add(rug);

    // Back & Side Walls
    const backWall = this._createOutlinedMesh(new THREE.BoxGeometry(14, 9, 0.4), '#dbeafe');
    backWall.position.set(0, 4.4, -3.2);
    this.backgroundLayer.add(backWall);

    const leftWall = this._createOutlinedMesh(new THREE.BoxGeometry(0.4, 9, 12), '#bfdbfe');
    leftWall.position.set(-4.6, 4.4, 1.5);
    this.backgroundLayer.add(leftWall);

    const rightWall = this._createOutlinedMesh(new THREE.BoxGeometry(0.4, 9, 12), '#bfdbfe');
    rightWall.position.set(4.6, 4.4, 1.5);
    this.backgroundLayer.add(rightWall);

    // Baseboard trim
    const trim = this._createOutlinedMesh(new THREE.BoxGeometry(13.8, 0.3, 0.15), '#f8fafc');
    trim.position.set(0, 0.15, -2.95);
    this.backgroundLayer.add(trim);

    // Window showing sky + clouds outside
    const winFrame = this._createOutlinedMesh(new THREE.BoxGeometry(2.6, 2.2, 0.18), '#ffffff');
    winFrame.position.set(-1.6, 3.3, -2.95);
    this.backgroundLayer.add(winFrame);

    const winGlass = this._createOutlinedMesh(new THREE.BoxGeometry(2.2, 1.8, 0.22), '#7dd3fc', { outline: 'none' });
    winGlass.position.set(-1.6, 3.3, -2.92);
    this.backgroundLayer.add(winGlass);

    // Science Poster ("E = mc²") on wall
    const posterTex = this._createSignTexture('E = mc²', '#1e293b', '#38bdf8');
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 1.15),
      new THREE.MeshBasicMaterial({ map: posterTex })
    );
    poster.position.set(1.5, 3.4, -2.96);
    this.backgroundLayer.add(poster);

    // Bookshelf with colorful books on right
    const shelf = this._createOutlinedMesh(new THREE.BoxGeometry(1.5, 2.4, 0.55), '#b45309');
    shelf.position.set(2.8, 1.2, -2.5);
    this.backgroundLayer.add(shelf);
    const bookColors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];
    for (let i = 0; i < 5; i++) {
      const book = this._createOutlinedMesh(new THREE.BoxGeometry(0.2, 0.42, 0.4), bookColors[i]);
      book.position.set(2.32 + i * 0.24, 1.9, -2.42);
      this.backgroundLayer.add(book);
    }

    // Bed corner on left
    const bed = this._createOutlinedMesh(new THREE.BoxGeometry(2.2, 0.65, 1.5), '#ef4444');
    bed.position.set(-2.9, 0.33, -2.1);
    this.backgroundLayer.add(bed);
    const pillow = this._createOutlinedMesh(new THREE.BoxGeometry(0.75, 0.25, 0.9), '#ffffff');
    pillow.position.set(-3.4, 0.78, -2.1);
    this.backgroundLayer.add(pillow);
  }

  // =========================================================================
  // AMBIENT 3D TOON CARS & 2D CARTOON PEDESTRIANS (100% DETERMINISTIC)
  // =========================================================================
  _spawnAmbientTraffic(laneZs = [-3.6, -5.2], isNight = false, count = 4) {
    const carColors = ['#ef4444', '#facc15', '#3b82f6', '#2ec4b6', '#f97316', '#f8fafc'];
    const span = 28;
    for (let i = 0; i < count; i++) {
      const laneIdx = i % laneZs.length;
      const z = laneZs[laneIdx];
      const dir = laneIdx % 2 === 0 ? 1 : -1;
      const color = carColors[i % carColors.length];
      const car = this._createCartoonCar(color, isNight);
      car.rotation.y = dir === 1 ? 0 : Math.PI;
      car.position.set(0, 0, z);
      this.backgroundLayer.add(car);

      this.trafficCars.push({
        group: car,
        baseX: -12 + i * (span / count),
        z,
        dir,
        speed: 3.4 + (i % 3) * 0.9,
        span
      });
    }
  }

  _createCartoonCar(color, isNight) {
    const group = new THREE.Group();

    // Car chassis
    const chassis = this._createOutlinedMesh(new THREE.BoxGeometry(2.2, 0.58, 1.05), color);
    chassis.position.y = 0.45;
    group.add(chassis);

    // Cabin roof
    const cabin = this._createOutlinedMesh(new THREE.BoxGeometry(1.18, 0.48, 0.94), color);
    cabin.position.set(-0.1, 0.96, 0);
    group.add(cabin);

    // Windows
    const win = this._createOutlinedMesh(new THREE.BoxGeometry(1.22, 0.32, 0.84), '#bae6fd', { outline: 'none' });
    win.position.set(-0.1, 0.96, 0);
    group.add(win);

    // 4 wheels
    const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12);
    wheelGeo.rotateX(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.65, 0.52], [0.65, 0.52], [-0.65, -0.52], [0.65, -0.52]
    ]) {
      const wheel = this._createOutlinedMesh(wheelGeo, '#212529', { outline: 'hull', hullScale: 1.1 });
      wheel.position.set(wx, 0.24, wz);
      group.add(wheel);
    }

    // Headlights (glow at night!)
    for (const lz of [-0.32, 0.32]) {
      const hl = this._createOutlinedMesh(new THREE.BoxGeometry(0.08, 0.16, 0.2), '#fef08a', {
        outline: 'none',
        emissive: isNight ? '#fde047' : null,
        emissiveIntensity: isNight ? 1.2 : 0
      });
      hl.position.set(1.11, 0.48, lz);
      group.add(hl);
    }

    return group;
  }

  _spawnAmbientPedestrians(laneZs = [-1.4, -7.0], count = 5) {
    const presets = [
      { gender: 'female', skin: '#f5cba7', hairStyle: 'long_wavy', hairColor: '#4a2c1d', outfit: 'dress', color: '#ff6b9d', accentColor: '#b5179e', accessory: 'bow', accessoryColor: '#ffd166' },
      { gender: 'male', skin: '#8d5524', hairStyle: 'curly', hairColor: '#1e1b24', outfit: 'hoodie', color: '#3a86ff', accentColor: '#2d3142', accessory: 'headphones', accessoryColor: '#ff595e' },
      { gender: 'female', skin: '#c68642', hairStyle: 'pigtails', hairColor: '#1e1b24', outfit: 'skirt_top', color: '#a78bfa', accentColor: '#2b3a67', accessory: 'headband', accessoryColor: '#ff6b9d' },
      { gender: 'male', skin: '#ffe0c4', hairStyle: 'side_part', hairColor: '#c8553d', outfit: 'jacket', color: '#43aa8b', accentColor: '#457b9d', accessory: 'glasses', accessoryColor: '#222228' },
      { gender: 'female', skin: '#e0ac69', hairStyle: 'bun', hairColor: '#311b47', outfit: 'overalls', color: '#ffd166', accentColor: '#457b9d', accessory: 'earrings', accessoryColor: '#ffd166' },
      { gender: 'male', skin: '#f1c27d', hairStyle: 'spiky', hairColor: '#4a2c1d', outfit: 'striped', color: '#f77f00', accentColor: '#2f6f76', accessory: 'beanie', accessoryColor: '#e63946' }
    ];

    const span = 22;
    for (let i = 0; i < count; i++) {
      const cfg = normalizeCharacterConfig(presets[i % presets.length], i);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 384;
      const ctx = canvas.getContext('2d');
      ctx.scale(0.5, 0.5);
      drawCartoon2DCharacter(ctx, 512, 768, cfg, { expression: 'happy', action: 'walk', poseStep: i % 2 });

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      const scale = 0.84;
      const h = 1.85 * scale;
      const w = h * (512 / 768);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
      );
      mesh.position.y = h / 2;
      mesh.castShadow = true;

      const group = new THREE.Group();
      group.add(mesh);

      const dir = i % 2 === 0 ? 1 : -1;
      const z = laneZs[i % laneZs.length] - (i % 2) * 0.25;
      group.position.set(0, 0, z);
      mesh.scale.x = dir;
      this.backgroundLayer.add(group);

      this.pedestrians.push({
        group,
        mesh,
        baseX: -9 + i * (span / count),
        z,
        dir,
        speed: 1.05 + (i % 3) * 0.32,
        span,
        phase: i * 1.1
      });
    }
  }

  _buildMoonAndStars() {
    const moon = this._createOutlinedMesh(new THREE.SphereGeometry(1.1, 16, 12), '#fef08a', {
      outline: 'hull',
      hullScale: 1.06,
      emissive: '#fde047',
      emissiveIntensity: 0.85
    });
    moon.position.set(3.2, 8.8, -16);
    moon.castShadow = false;
    this.backgroundLayer.add(moon);
  }

  _spawnClouds() {
    this.clouds = [];
    const cloudDefs = [
      { x: -5.5, y: 9.2, z: -15, s: 1.05 },
      { x: 1.2, y: 10.2, z: -17, s: 1.3 },
      { x: 6.8, y: 8.8, z: -14.5, s: 0.95 }
    ];
    for (const c of cloudDefs) {
      const cloud = this._createCartoonCloud(c.s);
      cloud.position.set(c.x, c.y, c.z);
      cloud.userData.baseX = c.x;
      cloud.userData.speed = 0.1 + c.s * 0.04;
      this.backgroundLayer.add(cloud);
      this.clouds.push(cloud);
    }
  }

  // =========================================================================
  // SHARED ARCHITECTURAL & PROP HELPERS
  // =========================================================================
  _createCartoonBuilding(b, isNight) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);

    const body = this._createOutlinedMesh(new THREE.BoxGeometry(b.w, b.h, b.d), b.color);
    body.position.y = b.h / 2;
    group.add(body);

    const roof = this._createOutlinedMesh(new THREE.BoxGeometry(b.w + 0.35, 0.42, b.d + 0.35), b.roof);
    roof.position.y = b.h + 0.21;
    group.add(roof);

    if (b.sign) {
      const signTex = this._createSignTexture(b.sign);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(b.w * 0.78, 0.88),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signMesh.position.set(0, Math.min(b.h - 1.2, 4.45), b.d / 2 + 0.08);
      group.add(signMesh);
    }

    if (b.awning) {
      const stripes = 6;
      const sw = (b.w - 0.5) / stripes;
      for (let i = 0; i < stripes; i++) {
        const seg = this._createOutlinedMesh(new THREE.BoxGeometry(sw, 0.16, 1.15), b.awning[i % 2]);
        seg.position.set(-((b.w - 0.5) / 2) + sw / 2 + i * sw, 3.6, b.d / 2 + 0.52);
        seg.rotation.x = 0.28;
        group.add(seg);
      }
      const winColor = isNight ? '#ffe066' : '#96c9dc';
      const shopWin = this._createOutlinedMesh(new THREE.BoxGeometry(b.w * 0.65, 2.0, 0.12), winColor, {
        emissive: isNight ? '#ffd43b' : null,
        emissiveIntensity: isNight ? 0.55 : 0
      });
      shopWin.position.set(0, 1.9, b.d / 2 + 0.05);
      group.add(shopWin);
    } else {
      const winColor = isNight ? '#ffe066' : '#d7e8f0';
      const rows = Math.max(2, Math.floor((b.h - 1.8) / 1.75));
      for (let r = 0; r < rows; r++) {
        for (const wx of [-b.w * 0.26, b.w * 0.26]) {
          const win = this._createOutlinedMesh(new THREE.BoxGeometry(0.95, 1.05, 0.1), winColor, {
            emissive: isNight ? '#ffd43b' : null,
            emissiveIntensity: isNight ? 0.6 : 0
          });
          win.position.set(wx, 1.6 + r * 1.75, b.d / 2 + 0.05);
          group.add(win);
        }
      }
    }

    return group;
  }

  _createCartoonTree(x, y, z, scale = 1.0, isNight = false, withTreePit = false) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(scale);

    if (withTreePit) {
      const pit = this._createOutlinedMesh(new THREE.CylinderGeometry(1.1, 1.15, 0.1, 20), '#b89c7d', {
        outline: 'hull',
        hullScale: 1.04
      });
      pit.position.y = 0.05;
      group.add(pit);
    }

    const trunk = this._createOutlinedMesh(new THREE.CylinderGeometry(0.24, 0.38, 2.1, 10), '#8b5a2b', {
      outline: 'hull',
      hullScale: 1.08
    });
    trunk.position.y = 1.05;
    group.add(trunk);

    const leafMain = isNight ? '#2b7a4b' : '#58b368';
    const leafLight = isNight ? '#37965d' : '#7ac774';
    for (const pf of [
      { pos: [0, 2.65, 0], r: 1.08, col: leafMain },
      { pos: [-0.7, 2.35, 0.22], r: 0.74, col: leafLight },
      { pos: [0.72, 2.4, 0.15], r: 0.76, col: leafLight },
      { pos: [0.06, 3.3, -0.08], r: 0.7, col: leafLight }
    ]) {
      const sphere = this._createOutlinedMesh(new THREE.IcosahedronGeometry(pf.r, 2), pf.col, {
        outline: 'hull',
        hullScale: 1.07
      });
      sphere.position.set(...pf.pos);
      group.add(sphere);
    }
    return group;
  }

  _createStreetLamp(x, y, z, isNight) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const pole = this._createOutlinedMesh(new THREE.CylinderGeometry(0.07, 0.11, 3.8, 8), '#343a40', {
      outline: 'hull',
      hullScale: 1.15
    });
    pole.position.y = 1.9;
    group.add(pole);

    const bulb = this._createOutlinedMesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      isNight ? '#fff3bf' : '#f8f9fa',
      {
        outline: 'hull',
        hullScale: 1.12,
        emissive: isNight ? '#ffd43b' : null,
        emissiveIntensity: isNight ? 1.0 : 0
      }
    );
    bulb.position.y = 3.9;
    group.add(bulb);
    return group;
  }

  _createCartoonBench(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const seat = this._createOutlinedMesh(new THREE.BoxGeometry(1.9, 0.12, 0.55), '#c97a40');
    seat.position.y = 0.52;
    group.add(seat);
    const back = this._createOutlinedMesh(new THREE.BoxGeometry(1.9, 0.42, 0.1), '#c97a40');
    back.position.set(0, 0.85, -0.24);
    group.add(back);
    for (const lx of [-0.75, 0.75]) {
      const leg = this._createOutlinedMesh(new THREE.BoxGeometry(0.12, 0.52, 0.48), '#343a40');
      leg.position.set(lx, 0.26, 0);
      group.add(leg);
    }
    return group;
  }

  _createCartoonCloud(scale = 1.0) {
    const group = new THREE.Group();
    group.scale.setScalar(scale);
    for (const pt of [
      { pos: [0, 0, 0], r: 0.85 },
      { pos: [-0.75, -0.1, 0], r: 0.62 },
      { pos: [0.78, -0.08, 0], r: 0.66 }
    ]) {
      const mesh = this._createOutlinedMesh(new THREE.IcosahedronGeometry(pt.r, 2), '#ffffff', {
        outline: 'hull',
        hullScale: 1.06
      });
      mesh.castShadow = false;
      mesh.position.set(...pt.pos);
      group.add(mesh);
    }
    return group;
  }

  async _buildUndergroundScene() {
    // Subterranean dirt/coffin/cave chamber
    const floor = this._createOutlinedMesh(new THREE.BoxGeometry(16, 0.5, 16), '#3b2517');
    floor.position.set(0, -0.25, 0);
    this.backgroundLayer.add(floor);

    // Back dirt/wood wall & side walls
    const backWall = this._createOutlinedMesh(new THREE.BoxGeometry(14, 9, 0.8), '#4a2e1d');
    backWall.position.set(0, 4.2, -3.2);
    this.backgroundLayer.add(backWall);

    // Wooden coffin / bunker beams
    for (const bx of [-2.4, 0, 2.4]) {
      const beam = this._createOutlinedMesh(new THREE.BoxGeometry(0.45, 8.5, 0.45), '#6b4226');
      beam.position.set(bx, 4.1, -2.75);
      this.backgroundLayer.add(beam);
    }
    const topBeam = this._createOutlinedMesh(new THREE.BoxGeometry(14, 0.6, 4.5), '#5c371f');
    topBeam.position.set(0, 6.2, -1.2);
    this.backgroundLayer.add(topBeam);

    // Dirt rocks / soil mounds around floor
    for (const [rx, rz, s] of [[-2.3, -1.6, 0.7], [2.2, -1.8, 0.85], [-1.7, -2.2, 0.55], [1.4, -2.1, 0.6]]) {
      const rock = this._createOutlinedMesh(new THREE.DodecahedronGeometry(s, 0), '#574132', { outline: 'hull' });
      rock.position.set(rx, s * 0.45, rz);
      this.midgroundLayer.add(rock);
    }
  }

  async _buildElevatorScene() {
    // Metallic elevator cabin with closed doors & red emergency light
    const floor = this._createOutlinedMesh(new THREE.BoxGeometry(10, 0.4, 10), '#334155');
    floor.position.set(0, -0.2, 0);
    this.backgroundLayer.add(floor);

    const backWall = this._createOutlinedMesh(new THREE.BoxGeometry(8.5, 8.5, 0.5), '#64748b');
    backWall.position.set(0, 4.1, -3.0);
    this.backgroundLayer.add(backWall);

    // Elevator double doors
    const leftDoor = this._createOutlinedMesh(new THREE.BoxGeometry(2.1, 5.2, 0.25), '#94a3b8');
    leftDoor.position.set(-1.08, 2.6, -2.65);
    const rightDoor = this._createOutlinedMesh(new THREE.BoxGeometry(2.1, 5.2, 0.25), '#94a3b8');
    rightDoor.position.set(1.08, 2.6, -2.65);
    this.backgroundLayer.add(leftDoor, rightDoor);

    // Side metallic walls
    for (const sx of [-3.6, 3.6]) {
      const side = this._createOutlinedMesh(new THREE.BoxGeometry(0.4, 8.5, 8), '#475569');
      side.position.set(sx, 4.1, 0.5);
      this.backgroundLayer.add(side);
    }

    // Emergency red light bar above doors
    const emLight = this._createOutlinedMesh(
      new THREE.BoxGeometry(1.8, 0.35, 0.3),
      '#ef4444',
      { emissive: '#ef4444', emissiveIntensity: 1.5 }
    );
    emLight.position.set(0, 5.55, -2.6);
    this.backgroundLayer.add(emLight);

    // Button panel on right wall
    const panel = this._createOutlinedMesh(new THREE.BoxGeometry(0.65, 1.5, 0.15), '#1e293b');
    panel.position.set(2.55, 2.5, -2.68);
    this.backgroundLayer.add(panel);
  }

  async _buildOceanScene() {
    // Deep blue stylized ocean with layered waves
    const sea = this._createOutlinedMesh(new THREE.BoxGeometry(50, 0.6, 50), '#0284c7');
    sea.position.set(0, -0.3, 0);
    this.backgroundLayer.add(sea);

    for (let i = 0; i < 6; i++) {
      const wave = this._createOutlinedMesh(new THREE.BoxGeometry(26, 0.55, 1.2), i % 2 === 0 ? '#0369a1' : '#0ea5e9');
      wave.position.set(0, 0.12 + (i % 2) * 0.15, -2.5 - i * 2.4);
      this.backgroundLayer.add(wave);
    }
    const raft = this._createOutlinedMesh(new THREE.BoxGeometry(3.4, 0.28, 2.2), '#b45309');
    raft.position.set(0, 0.08, 0.2);
    this.midgroundLayer.add(raft);
  }

  async _buildForestScene() {
    // Dense stylized cartoon forest
    const ground = this._createOutlinedMesh(new THREE.BoxGeometry(40, 0.5, 40), '#2d5a27');
    ground.position.set(0, -0.25, 0);
    this.backgroundLayer.add(ground);

    const treeSpots = [
      [-3.2, -2.6, 1.2], [-1.6, -3.8, 1.45], [0.2, -4.4, 1.6],
      [2.0, -3.5, 1.35], [3.5, -2.4, 1.25], [-4.5, -4.8, 1.7], [4.2, -4.6, 1.6]
    ];
    for (const [tx, tz, sc] of treeSpots) {
      const trunk = this._createOutlinedMesh(new THREE.CylinderGeometry(0.24 * sc, 0.34 * sc, 2.2 * sc, 8), '#5c3a21');
      trunk.position.set(tx, 1.1 * sc, tz);
      const crown1 = this._createOutlinedMesh(new THREE.ConeGeometry(1.15 * sc, 2.4 * sc, 8), '#15803d');
      crown1.position.set(tx, 2.7 * sc, tz);
      const crown2 = this._createOutlinedMesh(new THREE.ConeGeometry(0.85 * sc, 1.9 * sc, 8), '#16a34a');
      crown2.position.set(tx, 3.8 * sc, tz);
      this.backgroundLayer.add(trunk, crown1, crown2);
    }
  }

  async _buildOfficeScene() {
    // Corporate boardroom / skyscraper office
    const floor = this._createOutlinedMesh(new THREE.BoxGeometry(18, 0.4, 16), '#d6c7b2');
    floor.position.set(0, -0.2, 0);
    this.backgroundLayer.add(floor);

    const backWall = this._createOutlinedMesh(new THREE.BoxGeometry(16, 9, 0.5), '#f1f5f9');
    backWall.position.set(0, 4.3, -3.5);
    this.backgroundLayer.add(backWall);

    // Skyscraper panoramic window
    const winFrame = this._createOutlinedMesh(new THREE.BoxGeometry(5.2, 3.4, 0.2), '#334155');
    winFrame.position.set(0, 4.0, -3.2);
    const winGlass = this._createOutlinedMesh(new THREE.BoxGeometry(4.7, 2.9, 0.24), '#7dd3fc');
    winGlass.position.set(0, 4.0, -3.15);
    this.backgroundLayer.add(winFrame, winGlass);

    // Executive desk
    const desk = this._createOutlinedMesh(new THREE.BoxGeometry(3.8, 1.0, 1.2), '#475569');
    desk.position.set(0, 0.5, -1.6);
    this.midgroundLayer.add(desk);
  }

  async _buildHospitalScene() {
    // Clean clinical hospital / medical lab room
    const floor = this._createOutlinedMesh(new THREE.BoxGeometry(18, 0.4, 16), '#e2e8f0');
    floor.position.set(0, -0.2, 0);
    this.backgroundLayer.add(floor);

    const backWall = this._createOutlinedMesh(new THREE.BoxGeometry(16, 9, 0.5), '#f8fafc');
    backWall.position.set(0, 4.3, -3.5);
    this.backgroundLayer.add(backWall);

    // Medical cyan wall stripe
    const stripe = this._createOutlinedMesh(new THREE.BoxGeometry(16, 0.5, 0.55), '#0ea5e9');
    stripe.position.set(0, 2.2, -3.48);
    this.backgroundLayer.add(stripe);

    // Glowing ECG monitor screen on wall
    const monitor = this._createOutlinedMesh(new THREE.BoxGeometry(2.2, 1.4, 0.2), '#0f172a');
    monitor.position.set(-1.6, 3.9, -3.15);
    const screen = this._createOutlinedMesh(
      new THREE.BoxGeometry(1.9, 1.1, 0.24),
      '#22c55e',
      { emissive: '#22c55e', emissiveIntensity: 0.7 }
    );
    screen.position.set(-1.6, 3.9, -3.1);
    this.backgroundLayer.add(monitor, screen);
  }

  _getRichTexture(name) {
    const key = String(name || '').toLowerCase();
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');

    if (key === 'wood_fence' || key === 'dark_wood') {
      const base = key === 'dark_wood' ? '#5c3a21' : '#8c552b';
      const grain = key === 'dark_wood' ? '#3d2412' : '#6e3f1d';
      g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 64) {
        g.fillStyle = x % 128 === 0 ? base : '#7d4a24';
        g.fillRect(x, 0, 62, 256);
        g.fillStyle = '#2b1608';
        g.fillRect(x + 62, 0, 2, 256);
        g.strokeStyle = grain; g.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          g.beginPath(); g.moveTo(x + 8 + i * 9, 0); g.bezierCurveTo(x + 12 + i * 9, 85, x + 4 + i * 9, 170, x + 8 + i * 9, 256); g.stroke();
        }
      }
    } else if (key === 'red_brick') {
      g.fillStyle = '#e5ddd5'; g.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 8; row++) {
        const off = (row % 2) * 32;
        for (let col = -1; col < 5; col++) {
          g.fillStyle = (row + col) % 3 === 0 ? '#b84a32' : '#c8553d';
          g.fillRect(col * 64 + off + 3, row * 32 + 3, 58, 26);
        }
      }
    } else if (key === 'stone_wall') {
      g.fillStyle = '#64748b'; g.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 6; r++) {
        for (let col = 0; col < 4; col++) {
          g.fillStyle = (r + col) % 2 === 0 ? '#94a3b8' : '#7c8b9e';
          g.beginPath(); g.roundRect(col * 64 + (r % 2) * 20 - 10, r * 43 + 3, 58, 37, 10); g.fill();
        }
      }
    } else if (key === 'grass_lush' || key === 'leaves') {
      g.fillStyle = key === 'leaves' ? '#2f6e27' : '#4fa832'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 180; i++) {
        g.fillStyle = i % 2 === 0 ? '#65c443' : '#2d7a22';
        g.beginPath(); g.ellipse((i * 53) % 256, (i * 97) % 256, 5, 16, (i % 5) * 0.2, 0, Math.PI * 2); g.fill();
      }
    } else if (key === 'marble') {
      g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(203,180,120,0.45)'; g.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        g.beginPath(); g.moveTo(0, i * 36); g.bezierCurveTo(90, i * 36 + 25, 160, i * 36 - 25, 256, i * 36 + 10); g.stroke();
      }
    } else if (key === 'gold_metal') {
      const grad = g.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, '#fef08a'); grad.addColorStop(0.5, '#eab308'); grad.addColorStop(1, '#a16207');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    } else if (key === 'tile_blue') {
      g.fillStyle = '#e0f2fe'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) {
        g.fillStyle = ((x + y) / 32) % 2 === 0 ? '#38bdf8' : '#0ea5e9';
        g.fillRect(x + 2, y + 2, 28, 28);
      }
    } else if (key === 'sand') {
      g.fillStyle = '#f3d9a4'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 220; i++) {
        g.fillStyle = i % 2 === 0 ? '#e3c07d' : '#fff0c9';
        g.fillRect((i * 71) % 256, (i * 113) % 256, 4, 4);
      }
    } else if (key === 'fabric') {
      g.fillStyle = '#e2e8f0'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(100,116,139,0.22)'; g.lineWidth = 2;
      for (let i = 0; i < 256; i += 8) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
      }
    } else if (key === 'concrete_wall') {
      g.fillStyle = '#cbd5e1'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 240; i++) {
        g.fillStyle = i % 2 === 0 ? 'rgba(71,85,105,0.18)' : 'rgba(255,255,255,0.2)';
        g.fillRect((i * 61) % 256, (i * 89) % 256, 5, 5);
      }
    } else {
      return null;
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _addCozyForeground(theme) {
    // Soft lush grass tufts & botanical corner leaves in foreground for true 2.5D depth!
    const grassColors = ['#4fa832', '#65c443', '#3b8c26'];
    for (let i = 0; i < 14; i++) {
      const gx = -2.2 + i * 0.34;
      const h = 0.24 + (i % 3) * 0.1;
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, h, 5),
        this._makeToonMat(grassColors[i % grassColors.length])
      );
      blade.position.set(gx, h * 0.42, 2.35 + (i % 2) * 0.25);
      blade.rotation.z = Math.sin(i * 1.4) * 0.18;
      this.foregroundLayer.add(blade);
      this.animatedProps.push({ kind: 'sway', mesh: blade, baseRotZ: blade.rotation.z, seed: i * 0.7 });
    }
    if (theme === 'park' || theme === 'forest') {
      const leafMat = this._makeToonMat('#52b736');
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 6), leafMat);
        leaf.position.set(side * 2.05, 0.75, 2.55);
        leaf.rotation.z = side * 0.45;
        this.foregroundLayer.add(leaf);
        this.animatedProps.push({ kind: 'sway', mesh: leaf, baseRotZ: leaf.rotation.z, seed: side * 2.1 });
      }
    }
  }

  _makeSignTexture(text, bgColor = '#1e293b', textColor = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);
    ctx.fillStyle = textColor;
    ctx.font = 'bold 54px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text).toUpperCase().slice(0, 18), canvas.width / 2, canvas.height / 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  async _buildCustomScene(cs, overlayOnly = false) {
    if (!overlayOnly) {
      // Floor
      const floorColor = cs.floorColor || '#475569';
      const floor = this._createOutlinedMesh(new THREE.BoxGeometry(36, 0.5, 36), floorColor);
      floor.position.set(0, -0.25, 0);
      this.backgroundLayer.add(floor);

      // Optional back wall (for indoor / underground / bunker / cabin scenes)
      if (cs.hasBackWall) {
        const wallColor = cs.wallColor || '#334155';
        const backWall = this._createOutlinedMesh(new THREE.BoxGeometry(20, 11, 0.6), wallColor);
        backWall.position.set(0, 5.2, -5.2);
        this.backgroundLayer.add(backWall);
      }
    }

    // Procedural cartoon 2.5D objects constructed directly by the AI Director Agent
    const objs = (cs.objects || []).slice(0, 18);
    for (const item of objs) {
      const shape = String(item.shape || 'box').toLowerCase();
      const size = Array.isArray(item.size) && item.size.length === 3 ? item.size : [1.2, 1.2, 1.2];
      const w = Math.max(0.15, Math.min(14, Number(size[0]) || 1));
      const h = Math.max(0.15, Math.min(12, Number(size[1]) || 1));
      const d = Math.max(0.15, Math.min(8, Number(size[2]) || 1));

      let geom;
      if (shape === 'cylinder') {
        geom = new THREE.CylinderGeometry(w * 0.5, w * 0.5, h, 14);
      } else if (shape === 'sphere') {
        geom = new THREE.SphereGeometry(w * 0.5, 16, 12);
      } else if (shape === 'cone') {
        geom = new THREE.ConeGeometry(w * 0.5, h, 10);
      } else {
        geom = new THREE.BoxGeometry(w, h, d);
      }

      const color = item.color || '#64748b';
      const emissive = item.emissive || null;
      const richTex = item.texture ? this._getRichTexture(item.texture) : null;
      const map = item.label ? this._makeSignTexture(item.label, color, '#ffffff') : richTex;
      const mesh = this._createOutlinedMesh(geom, map ? '#ffffff' : color, {
        outline: shape === 'sphere' ? 'hull' : 'edges',
        map,
        emissive,
        emissiveIntensity: emissive ? 0.85 : 0
      });

      const pos = Array.isArray(item.pos) && item.pos.length === 3 ? item.pos : [0, h * 0.5, -2.5];
      const px = Math.max(-9, Math.min(9, Number(pos[0]) || 0));
      const py = Math.max(0, Math.min(9, Number(pos[1]) || 0));
      // Keep custom background props behind characters (z <= -1.1) so they never block cast
      const pz = Math.max(-7.5, Math.min(-1.1, Number(pos[2]) || -2.6));
      mesh.position.set(px, py, pz);

      if (Array.isArray(item.rot) && item.rot.length === 3) {
        mesh.rotation.set(Number(item.rot[0]) || 0, Number(item.rot[1]) || 0, Number(item.rot[2]) || 0);
      }
      this.backgroundLayer.add(mesh);
    }
  }

  _makeProceduralTex(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    if (kind === 'dirt') {
      ctx.fillStyle = '#7c4a2d';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 240; i++) {
        const x = (i * 73) % 256;
        const y = (i * 137) % 256;
        const r = 3 + (i % 7);
        ctx.fillStyle = i % 3 === 0 ? '#5a3118' : i % 3 === 1 ? '#945d3b' : '#4a2612';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'concrete') {
      ctx.fillStyle = '#a6adb4';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(70,76,82,0.22)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4, 4);
      }
      // Subtle rebar dots along edge
      ctx.fillStyle = '#6b2c1a';
      for (let x = 20; x < 256; x += 36) {
        ctx.beginPath();
        ctx.arc(x, 22, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'pool_tile') {
      ctx.fillStyle = '#1b85c4';
      ctx.fillRect(0, 0, 256, 256);
      const step = 32;
      for (let y = 0; y < 256; y += step) {
        for (let x = 0; x < 256; x += step) {
          ctx.fillStyle = ((x + y) / step) % 2 === 0 ? '#2494d4' : '#1676b2';
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        }
      }
      ctx.strokeStyle = 'rgba(224,242,254,0.65)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 256; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i, 256);
        ctx.moveTo(0, i); ctx.lineTo(256, i);
        ctx.stroke();
      }
    } else if (kind === 'rebar_grid') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 10;
      for (let i = 16; i < 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i, 256);
        ctx.moveTo(0, i); ctx.lineTo(256, i);
        ctx.stroke();
      }
    } else if (kind === 'water_clean' || kind === 'water_dirty') {
      ctx.fillStyle = kind === 'water_clean' ? '#38bdf8' : '#4d7c22';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = kind === 'water_clean' ? 'rgba(255,255,255,0.45)' : 'rgba(132,204,22,0.35)';
      ctx.lineWidth = 4;
      for (let y = 16; y < 256; y += 32) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin(x * 0.08 + y) * 6;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _makeLowPolyMat(matName) {
    const key = String(matName || '#94a3b8').toLowerCase();
    if (key === 'dirt') {
      const tex = this._makeProceduralTex('dirt');
      tex.repeat.set(2, 2);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, flatShading: true });
    }
    if (key === 'concrete') {
      const tex = this._makeProceduralTex('concrete');
      tex.repeat.set(2, 2);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, flatShading: true });
    }
    if (key === 'pool_tile') {
      const tex = this._makeProceduralTex('pool_tile');
      tex.repeat.set(3, 2);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, flatShading: false });
    }
    if (key === 'rebar_grid') {
      const tex = this._makeProceduralTex('rebar_grid');
      tex.repeat.set(3, 2);
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, flatShading: true });
    }
    if (key === 'waterproof_black') {
      return new THREE.MeshStandardMaterial({ color: '#14171a', roughness: 0.9, flatShading: true });
    }
    if (key === 'water_clean') {
      const tex = this._makeProceduralTex('water_clean');
      tex.repeat.set(2, 2);
      return new THREE.MeshStandardMaterial({
        map: tex,
        color: '#38bdf8',
        transparent: true,
        opacity: 0.68,
        roughness: 0.15,
        metalness: 0.1
      });
    }
    if (key === 'water_dirty') {
      const tex = this._makeProceduralTex('water_dirty');
      tex.repeat.set(2, 2);
      return new THREE.MeshStandardMaterial({
        map: tex,
        color: '#5a8f29',
        transparent: true,
        opacity: 0.82,
        roughness: 0.5
      });
    }
    const presets = {
      grass: '#58a832',
      wood: '#8b5a2b',
      metal: '#94a3b8',
      stone: '#64748b',
      white: '#f8fafc',
      sand: '#e2c799'
    };
    const hex = presets[key] || (key.startsWith('#') ? key : '#94a3b8');
    return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.72, flatShading: true });
  }

  _buildLowPolyCharacter3D(shirtColor = '#38bdf8', pantsColor = '#1e3a8a') {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d99b66', roughness: 0.8, flatShading: true });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.9, flatShading: true });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7, flatShading: true });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8, flatShading: true });

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), pantsMat);
    legL.position.set(-0.11, 0.275, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), pantsMat);
    legR.position.set(0.11, 0.275, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.24), shirtMat);
    torso.position.set(0, 0.82, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), skinMat);
    armL.position.set(-0.32, 0.82, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), skinMat);
    armR.position.set(0.32, 0.82, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skinMat);
    head.position.set(0, 1.32, 0);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.set(0, 1.34, 0);

    for (const m of [legL, legR, torso, armL, armR, head, hair]) {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }

  _buildLowPolyFrog() {
    const g = new THREE.Group();
    const green = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.6, flatShading: true });
    const darkGreen = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7, flatShading: true });
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
    const black = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 });

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 10), darkGreen);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), green);
    body.scale.set(1.15, 0.75, 1.0);
    body.position.y = 0.18;
    for (const ex of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), white);
      eye.position.set(ex, 0.36, 0.14);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), black);
      pupil.position.set(ex, 0.38, 0.21);
      g.add(eye, pupil);
    }
    g.add(pad, body);
    return g;
  }

  async _buildCutaway3DScene(cfg) {
    this.cutawayAnims = [];
    const backdrop = cfg.backdrop || 'backyard';
    const dirtMat = this._makeLowPolyMat('dirt');
    const grassMat = this._makeLowPolyMat('grass');

    // Bright sunny low-poly daylight
    this.scene.background = new THREE.Color(cfg.skyColor || '#9ad8ff');
    this.scene.fog = new THREE.FogExp2(cfg.skyColor || '#9ad8ff', 0.006);

    // 1. Surrounding ground + open-front cutaway pit (left, right, back earth blocks + pit bottom)
    const pitW = Number(cfg.pitWidth) || 4.8;
    const pitD = Number(cfg.pitDepth) || 3.6;
    const pitH = Number(cfg.pitHeight) || 2.2;

    const addBox = (w, h, d, x, y, z, mat, layer = this.backgroundLayer) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      layer.add(mesh);
      return mesh;
    };

    // Base soil below pit
    addBox(16, 1.6, 14, 0, -pitH - 0.8, -1.0, dirtMat);
    // Left earth bank + grass top
    addBox(5.5, pitH, 12, -(pitW / 2 + 2.75), -pitH / 2, -1.0, dirtMat);
    addBox(5.5, 0.2, 12, -(pitW / 2 + 2.75), 0.1, -1.0, grassMat);
    // Right earth bank + grass top
    addBox(5.5, pitH, 12, pitW / 2 + 2.75, -pitH / 2, -1.0, dirtMat);
    addBox(5.5, 0.2, 12, pitW / 2 + 2.75, 0.1, -1.0, grassMat);
    // Back earth bank + grass top
    addBox(pitW, pitH, 7.0, 0, -pitH / 2, -(pitD / 2 + 3.5), dirtMat);
    addBox(pitW, 0.2, 7.0, 0, 0.1, -(pitD / 2 + 3.5), grassMat);

    // 2. Stylized Low-Poly Backyard House, Trees & Flower Bushes (just like reference video!)
    if (backdrop === 'backyard') {
      const wallMat = new THREE.MeshStandardMaterial({ color: '#e6dcc8', roughness: 0.85, flatShading: true });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#5c93ad', roughness: 0.3, flatShading: true });
      const roofMat = new THREE.MeshStandardMaterial({ color: '#8c3b1e', roughness: 0.85, flatShading: true });
      const patioMat = new THREE.MeshStandardMaterial({ color: '#d9bc8c', roughness: 0.9, flatShading: true });
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.9, flatShading: true });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#2f6e27', roughness: 0.8, flatShading: true });

      // Patio + House
      addBox(9.0, 0.18, 1.4, -0.5, 0.22, -3.5, patioMat);
      addBox(7.2, 3.6, 3.2, -0.5, 1.9, -5.6, wallMat);
      addBox(7.8, 0.5, 3.8, -0.5, 3.9, -5.6, roofMat);
      // Sliding glass doors & window
      addBox(1.6, 2.5, 0.12, -2.0, 1.45, -3.98, glassMat);
      addBox(1.6, 2.5, 0.12, -0.25, 1.45, -3.98, glassMat);
      addBox(1.3, 1.1, 0.12, 1.7, 2.0, -3.98, glassMat);

      // Low-poly trees
      for (const [tx, tz, sc] of [[-4.2, -4.2, 1.1], [3.8, -4.5, 1.25], [4.9, -2.8, 0.95]]) {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * sc, 0.28 * sc, 1.8 * sc, 6), trunkMat);
        tr.position.set(tx, 0.9 * sc, tz);
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 * sc, 0), leafMat);
        cr.position.set(tx, 2.3 * sc, tz);
        cr.castShadow = true;
        this.backgroundLayer.add(tr, cr);
      }

      // Cute low-poly bushes with flowers along the patio
      const flowerColors = ['#f472b6', '#facc15', '#fb923c', '#38bdf8'];
      const bushXs = [-3.0, -1.4, 0.4, 2.0, 3.2];
      bushXs.forEach((bx, idx) => {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), leafMat);
        bush.position.set(bx, 0.48, -3.1);
        const fl = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({ color: flowerColors[idx % flowerColors.length], flatShading: true })
        );
        fl.position.set(bx, 0.88, -2.95);
        this.backgroundLayer.add(bush, fl);
      });

      // White picket fence + low-poly clouds + 3D grass tufts (exact reference look!)
      const fenceMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85, flatShading: true });
      for (let fx = -6.0; fx <= 6.0; fx += 0.55) {
        if (Math.abs(fx) < 3.6) continue;
        addBox(0.12, 1.05, 0.08, fx, 0.65, -3.6, fenceMat);
      }
      const tuftMat = new THREE.MeshStandardMaterial({ color: '#1b4d18', roughness: 0.9, flatShading: true });
      for (let i = 0; i < 65; i++) {
        const gx = ((i * 1.73) % 11) - 5.5;
        const gz = ((i * 2.31) % 5.5) - 3.0;
        if (Math.abs(gx) < pitW / 2 + 0.35 && Math.abs(gz) < pitD / 2 + 0.35) continue;
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 4), tuftMat);
        tuft.position.set(gx, 0.28, gz);
        this.backgroundLayer.add(tuft);
      }
      const cloudMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.95, flatShading: true });
      for (const [cx, cy, cz, sc] of [[-4.2, 5.8, -6.5, 1.1], [3.6, 6.2, -7.0, 1.3], [0.5, 6.6, -7.8, 1.0]]) {
        const cl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * sc, 0), cloudMat);
        cl.position.set(cx, cy, cz);
        cl.scale.set(1.6, 0.75, 0.8);
        this.backgroundLayer.add(cl);
      }
    }

    // 3. Progressive Animated Construction Parts (supports appearAt AND disappearAt for continuous one-shot!)
    for (const part of cfg.parts || []) {
      const shape = String(part.shape || 'box').toLowerCase();
      const size = Array.isArray(part.size) && part.size.length === 3 ? part.size : [1, 1, 1];
      const pos = Array.isArray(part.pos) && part.pos.length === 3 ? part.pos : [0, -1, 0];
      const mat = this._makeLowPolyMat(part.material || part.color || '#94a3b8');

      let obj;
      if (shape === 'character3d') {
        obj = this._buildLowPolyCharacter3D(part.color || '#f8fafc', part.pantsColor || '#dc2626');
        if (part.shovel) {
          const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6), this._makeLowPolyMat('wood'));
          handle.position.set(0.36, 0.55, 0.38);
          handle.rotation.x = 0.65;
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.06), this._makeLowPolyMat('metal'));
          blade.position.set(0.36, 0.02, 0.86);
          blade.rotation.x = 0.65;
          obj.add(handle, blade);
        }
      } else if (shape === 'frog') {
        obj = this._buildLowPolyFrog();
      } else if (shape === 'torus') {
        obj = new THREE.Mesh(new THREE.TorusGeometry(size[0] * 0.42, size[0] * 0.16, 10, 18), mat);
        obj.rotation.x = Math.PI / 2;
      } else if (shape === 'pump_house') {
        // Cutaway pump house on the right with blue motor + blue sand filter tank (exact t09!)
        obj = new THREE.Group();
        const phWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 2.2), this._makeLowPolyMat('#e2d9c8'));
        phWall.position.set(0, 1.0, -0.9);
        const phRoof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.25, 2.5), this._makeLowPolyMat('#c2410c'));
        phRoof.position.set(0, 2.1, -0.75);
        const phFloor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.2), this._makeLowPolyMat('#94a3b8'));
        phFloor.position.set(0, 0.08, -0.7);
        const motor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.55), this._makeLowPolyMat('#1d4ed8'));
        motor.position.set(-0.55, 0.42, -0.35);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.25, 12), this._makeLowPolyMat('#2563eb'));
        tank.position.set(0.6, 0.78, -0.45);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8), this._makeLowPolyMat('#2563eb'));
        dome.position.set(0.6, 1.4, -0.45);
        obj.add(phWall, phRoof, phFloor, motor, tank, dome);
      } else if (shape === 'pipe_flow') {
        // Underground white PVC pipe with animated dirt/clean water dots flowing inside!
        obj = new THREE.Group();
        const pLen = size[0];
        const isVert = size[1] > size[0];
        const pipeGeo = isVert
          ? new THREE.CylinderGeometry(0.11, 0.11, size[1], 8)
          : new THREE.CylinderGeometry(0.11, 0.11, pLen, 8);
        const pipeMesh = new THREE.Mesh(pipeGeo, this._makeLowPolyMat('#f1f5f9'));
        if (!isVert) pipeMesh.rotation.z = Math.PI / 2;
        obj.add(pipeMesh);
        const dotMat = this._makeLowPolyMat(part.dotColor || '#38bdf8');
        for (let k = 0; k < 6; k++) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), dotMat);
          dot.userData.pipeDotIdx = k;
          dot.userData.pipeSpan = isVert ? size[1] : pLen;
          dot.userData.isVert = isVert;
          dot.userData.dir = part.dir || 1;
          obj.add(dot);
        }
      } else if (shape === 'chlorinator') {
        obj = new THREE.Group();
        const base = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), this._makeLowPolyMat('white'));
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 10), this._makeLowPolyMat('#facc15'));
        cap.position.y = 0.22;
        obj.add(base, cap);
      } else if (shape === 'cylinder') {
        obj = new THREE.Mesh(new THREE.CylinderGeometry(size[0] * 0.5, size[0] * 0.5, size[1], 14), mat);
      } else if (shape === 'sphere') {
        obj = new THREE.Mesh(new THREE.SphereGeometry(size[0] * 0.5, 12, 10), mat);
      } else if (shape === 'cone') {
        obj = new THREE.Mesh(new THREE.ConeGeometry(size[0] * 0.5, size[1], 10), mat);
      } else {
        obj = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
      }

      obj.position.set(pos[0], pos[1], pos[2]);
      obj.castShadow = true;
      obj.receiveShadow = true;
      this.midgroundLayer.add(obj);

      this.cutawayAnims.push({
        obj,
        basePos: new THREE.Vector3(pos[0], pos[1], pos[2]),
        size,
        appearAt: Number(part.appearAt ?? 0),
        disappearAt: part.disappearAt !== undefined ? Number(part.disappearAt) : 1.05,
        anim: String(part.anim || 'pop').toLowerCase()
      });
    }

    // 4. Optional flying digging / water splash particles
    if (cfg.digParticles) {
      const pMat = this._makeLowPolyMat(cfg.digParticlesColor || 'dirt');
      for (let i = 0; i < 14; i++) {
        const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), pMat);
        this.midgroundLayer.add(clod);
        this.cutawayAnims.push({
          obj: clod,
          basePos: new THREE.Vector3(0, -1.0, 0),
          size: [0.2, 0.2, 0.2],
          appearAt: 0,
          anim: 'dig_clod',
          seed: i * 0.47
        });
      }
    }
  }

  _buildMagicEffect(effectName) {
    const eff = String(effectName || '').toLowerCase();
    if (eff === 'rope') {
      // Thick cartoon rope physically tying the two characters together at waist height!
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const x = -0.68 + u * 1.36;
        const sag = Math.sin(u * Math.PI) * 0.24;
        pts.push(new THREE.Vector3(x, 0.92 - sag, 0.92));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ropeGeo = new THREE.TubeGeometry(curve, 20, 0.055, 8, false);
      const rope = this._createOutlinedMesh(ropeGeo, '#d97706', { outline: 'hull', hullScale: 1.25 });
      this.foregroundLayer.add(rope);
    } else if (eff === 'confetti') {
      // Colorful celebration confetti falling across the screen!
      const colors = ['#f43f5e', '#facc15', '#38bdf8', '#22c55e', '#a855f7', '#fb923c'];
      for (let i = 0; i < 36; i++) {
        const piece = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.08, 0.02),
          new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
        );
        const bx = ((i * 1.37) % 3.4) - 1.7;
        const by = 0.6 + ((i * 0.91) % 3.2);
        const bz = 0.8 + ((i * 0.33) % 0.6);
        piece.position.set(bx, by, bz);
        this.foregroundLayer.add(piece);
        this.animatedProps.push({ kind: 'confetti', mesh: piece, baseX: bx, baseY: by, baseZ: bz, seed: i * 0.53 });
      }
    } else if (eff === 'balloon') {
      // Glowing red/yellow balloon floating above Leo's head
      const bal = this._createOutlinedMesh(new THREE.SphereGeometry(0.28, 14, 12), '#ef4444', { outline: 'hull', hullScale: 1.12 });
      bal.position.set(-0.68, 2.55, 0.9);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6), new THREE.MeshBasicMaterial({ color: '#111113' }));
      str.position.set(-0.68, 2.05, 0.9);
      this.foregroundLayer.add(bal, str);
      this.animatedProps.push({ kind: 'fountain', mesh: bal, baseY: 2.55 });
    }
  }

  async _buildStudioStage(env, assets) {
    const floor = this._createOutlinedMesh(new THREE.PlaneGeometry(50, 50), env.floorColor || '#f1f5f9', {
      outline: 'none'
    });
    floor.rotation.x = -Math.PI / 2;
    this.floorMesh = floor;
    this.midgroundLayer.add(floor);
    const wall = this._createOutlinedMesh(new THREE.BoxGeometry(18, 8, 0.4), '#dbeafe');
    wall.position.set(0, 4, -6.5);
    this.backgroundLayer.add(wall);
  }

  async _buildLayerElement(item, assets, shading) {
    if (item.type === 'cutout_plane' && item.texture) {
      const texDef = assets.textures?.[item.texture];
      const map = await this.assetLoader.loadTexture(texDef ? texDef.path : item.texture);
      const [w, h] = item.size || [3, 3];
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
      );
      mesh.position.set(...(item.position || [0, h / 2, -4]));
      if (item.rotation) mesh.rotation.set(...item.rotation);
      mesh.castShadow = true;
      return mesh;
    }
    const [w, h, d] = item.size || [2, 3, 0.3];
    const mesh = this._createOutlinedMesh(new THREE.BoxGeometry(w, h, d), item.color || '#74c0fc');
    mesh.position.set(...(item.position || [0, h / 2, -5]));
    if (item.rotation) mesh.rotation.set(...item.rotation);
    return mesh;
  }

  async _buildPropInstance(propInst, assets, shading) {
    if (propInst.kit) {
      const obj = buildKitProp(propInst.kit, propInst.opts || {}) || buildMegaObject(propInst.kit, propInst.opts || {});
      if (!obj) return null;
      obj.name = propInst.id || propInst.kit;
      const pos = propInst.position || [0, 0, 0];
      obj.position.set(pos[0], pos[1], pos[2]);
      if (propInst.rotation) obj.rotation.set(...propInst.rotation);
      if (propInst.rotationY !== undefined) obj.rotation.y = propInst.rotationY;
      const baseScale = propInst.scale ?? 1.0;
      obj.scale.multiplyScalar(baseScale);
      if (propInst.anim || propInst.appearAt !== undefined) {
        this.animatedProps.push({
          kind: 'kit_prop',
          mesh: obj,
          anim: propInst.anim || null,
          appearAt: propInst.appearAt ?? 0,
          baseY: pos[1],
          baseRotY: obj.rotation.y,
          baseScale,
          seed: (pos[0] * 1.3 + pos[2] * 2.1)
        });
      }
      return obj;
    }

    const def = assets.props?.[propInst.assetId];
    if (!def) {
      const directMega = buildMegaObject(propInst.type || propInst.assetId, { color: propInst.color });
      if (directMega) {
        directMega.name = propInst.id || propInst.assetId || 'mega_prop';
        if (propInst.position) directMega.position.set(...propInst.position);
        if (propInst.rotation) directMega.rotation.set(...propInst.rotation);
        if (propInst.scale) directMega.scale.multiplyScalar(propInst.scale);
        if (directMega.userData?.megaAnim) {
          this.animatedProps.push({ kind: 'mega_prop', mesh: directMega, basePos: directMega.position.clone() });
        }
        return directMega;
      }
      return null;
    }

    let obj = null;
    if (def.type === 'glb' && def.path) {
      const loaded = await this.assetLoader.loadGLTF(def.path, {
        name: propInst.id,
        scale: propInst.scale ?? def.scale ?? 1.0,
        shading
      });
      if (loaded) obj = loaded.group;
    }

    if (!obj) {
      if (def.type === 'procedural_bench') {
        obj = this._createCartoonBench(0, 0, 0);
      } else if (def.type === 'procedural_cash_stack') {
        obj = this._createCashProp();
      } else if (def.type === 'procedural_reactor') {
        obj = this._createFusionReactor();
      } else if (buildMegaObject(def.type, { color: def.color })) {
        obj = buildMegaObject(def.type, { color: def.color });
        if (obj.userData?.megaAnim) {
          this.animatedProps.push({ kind: 'mega_prop', mesh: obj, basePos: new THREE.Vector3() });
        }
      } else {
        let geo;
        let outlineMode = 'edges';
        if (def.type === 'procedural_cylinder') {
          const [rt, rb, h] = def.size || [0.4, 0.4, 1.0];
          geo = new THREE.CylinderGeometry(rt, rb, h, 16);
          outlineMode = 'hull';
        } else if (def.type === 'procedural_sphere') {
          geo = new THREE.IcosahedronGeometry(def.radius || 0.5, 2);
          outlineMode = 'hull';
        } else {
          const [w, h, d] = def.size || [1, 1, 1];
          geo = new THREE.BoxGeometry(w, h, d);
        }
        const mesh = this._createOutlinedMesh(geo, def.color || '#ff922b', {
          outline: outlineMode,
          emissive: def.emissive || null,
          emissiveIntensity: def.emissiveIntensity || 0
        });
        obj = new THREE.Group();
        obj.add(mesh);
      }
    }

    obj.name = propInst.id;
    if (propInst.position) obj.position.set(...propInst.position);
    if (propInst.rotation) obj.rotation.set(...propInst.rotation);
    if (propInst.scale && def.type !== 'glb') obj.scale.setScalar(propInst.scale);
    return obj;
  }

  _createCashProp() {
    const group = new THREE.Group();
    const brief = this._createOutlinedMesh(new THREE.BoxGeometry(0.95, 0.52, 0.36), '#5c4033');
    brief.position.set(0, 0.26, 0);
    group.add(brief);
    const handle = this._createOutlinedMesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), '#2b2d42');
    handle.position.set(0, 0.56, 0);
    group.add(handle);

    for (const [sx, sy, sz, ry] of [
      [-0.25, 0.6, 0.02, 0.12],
      [0.18, 0.6, -0.02, -0.18],
      [0.68, 0.11, 0.12, 0.25],
      [0.66, 0.29, 0.1, -0.1],
      [-0.68, 0.11, 0.1, -0.2]
    ]) {
      const bill = this._createOutlinedMesh(new THREE.BoxGeometry(0.42, 0.18, 0.22), '#40c057');
      bill.position.set(sx, sy, sz);
      bill.rotation.y = ry;
      bill.add(this._createOutlinedMesh(new THREE.BoxGeometry(0.11, 0.19, 0.23), '#fff3bf'));
      group.add(bill);
    }
    return group;
  }

  _createFusionReactor() {
    const group = new THREE.Group();
    const base = this._createOutlinedMesh(new THREE.CylinderGeometry(0.48, 0.62, 0.32, 12), '#343a40', {
      outline: 'hull',
      hullScale: 1.07
    });
    base.position.y = 0.16;
    group.add(base);

    const core = this._createOutlinedMesh(new THREE.IcosahedronGeometry(0.36, 2), '#339af0', {
      outline: 'hull',
      hullScale: 1.08,
      emissive: '#00b4d8',
      emissiveIntensity: 0.95
    });
    core.position.y = 0.85;
    group.add(core);

    const ring1 = this._createOutlinedMesh(new THREE.TorusGeometry(0.56, 0.06, 10, 24), '#74c0fc', {
      outline: 'hull',
      hullScale: 1.15,
      emissive: '#007bff',
      emissiveIntensity: 0.7
    });
    ring1.position.y = 0.85;
    group.add(ring1);

    const ring2 = this._createOutlinedMesh(new THREE.TorusGeometry(0.68, 0.05, 10, 24), '#a5d8ff', {
      outline: 'hull',
      hullScale: 1.15,
      emissive: '#00b4d8',
      emissiveIntensity: 0.5
    });
    ring2.position.y = 0.85;
    group.add(ring2);

    const glow = new THREE.PointLight('#38bdf8', 2.4, 8);
    glow.position.set(0, 0.9, 0.4);
    group.add(glow);

    this.animatedProps.push({ kind: 'reactor', core, ring1, ring2 });
    return group;
  }

  async applyDroppedTexture(blobUrl, mode = 'floor') {
    const tex = await this.assetLoader.loadTexture(blobUrl, { repeat: mode === 'floor' ? [6, 6] : [1, 1] });
    if (!tex) return null;
    if (mode === 'floor' && this.floorMesh) {
      this.floorMesh.material.map = tex;
      this.floorMesh.material.color.set('#ffffff');
      this.floorMesh.material.needsUpdate = true;
      return this.floorMesh;
    }
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })
    );
    plane.position.set(0, 1.3, -2.0);
    plane.castShadow = true;
    this.midgroundLayer.add(plane);
    return plane;
  }

  _buildParticles(cfg) {
    const count = cfg.count || 35;
    const [bx, by, bz] = cfg.bounds || [12, 5, 10];
    const positions = new Float32Array(count * 3);
    this.particleSeeds = [];
    let seed = 133742;
    const rand = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const baseX = (rand() - 0.5) * bx;
      const baseY = rand() * by + 0.5;
      const baseZ = (rand() - 0.5) * bz;
      const speed = 0.25 + rand() * 0.6;
      const phase = rand() * Math.PI * 2;
      const amp = 0.12 + rand() * 0.25;
      this.particleSeeds.push({ baseX, baseY, baseZ, speed, phase, amp });
      positions[i * 3] = baseX;
      positions[i * 3 + 1] = baseY;
      positions[i * 3 + 2] = baseZ;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(cfg.color || '#ffffff'),
      size: cfg.size || 0.05,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this.particleSystem = new THREE.Points(geo, mat);
    this.backgroundLayer.add(this.particleSystem);
  }

  /**
   * 100% deterministic animation of clouds, cars, background pedestrians, reactor, fountain, and 3D cutaway construction.
   */
  updateAtTime(t, localT = 0, sceneDur = 10) {
    const sceneProg = Math.max(0, Math.min(1, localT / Math.max(0.1, sceneDur)));
    if (Array.isArray(this.cutawayAnims) && this.cutawayAnims.length > 0) {
      for (const item of this.cutawayAnims) {
        if (item.anim === 'dig_clod') {
          if (sceneProg > 0.18) {
            item.obj.visible = false;
            continue;
          }
          item.obj.visible = true;
          const ph = (t * 1.4 + item.seed) % 1;
          const ang = item.seed * 6.2;
          const r = ph * 2.1;
          item.obj.position.set(
            Math.cos(ang) * r,
            -1.2 + Math.sin(ph * Math.PI) * 2.4,
            Math.sin(ang) * r * 0.7
          );
          item.obj.rotation.set(t * 4, t * 3, 0);
          continue;
        }
        if (sceneProg >= item.disappearAt) {
          item.obj.visible = false;
          continue;
        }
        const rel = (sceneProg - item.appearAt) / 0.045;
        if (rel <= 0) {
          item.obj.visible = false;
          continue;
        }
        item.obj.visible = true;
        const k = Math.min(1, rel);
        const ease = 1 - Math.pow(1 - k, 3);
        // Animate pipe flow dots if present
        item.obj.children?.forEach((ch) => {
          if (ch.userData && ch.userData.pipeDotIdx !== undefined) {
            const span = ch.userData.pipeSpan || 2.0;
            const frac = ((t * 0.55 * ch.userData.dir + ch.userData.pipeDotIdx / 6) % 1 + 1) % 1;
            const offset = (frac - 0.5) * span;
            if (ch.userData.isVert) ch.position.set(0, offset, 0.08);
            else ch.position.set(offset, 0, 0.08);
          }
        });
        if (item.anim === 'fill') {
          item.obj.scale.set(1, Math.max(0.02, ease), 1);
          const halfH = (item.size[1] || 1) * 0.5;
          item.obj.position.y = item.basePos.y - halfH * (1 - ease) + Math.sin(t * 3.5) * 0.025;
        } else if (item.anim === 'drop') {
          item.obj.scale.setScalar(1);
          item.obj.position.y = item.basePos.y + (1 - ease) * 2.4;
        } else if (item.anim === 'dig_swing') {
          item.obj.scale.setScalar(1);
          item.obj.position.copy(item.basePos);
          item.obj.rotation.x = Math.sin(t * 5.5) * 0.22;
        } else if (item.anim === 'float') {
          item.obj.scale.setScalar(ease);
          item.obj.position.y = item.basePos.y + Math.sin(t * 3.2 + item.basePos.x) * 0.08;
          item.obj.rotation.y = Math.sin(t * 1.2) * 0.35;
        } else {
          item.obj.scale.setScalar(Math.max(0.01, ease));
          item.obj.position.copy(item.basePos);
        }
      }
    }
    for (const cloud of this.clouds) {
      cloud.position.x = cloud.userData.baseX + Math.sin(t * cloud.userData.speed) * 1.4;
    }

    for (const car of this.trafficCars) {
      const raw = car.baseX + car.dir * car.speed * t + car.span / 2;
      const wrapped = (((raw % car.span) + car.span) % car.span) - car.span / 2;
      car.group.position.x = wrapped;
      car.group.position.y = Math.abs(Math.sin(t * 14 + car.baseX)) * 0.025;
    }

    for (const ped of this.pedestrians) {
      const raw = ped.baseX + ped.dir * ped.speed * t + ped.span / 2;
      const wrapped = (((raw % ped.span) + ped.span) % ped.span) - ped.span / 2;
      ped.group.position.x = wrapped;
      ped.group.position.y = Math.abs(Math.sin(t * 7.5 + ped.phase)) * 0.1;
      ped.mesh.rotation.z = Math.sin(t * 7.5 + ped.phase) * 0.065;
    }

    for (const anim of this.animatedProps) {
      if (anim.kind === 'reactor') {
        const pulse = 1.0 + Math.sin(t * 5.0) * 0.12;
        anim.core.scale.setScalar(pulse);
        anim.core.rotation.y = t * 1.4;
        anim.ring1.rotation.x = t * 2.1;
        anim.ring1.rotation.y = t * 1.3;
        anim.ring2.rotation.x = -t * 1.6;
        anim.ring2.rotation.z = t * 1.9;
      } else if (anim.kind === 'fountain') {
        anim.mesh.position.y = anim.baseY + Math.sin(t * 6.0) * 0.14;
        anim.mesh.scale.setScalar(0.92 + Math.sin(t * 8.0) * 0.12);
      } else if (anim.kind === 'confetti') {
        const drop = ((t * 0.85 + anim.seed) % 3.6);
        anim.mesh.position.set(anim.baseX + Math.sin(t * 3 + anim.seed) * 0.18, 3.8 - drop, anim.baseZ);
        anim.mesh.rotation.set(t * 5 + anim.seed, t * 4, t * 3);
      } else if (anim.kind === 'sway') {
        anim.mesh.rotation.z = anim.baseRotZ + Math.sin(t * 2.4 + anim.seed) * 0.08;
      }
    }

    updateV4AnimatedProps(this.animatedProps, t, localT, sceneDur);
    for (const anim of this.animatedProps) {
      if (anim.kind === 'diy_cutaway_farm') {
        updateDiyCutawayFarm(anim, localT);
      } else if (anim.kind === 'diy_cutaway_farm_full') {
        updateDiyCutawayFarmFull(anim, localT);
      } else if (anim.kind === 'viral_cutaway') {
        updateViralCutaway(anim, localT, sceneDur);
      } else if (anim.kind === 'hero_prop' || anim.kind === 'mega_prop') {
        updateHeroPropAnim(anim, t);
        updateMegaObjectAnim(anim.mesh, t);
      }
    }

    if (!this.particleSystem) return;
    const attr = this.particleSystem.geometry.attributes.position;
    for (let i = 0; i < this.particleSeeds.length; i++) {
      const s = this.particleSeeds[i];
      attr.setXYZ(
        i,
        s.baseX + Math.sin(t * s.speed + s.phase) * s.amp,
        s.baseY + Math.cos(t * s.speed * 0.8 + s.phase) * s.amp,
        s.baseZ + Math.sin(t * s.speed * 0.5 + s.phase * 1.3) * (s.amp * 0.6)
      );
    }
    attr.needsUpdate = true;
  }

  clear() {
    for (const group of [this.backgroundLayer, this.midgroundLayer, this.foregroundLayer, this.lightsGroup]) {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        this._disposeObject(child);
      }
    }
    this.particleSystem = null;
    this.particleSeeds = [];
    this.clouds = [];
    this.animatedProps = [];
    this.cutawayAnims = [];
    this.trafficCars = [];
    this.pedestrians = [];
    this.propsMap.clear();
    this.floorMesh = null;
  }

  _disposeObject(obj) {
    obj.traverse?.((node) => {
      if (node.geometry && !node.userData?.isInk) node.geometry.dispose();
      if (node.material && node.material !== this.outlineLineMat && node.material !== this.outlineHullMat) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (!m.userData?.shared) m.dispose?.();
        });
      }
    });
  }
}
