import * as THREE from 'three';
import { tm, toonMat, skyDome, ease } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';
import {
  buildWoodRamp,
  buildSubmergedPump,
  buildSolarPanel,
  buildBattery,
  buildElectricBillSign,
  buildFish,
  buildDuckCoop,
  buildCistern,
  buildIncubator,
  buildFox,
  buildWireFenceL,
  buildCornStalks,
  buildDuckweedTub,
  buildEggBasket,
} from './duckFarmProps.js';

function buildWormGag() {
  const g = new THREE.Group();
  // Cute pink segmented cartoon worm peeking out of the underground cutaway soil
  const segs = [
    [0, 0, 0, 0.13],
    [0.14, 0.04, 0.02, 0.12],
    [0.26, 0.12, 0.03, 0.11],
    [0.34, 0.24, 0.04, 0.12],
  ];
  for (const [x, y, z, r] of segs) {
    g.add(tm(new THREE.SphereGeometry(r, 12, 10), '#ff8fb8', { t: 0.022, pos: [x, y, z] }));
  }
  // Eyes on head
  for (const ex of [0.30, 0.39]) {
    g.add(tm(new THREE.SphereGeometry(0.032, 8, 8), '#ffffff', { outline: false, pos: [ex, 0.28, 0.14] }));
    g.add(tm(new THREE.SphereGeometry(0.017, 8, 8), '#111827', { outline: false, pos: [ex, 0.28, 0.165] }));
  }
  // Striped straw sipping water!
  const straw = tm(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), '#ef4444', {
    t: 0.012,
    pos: [0.46, 0.44, 0.10],
    rot: [0, 0, -0.35],
  });
  const stripe = tm(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), '#ffffff', {
    outline: false,
    pos: [0.46, 0.44, 0.10],
    rot: [0, 0, -0.35],
  });
  g.add(straw, stripe);
  return g;
}

function buildGreenCheck() {
  const g = new THREE.Group();
  const shortBar = tm(new THREE.BoxGeometry(0.16, 0.42, 0.12), '#22c55e', {
    t: 0.03,
    pos: [-0.14, -0.05, 0],
    rot: [0, 0, 0.65],
  });
  const longBar = tm(new THREE.BoxGeometry(0.16, 0.78, 0.12), '#22c55e', {
    t: 0.03,
    pos: [0.16, 0.08, 0],
    rot: [0, 0, -0.58],
  });
  g.add(shortBar, longBar);
  return g;
}

function buildStagePartMesh(spec) {
  const type = String(spec.type || 'box').toLowerCase();
  const color = spec.color || '#38bdf8';
  const sc = Number(spec.scale ?? 1.0);
  const g = new THREE.Group();

  if (type === 'water' || type === 'water_clean') {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.35, 2.2),
      toonMat('#38bdf8', { map: TEX.water([2, 2], false), transparent: true, opacity: 0.86, depthWrite: false })
    );
    mesh.position.set(0, -0.78, 0);
    mesh.renderOrder = 2;
    g.add(mesh);
  } else if (type === 'water_dirty') {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.42, 1.37, 2.22),
      toonMat('#65a30d', { map: TEX.water([2, 2], true), transparent: true, opacity: 0.90, depthWrite: false })
    );
    mesh.position.set(0, -0.77, 0);
    mesh.renderOrder = 3;
    g.add(mesh);
  } else if (type === 'liner') {
    const floor = tm(new THREE.BoxGeometry(3.58, 0.12, 2.38), '#1e293b', { t: 0.025, pos: [0, -1.52, 0] });
    const back = tm(new THREE.BoxGeometry(3.58, 1.52, 0.12), '#1e293b', { t: 0.025, pos: [0, -0.76, -1.16] });
    const left = tm(new THREE.BoxGeometry(0.12, 1.52, 2.38), '#1e293b', { t: 0.025, pos: [-1.75, -0.76, 0] });
    const right = tm(new THREE.BoxGeometry(0.12, 1.52, 2.38), '#1e293b', { t: 0.025, pos: [1.75, -0.76, 0] });
    g.add(floor, back, left, right);
    for (let i = -3; i <= 3; i++) {
      const rock = KIT.rock({ size: 0.24, color: i % 2 ? '#94a3b8' : '#cbd5e1', seed: 40 + i });
      rock.position.set(i * 0.52, 0.02, -1.08);
      g.add(rock);
    }
  } else if (type === 'pump' || type === 'biofilter') {
    g.add(buildSubmergedPump());
  } else if (type === 'solar_panel') {
    g.add(buildSolarPanel());
  } else if (type === 'battery') {
    g.add(buildBattery());
  } else if (type === 'bill_sign') {
    g.add(buildElectricBillSign());
  } else if (type === 'fish') {
    const f1 = buildFish('#f48fb1', 0.95);
    f1.position.set(-0.7, -0.65, 0.2);
    const f2 = buildFish('#38bdf8', 0.85);
    f2.position.set(0.45, -0.95, 0.35);
    f2.rotation.y = Math.PI;
    const f3 = buildFish('#fbbf24', 0.78);
    f3.position.set(0.1, -0.5, -0.2);
    g.add(f1, f2, f3);
    g.userData.swimFish = [f1, f2, f3];
  } else if (type === 'ducks') {
    const d1 = KIT.duck({ mallard: true, scale: 0.92 });
    d1.position.set(-0.85, 0.02, 0.15);
    d1.rotation.y = 0.5;
    const d2 = KIT.duck({ mallard: false, scale: 0.88 });
    d2.position.set(0.25, 0.02, 0.3);
    d2.rotation.y = -0.4;
    const d3 = KIT.duckling({ scale: 0.95 });
    d3.position.set(0.85, 0.02, -0.1);
    d3.rotation.y = -0.8;
    g.add(d1, d2, d3);
  } else if (type === 'coop' || type === 'shelter') {
    g.add(buildDuckCoop());
  } else if (type === 'cistern' || type === 'tank') {
    g.add(buildCistern());
  } else if (type === 'incubator') {
    g.add(buildIncubator());
  } else if (type === 'fox' || type === 'predator') {
    g.add(buildFox());
  } else if (type === 'fence_l') {
    g.add(buildWireFenceL());
  } else if (type === 'corn' || type === 'plants') {
    g.add(buildCornStalks());
  } else if (type === 'tub') {
    g.add(buildDuckweedTub());
  } else if (type === 'basket') {
    g.add(buildEggBasket());
  } else if (type === 'ramp') {
    g.add(buildWoodRamp());
  } else if (type === 'check_green') {
    g.add(buildGreenCheck());
  } else if (type === 'pipe') {
    const len = Number(spec.length ?? 1.6);
    const rad = Number(spec.radius ?? 0.14);
    const pipe = tm(new THREE.CylinderGeometry(rad, rad, len, 12), color, { t: 0.025 });
    if (spec.horizontal) pipe.rotation.z = Math.PI / 2;
    g.add(pipe);
  } else if (type === 'cylinder') {
    const r = Number(spec.radius ?? 0.45);
    const h = Number(spec.height ?? 1.0);
    g.add(tm(new THREE.CylinderGeometry(r, r, h, 16), color, { t: 0.03 }));
  } else if (type === 'sphere') {
    const r = Number(spec.radius ?? 0.45);
    g.add(tm(new THREE.SphereGeometry(r, 16, 12), color, { t: 0.03 }));
  } else if (type === 'cone') {
    const r = Number(spec.radius ?? 0.5);
    const h = Number(spec.height ?? 1.0);
    g.add(tm(new THREE.ConeGeometry(r, h, 14), color, { t: 0.03 }));
  } else {
    const w = Number(spec.w ?? 0.9);
    const h = Number(spec.h ?? 0.9);
    const d = Number(spec.d ?? 0.9);
    g.add(tm(new THREE.BoxGeometry(w, h, d), color, { t: 0.03 }));
  }

  g.scale.setScalar(sc);
  const pos = Array.isArray(spec.pos) ? spec.pos : [0, 0, 1.4];
  g.position.set(Number(pos[0] ?? 0), Number(pos[1] ?? 0), Number(pos[2] ?? 1.4));
  if (spec.rotY) g.rotation.y = Number(spec.rotY);
  return g;
}

export function buildViralCutawayTheme(sb, env = {}) {
  // 1. Vibrant sky dome + night sky overlay (stars + moon for Dia -> Noite -> Amanhecer!)
  const daySky = skyDome({
    top: '#3f9fff',
    mid: '#9ad6ff',
    bottom: '#fff1d0',
    sunDir: [0.42, 0.42, -1],
    sunColor: '#ffe9a8',
    sunStrength: 0.65,
  });
  sb.backgroundLayer.add(daySky);

  const nightGroup = new THREE.Group();
  const nightDome = skyDome({
    top: '#091536',
    mid: '#142a5c',
    bottom: '#243b6b',
    sunDir: [-0.35, 0.55, -1],
    sunColor: '#e2e8f0',
    sunStrength: 0.35,
  });
  nightGroup.add(nightDome);

  // Cute cartoon moon + stars
  const moon = tm(new THREE.SphereGeometry(0.95, 16, 14), '#fef08a', { t: 0.04, pos: [-3.2, 6.2, -15] });
  nightGroup.add(moon);
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 73) % 18) - 9;
    const sy = 4.2 + ((i * 37) % 55) * 0.1;
    const star = tm(new THREE.SphereGeometry(0.08, 6, 6), '#fef9c3', {
      outline: false,
      pos: [sx, sy, -15.5],
    });
    nightGroup.add(star);
  }
  nightGroup.visible = false;
  sb.backgroundLayer.add(nightGroup);

  // 2. Rolling hills + clouds
  sb.backgroundLayer.add(KIT.hills());
  sb.clouds = [];
  for (const [x, y, z, s, seed] of [
    [-5.8, 7.6, -17, 1.3, 1],
    [1.6, 8.8, -20, 1.55, 2],
    [6.8, 7.4, -16, 1.2, 3],
  ]) {
    const cl = KIT.cloud({ scale: s, seed });
    cl.position.set(x, y, z);
    cl.userData.baseX = x;
    cl.userData.speed = 0.08 + s * 0.03;
    sb.backgroundLayer.add(cl);
    sb.clouds.push(cl);
  }

  // 3. Grassy meadow + Open-Front Cross-Section Cutaway Pit!
  const lawnBack = tm(new THREE.BoxGeometry(36, 0.3, 20), '#ffffff', {
    map: TEX.grass([10, 6]),
    outline: false,
    pos: [0, -0.15, -9.8],
  });
  sb.floorMesh = lawnBack;
  sb.midgroundLayer.add(lawnBack);

  // Soil cutaway blocks (left, right, bottom below pit)
  const soilMatOpts = { map: TEX.soilSection(2.6), t: 0.032 };
  const pitW = 3.6;
  const soilH = 2.4;
  const leftSoil = tm(new THREE.BoxGeometry(5.6, soilH, 2.8), '#ffffff', {
    ...soilMatOpts,
    pos: [-(pitW / 2 + 2.8), -soilH / 2 - 0.02, 1.4],
  });
  const rightSoil = tm(new THREE.BoxGeometry(5.6, soilH, 2.8), '#ffffff', {
    ...soilMatOpts,
    pos: [pitW / 2 + 2.8, -soilH / 2 - 0.02, 1.4],
  });
  const bottomSoil = tm(new THREE.BoxGeometry(15.2, 1.1, 2.8), '#ffffff', {
    ...soilMatOpts,
    pos: [0, -2.05, 1.4],
  });
  const pitBackSoil = tm(new THREE.BoxGeometry(pitW + 0.2, 1.55, 0.4), '#7c4a26', {
    t: 0.025,
    pos: [0, -0.78, 0.15],
  });
  sb.foregroundLayer.add(leftSoil, rightSoil, bottomSoil, pitBackSoil);

  // Grass lips overhanging the cutaway left & right edges
  const leftGrass = tm(new THREE.BoxGeometry(5.7, 0.18, 2.9), '#55b838', {
    t: 0.025,
    pos: [-(pitW / 2 + 2.8), 0.0, 1.4],
  });
  const rightGrass = tm(new THREE.BoxGeometry(5.7, 0.18, 2.9), '#55b838', {
    t: 0.025,
    pos: [pitW / 2 + 2.8, 0.0, 1.4],
  });
  sb.foregroundLayer.add(leftGrass, rightGrass);

  // 4. Recurring Underground Gag: Pink Worm sipping with striped straw (inside 9:16 bottom-right!)
  const worm = buildWormGag();
  worm.position.set(1.28, -1.78, 2.86);
  sb.foregroundLayer.add(worm);

  // 5. Backyard Cozy Architecture & Nature
  const fence = KIT.fence({ length: 13.5, spacing: 1.35, color: '#a8743f', height: 0.98 });
  fence.position.set(0, 0, -2.45);
  sb.midgroundLayer.add(fence);

  const house = KIT.farmhouse({ wall: '#f6efe2', band: '#2f6fb3', roof: '#cf482d', scale: 1.05 });
  house.position.set(-3.1, 0, -5.6);
  house.rotation.y = 0.22;
  sb.backgroundLayer.add(house);

  const shed = KIT.shed({ color: '#c43e2f', scale: 1.0 });
  shed.position.set(4.0, 0, -5.1);
  shed.rotation.y = -0.25;
  sb.backgroundLayer.add(shed);

  const t1 = KIT.tree({ palette: 'yellow', seed: 11, scale: 1.2 });
  t1.position.set(3.1, 0, -3.5);
  sb.backgroundLayer.add(t1);
  sb.animatedProps.push({ kind: 'sway', mesh: t1, baseRotZ: 0, seed: 1.1 });

  const t2 = KIT.tree({ palette: 'green', seed: 14, scale: 1.3 });
  t2.position.set(-5.6, 0, -4.3);
  sb.backgroundLayer.add(t2);
  sb.animatedProps.push({ kind: 'sway', mesh: t2, baseRotZ: 0, seed: 2.3 });

  const palm = KIT.palm({ seed: 19, scale: 0.9, height: 3.0 });
  palm.position.set(0.35, 0, -4.4);
  sb.backgroundLayer.add(palm);

  const shovel = KIT.shovel({ scale: 1.0 });
  shovel.position.set(-2.35, 0, -2.05);
  shovel.rotation.z = 0.22;
  sb.midgroundLayer.add(shovel);

  const bucket = KIT.bucket({ color: '#e03b3b', scale: 1.0 });
  bucket.position.set(2.25, 0, -1.65);
  sb.midgroundLayer.add(bucket);

  const flowers = KIT.flowers({ count: 32, w: 9.2, d: 3.0, seed: 7 });
  flowers.position.set(0, 0, -1.0);
  sb.midgroundLayer.add(flowers);

  const tufts = KIT.grassTufts({ count: 20, w: 9.2, d: 2.0, seed: 13 });
  tufts.position.set(0, 0, -1.4);
  sb.midgroundLayer.add(tufts);

  // 6. Dynamic Stage Parts driven by AI Episode Writer!
  const stageParts = [];
  const specs = Array.isArray(env.stageParts) ? env.stageParts : [];
  for (const spec of specs) {
    const mesh = buildStagePartMesh(spec);
    mesh.visible = false;
    sb.midgroundLayer.add(mesh);
    stageParts.push({
      mesh,
      partType: String(spec.type || 'box').toLowerCase(),
      appearAt: Number(spec.appearAt ?? 0.0),
      disappearAt: spec.disappearAt != null ? Number(spec.disappearAt) : 1.05,
      anim: String(spec.anim || 'pop'),
      baseY: mesh.position.y,
      baseScale: mesh.scale.x,
    });
  }

  sb.animatedProps.push({
    kind: 'viral_cutaway',
    daySky,
    nightGroup,
    worm,
    stageParts,
    enableDayNight: env.dayNight !== false,
    nightStart: Number(env.nightStart ?? 0.64),
    nightEnd: Number(env.nightEnd ?? 0.82),
  });
}

export function updateViralCutaway(anim, localT, sceneDur) {
  const dur = Math.max(1, Number(sceneDur) || 65);
  const p = Math.max(0, Math.min(1, localT / dur));

  // 1. Day -> Night -> Dawn atmosphere switch
  if (anim.enableDayNight) {
    const isNight = p >= anim.nightStart && p < anim.nightEnd;
    anim.daySky.visible = !isNight;
    anim.nightGroup.visible = isNight;
  }

  // 2. Recurring underground worm subtle sip & wiggle
  if (anim.worm) {
    anim.worm.position.y = -1.78 + Math.sin(localT * 3.4) * 0.035;
    anim.worm.rotation.z = Math.sin(localT * 2.1) * 0.07;
  }

  // Guarantee at most ONE water volume is visible at any instant (ZERO z-fighting!)
  const isWater = (t) => t === 'water' || t === 'water_clean' || t === 'water_dirty';
  let activeWaterPart = null;
  for (const part of anim.stageParts) {
    if (isWater(part.partType) && p >= part.appearAt && p < part.disappearAt) {
      activeWaterPart = part; // latest active water layer wins
    }
  }

  // 3. Stage Parts deterministic pop/drop/fill/float animations
  for (const part of anim.stageParts) {
    if (p < part.appearAt || p >= part.disappearAt) {
      part.mesh.visible = false;
      continue;
    }
    if (isWater(part.partType) && part !== activeWaterPart) {
      part.mesh.visible = false;
      continue;
    }
    part.mesh.visible = true;
    const localP = Math.min(1, (p - part.appearAt) / 0.045);
    const e = ease.outBack ? ease.outBack(localP) : 1 - Math.pow(1 - localP, 3);

    if (part.anim === 'drop') {
      const dropE = 1 - Math.pow(1 - localP, 3);
      part.mesh.scale.setScalar(part.baseScale);
      part.mesh.position.y = part.baseY + (1 - dropE) * 3.2;
    } else if (part.anim === 'fill') {
      const fillE = 1 - Math.pow(1 - localP, 2);
      part.mesh.scale.set(part.baseScale, Math.max(0.05, part.baseScale * fillE), part.baseScale);
      part.mesh.position.y = part.baseY + Math.sin(localT * 3.2) * 0.02;
    } else if (part.anim === 'float') {
      part.mesh.scale.setScalar(Math.max(0.01, part.baseScale * e));
      part.mesh.position.y = part.baseY + Math.sin(localT * 3.5) * 0.08;
    } else {
      part.mesh.scale.setScalar(Math.max(0.01, part.baseScale * e));
      part.mesh.position.y = part.baseY;
    }

    if (part.mesh.userData.swimFish) {
      part.mesh.userData.swimFish.forEach((f, idx) => {
        f.position.x = Math.sin(localT * (1.2 + idx * 0.3) + idx * 2.1) * 0.85;
        f.rotation.y = Math.cos(localT * (1.2 + idx * 0.3) + idx * 2.1) > 0 ? 0 : Math.PI;
      });
    }
  }
}
