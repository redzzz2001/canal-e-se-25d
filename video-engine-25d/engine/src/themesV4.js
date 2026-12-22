import * as THREE from 'three';
import { INK, tm, toonMat, basic, skyDome, glowSprite, ease } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';

/**
 * themesV4.js — Rich cel-shaded 3D environments inspired by:
 *  - farm_pond       ("Cave um buraco, encha de água e tenha uma fazenda de patos")
 *  - lighthouse_room ("A mulher que vivia apagando o farol")
 *  - beach_town      ("NESSA CIDADE TODO DESENHO DE AREIA VIRAVA VERDADE")
 *  - park_v4         (Cozy golden-hour park inspired by @FloraExplica + @EfeitoFeijao)
 * All animations are 100% deterministic pure functions of (t, localT, sceneDur).
 */

export function getV4ThemeDefaults(theme) {
  if (theme === 'farm_pond' || theme === 'diy_cutaway_farm' || theme === 'diy_cutaway_farm_full' || theme === 'viral_cutaway') {
    return {
      sky: '#7cc6ff',
      fogDensity: 0.0055,
      hemiSky: '#fff8e7',
      hemiGround: '#6cc24a',
      hemiInt: 1.15,
      keyColor: '#fff5d6',
      keyInt: 1.95,
      fillColor: '#9cd8ff',
      fillInt: 0.65,
      rimColor: '#ffe07a',
      rimInt: 0.85
    };
  }
  if (theme === 'lighthouse_room') {
    return {
      sky: '#0c1c45',
      fogDensity: 0.009,
      hemiSky: '#5c7ec9',
      hemiGround: '#5c3618',
      hemiInt: 0.85,
      keyColor: '#ffcf78',
      keyInt: 2.1,
      fillColor: '#4a76c9',
      fillInt: 0.7,
      rimColor: '#ffb547',
      rimInt: 1.4
    };
  }
  if (theme === 'beach_town') {
    return {
      sky: '#5cc2ff',
      fogDensity: 0.005,
      hemiSky: '#e8f9ff',
      hemiGround: '#f2d08a',
      hemiInt: 1.2,
      keyColor: '#fff9e0',
      keyInt: 2.0,
      fillColor: '#8ad8ff',
      fillInt: 0.65,
      rimColor: '#ffe58f',
      rimInt: 0.8
    };
  }
  return null;
}

// ===========================================================================
// 1. FARM POND (Fazenda de Patos + Cutaway de Terra + Patos Nadando)
// ===========================================================================
export function buildFarmPondTheme(sb, env) {
  // Vibrant golden-hour sky dome
  sb.backgroundLayer.add(
    skyDome({
      top: '#3f9fff',
      mid: '#9ad6ff',
      bottom: '#fff1d0',
      sunDir: [0.42, 0.42, -1],
      sunColor: '#ffe9a8',
      sunStrength: 0.65
    })
  );

  // Rolling layered hills
  sb.backgroundLayer.add(KIT.hills());

  // Fluffy 3D cel-shaded clouds
  sb.clouds = [];
  for (const [x, y, z, s, seed] of [
    [-6.2, 8.6, -18, 1.35, 1],
    [1.8, 9.8, -21, 1.65, 2],
    [7.4, 8.2, -17, 1.25, 3]
  ]) {
    const cl = KIT.cloud({ scale: s, seed });
    cl.position.set(x, y, z);
    cl.userData.baseX = x;
    cl.userData.speed = 0.08 + s * 0.03;
    sb.backgroundLayer.add(cl);
    sb.clouds.push(cl);
  }

  // Main lush grassy meadow ground (behind the foreground soil cutaway)
  const lawn = tm(new THREE.BoxGeometry(38, 0.3, 24), '#ffffff', {
    map: TEX.grass([10, 7]),
    outline: false,
    pos: [0, -0.15, -9.8]
  });
  sb.floorMesh = lawn;
  sb.midgroundLayer.add(lawn);

  // Foreground cross-section cutaway soil block (signature "Fazenda de Patos" look!)
  const soilDepth = 2.8;
  const soilBlock = tm(new THREE.BoxGeometry(16, soilDepth, 2.6), '#ffffff', {
    map: TEX.soilSection(soilDepth),
    t: 0.035,
    pos: [0, -soilDepth / 2 - 0.02, 2.35]
  });
  sb.foregroundLayer.add(soilBlock);

  // Grass lip overhanging the cutaway edge
  const grassLip = tm(new THREE.BoxGeometry(16.2, 0.16, 0.55), '#55b838', {
    t: 0.025,
    pos: [0, -0.02, 1.25]
  });
  sb.foregroundLayer.add(grassLip);

  // Sparkling Pond carved in the front-center!
  const pondCenter = [0, 0.03, 1.45];
  const waterMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 1.85, 0.16, 32),
    toonMat('#ffffff', { map: TEX.water([2, 2], false), transparent: true, opacity: 0.92 })
  );
  waterMesh.position.set(pondCenter[0], 0.01, pondCenter[2]);
  waterMesh.receiveShadow = true;
  sb.midgroundLayer.add(waterMesh);
  sb.animatedProps.push({ kind: 'water_ripple', mesh: waterMesh, baseY: 0.01 });

  // Stone rim boulders around back arc of the pond
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const rx = Math.cos(a) * 2.15;
    const rz = pondCenter[2] + Math.sin(a) * 1.35;
    const rock = KIT.rock({ size: 0.34 + (i % 3) * 0.05, color: i % 2 ? '#9ca3af' : '#b8c0cc', seed: 20 + i });
    rock.position.set(rx, -0.02, rz);
    sb.midgroundLayer.add(rock);
  }

  // Animated 3D Ducks swimming in the pond!
  const duckDefs = [
    { x: -1.1, z: 1.55, rot: 0.55, mallard: true, phase: 0.2 },
    { x: -0.2, z: 1.75, rot: -0.35, mallard: false, phase: 1.4 },
    { x: 0.85, z: 1.60, rot: -0.7, mallard: false, phase: 2.7 },
    { x: 0.25, z: 1.25, rot: 0.4, mallard: false, phase: 4.1, duckling: true }
  ];
  for (const d of duckDefs) {
    const duck = d.duckling ? KIT.duckling({ scale: 1.0 }) : KIT.duck({ mallard: d.mallard, scale: 0.95 });
    duck.position.set(d.x, 0.05, d.z);
    duck.rotation.y = d.rot;
    sb.midgroundLayer.add(duck);
    sb.animatedProps.push({
      kind: 'duck_swim',
      mesh: duck,
      baseX: d.x,
      baseY: 0.05,
      baseZ: d.z,
      baseRotY: d.rot,
      phase: d.phase
    });
  }

  // Rustic wooden fence behind the characters
  const fence = KIT.fence({ length: 13.5, spacing: 1.35, color: '#a8743f', height: 0.98 });
  fence.position.set(0, 0, -2.35);
  sb.midgroundLayer.add(fence);

  // Cozy Farmhouse (left) + Red Barn Shed (right)
  const house = KIT.farmhouse({ wall: '#f6efe2', band: '#2f6fb3', roof: '#cf482d', scale: 1.05 });
  house.position.set(-3.1, 0, -5.6);
  house.rotation.y = 0.22;
  sb.backgroundLayer.add(house);

  const shed = KIT.shed({ color: '#c43e2f', scale: 1.0 });
  shed.position.set(4.1, 0, -5.2);
  shed.rotation.y = -0.25;
  sb.backgroundLayer.add(shed);

  // Stylized Trees (golden-yellow + lush green + palms)
  const t1 = KIT.tree({ palette: 'yellow', seed: 11, scale: 1.25 });
  t1.position.set(3.2, 0, -3.6);
  sb.backgroundLayer.add(t1);
  sb.animatedProps.push({ kind: 'sway', mesh: t1, baseRotZ: 0, seed: 1.1 });

  const t2 = KIT.tree({ palette: 'green', seed: 14, scale: 1.35 });
  t2.position.set(-5.8, 0, -4.4);
  sb.backgroundLayer.add(t2);
  sb.animatedProps.push({ kind: 'sway', mesh: t2, baseRotZ: 0, seed: 2.3 });

  const palm = KIT.palm({ seed: 19, scale: 0.95, height: 3.1 });
  palm.position.set(0.4, 0, -4.4);
  sb.backgroundLayer.add(palm);

  // Shovel leaning against the fence + red bucket + flowers & grass tufts
  const shovel = KIT.shovel({ scale: 1.0 });
  shovel.position.set(-2.35, 0, -2.05);
  shovel.rotation.z = 0.22;
  sb.midgroundLayer.add(shovel);

  const bucket = KIT.bucket({ color: '#e03b3b', scale: 1.0 });
  bucket.position.set(2.15, 0, -1.65);
  sb.midgroundLayer.add(bucket);

  const flowers = KIT.flowers({ count: 36, w: 9.5, d: 3.4, seed: 7 });
  flowers.position.set(0, 0, -0.9);
  sb.midgroundLayer.add(flowers);

  const tufts = KIT.grassTufts({ count: 22, w: 9.5, d: 2.2, seed: 13 });
  tufts.position.set(0, 0, -1.3);
  sb.midgroundLayer.add(tufts);
}

// ===========================================================================
// 2. LIGHTHOUSE ROOM (Interior do Farol à Noite + Lente Fresnel + Alavanca)
// ===========================================================================
export function buildLighthouseRoomTheme(sb, env) {
  // Panoramic curved night sea + moon + ships backdrop outside the windows
  const panorama = new THREE.Mesh(
    new THREE.CylinderGeometry(14, 14, 10.5, 48, 1, true, Math.PI * 0.55, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({ map: TEX.nightSea(), side: THREE.BackSide, fog: false })
  );
  panorama.position.set(0, 2.8, 0.5);
  sb.backgroundLayer.add(panorama);

  // Warm wooden plank circular lighthouse floor
  const floor = tm(new THREE.CylinderGeometry(5.2, 5.2, 0.24, 32), '#ffffff', {
    map: TEX.wood('#b97738', [3, 3], 'lh_floor'),
    t: 0.03,
    pos: [0, -0.12, 0]
  });
  sb.floorMesh = floor;
  sb.midgroundLayer.add(floor);

  // Braided colorful rug in center
  const rug = KIT.rug({ radius: 1.85 });
  rug.position.set(0.2, 0.01, 0.6);
  sb.midgroundLayer.add(rug);

  // Curved lower wainscoting wall + window mullions around back half
  const wallArc = tm(
    new THREE.CylinderGeometry(4.65, 4.65, 1.35, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    '#ffffff',
    { map: TEX.wood('#6b4122', [4, 1], 'lh_wall'), t: 0.03, pos: [0, 0.68, 0], side: THREE.DoubleSide }
  );
  sb.midgroundLayer.add(wallArc);

  // Brass handrail + tall dark window pillars
  const rail = tm(new THREE.TorusGeometry(4.55, 0.055, 8, 36, Math.PI * 0.78), '#d4a23e', {
    t: 0.018,
    pos: [0, 1.38, 0],
    rot: [Math.PI / 2, 0, Math.PI * 0.61]
  });
  sb.midgroundLayer.add(rail);

  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.64 + (i / 5) * Math.PI * 0.72;
    const px = Math.sin(a) * 4.62;
    const pz = Math.cos(a) * 4.62;
    const mullion = tm(new THREE.CylinderGeometry(0.08, 0.09, 5.2, 8), '#263242', {
      t: 0.022,
      pos: [px, 2.6, pz]
    });
    sb.midgroundLayer.add(mullion);
  }

  // Domed radial wooden ceiling canopy
  const ceiling = tm(new THREE.ConeGeometry(5.1, 1.5, 16, 1, true), '#ffffff', {
    map: TEX.wood('#8f5425', [4, 2], 'lh_ceil'),
    outline: false,
    pos: [0, 5.6, 0],
    side: THREE.BackSide
  });
  sb.backgroundLayer.add(ceiling);

  // Giant glowing Fresnel Lighthouse Lamp (left-center)
  const lamp = KIT.lighthouseLamp({ scale: 1.18, on: true });
  lamp.position.set(-1.55, 0, -1.25);
  sb.midgroundLayer.add(lamp);

  // Warm point light inside the lamp
  const lampLight = new THREE.PointLight('#ffbd4a', 3.2, 12, 1.5);
  lampLight.position.set(-1.55, 2.1, -1.0);
  sb.lightsGroup.add(lampLight);

  // Volumetric sweeping light beam cone!
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffe294',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.75, 9.5, 20, 1, true), beamMat);
  beam.rotation.z = -Math.PI / 2;
  beam.position.set(4.5, 0, 0);
  const beamPivot = new THREE.Group();
  beamPivot.position.set(-1.55, 2.05, -1.25);
  beamPivot.add(beam);
  sb.midgroundLayer.add(beamPivot);
  sb.animatedProps.push({
    kind: 'lighthouse_beam',
    pivot: beamPivot,
    lampLight,
    glow: lamp.userData.glow,
    lampOffAt: env.lampOffAt ?? null
  });

  // Heavy ON/OFF Lever next to the lamp
  const lever = KIT.lever({ scale: 1.05 });
  lever.position.set(-0.62, 0, -0.35);
  lever.rotation.y = 0.25;
  sb.midgroundLayer.add(lever);
  sb.animatedProps.push({ kind: 'lever_pull', arm: lever.userData.arm, triggerAt: env.lampOffAt ?? 2.2 });

  // Brass Wall Clock + "9:00 OFF" schedule sign
  const clock = KIT.clock({ hour: 9, minute: 0, post: false, scale: 1.25 });
  clock.position.set(1.55, 3.05, -2.6);
  clock.rotation.y = -0.25;
  sb.midgroundLayer.add(clock);

  const sched = KIT.sign({
    text: '9:00 OFF',
    sub: '1 - 2 - 3 ON',
    w: 1.35,
    h: 0.78,
    bg: '#f7f0dc',
    fg: '#1e3a8a',
    post: false,
    scale: 0.95
  });
  sched.position.set(1.55, 1.92, -2.55);
  sched.rotation.y = -0.25;
  sb.midgroundLayer.add(sched);

  // Wooden stool + steaming coffee mug + lifebuoy + barrel
  const stool = KIT.stool({ scale: 1.0 });
  stool.position.set(1.65, 0, -0.55);
  sb.midgroundLayer.add(stool);

  const mug = KIT.mug({ color: '#2f6fb3', scale: 1.15, steam: true });
  mug.position.set(1.65, 0.66, -0.55);
  sb.midgroundLayer.add(mug);

  const barrel = KIT.barrel({ scale: 0.95 });
  barrel.position.set(-2.5, 0, -0.2);
  sb.midgroundLayer.add(barrel);

  const buoy = KIT.lifebuoy({ scale: 0.95 });
  buoy.position.set(2.55, 1.15, -1.65);
  buoy.rotation.y = -0.45;
  sb.midgroundLayer.add(buoy);
}

// ===========================================================================
// 3. BEACH TOWN (Praia + Calçadão Copacabana + Desenho na Areia + Cidade)
// ===========================================================================
export function buildBeachTownTheme(sb, env) {
  sb.backgroundLayer.add(
    skyDome({
      top: '#2e98ff',
      mid: '#7fd2ff',
      bottom: '#dff5ff',
      sunDir: [-0.35, 0.55, -1],
      sunColor: '#fff6c7',
      sunStrength: 0.6
    })
  );

  sb.clouds = [];
  for (const [x, y, z, s, seed] of [
    [-5.8, 8.8, -19, 1.4, 10],
    [2.4, 9.6, -22, 1.6, 11],
    [7.2, 8.3, -18, 1.2, 12]
  ]) {
    const cl = KIT.cloud({ scale: s, seed });
    cl.position.set(x, y, z);
    cl.userData.baseX = x;
    cl.userData.speed = 0.09 + s * 0.025;
    sb.backgroundLayer.add(cl);
    sb.clouds.push(cl);
  }

  // Golden Beach Sand
  const sand = tm(new THREE.BoxGeometry(38, 0.3, 18), '#ffffff', {
    map: TEX.sand([7, 4]),
    outline: false,
    pos: [0, -0.15, -2.5]
  });
  sb.floorMesh = sand;
  sb.midgroundLayer.add(sand);

  // Iconic Copacabana Wave Boardwalk strip in foreground
  const boardwalk = tm(new THREE.BoxGeometry(36, 0.14, 3.2), '#ffffff', {
    map: TEX.copacabana([7, 1]),
    t: 0.025,
    pos: [0, -0.02, 3.4]
  });
  sb.foregroundLayer.add(boardwalk);

  // Animated Turquoise Ocean behind the sand
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 26),
    toonMat('#ffffff', { map: TEX.water([8, 4], false) })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.06, -21);
  sb.backgroundLayer.add(ocean);
  sb.animatedProps.push({ kind: 'water_ripple', mesh: ocean, baseY: -0.06 });

  // White surf foam line
  const foam = tm(new THREE.BoxGeometry(44, 0.06, 0.85), '#f0fbff', {
    outline: false,
    pos: [0, -0.02, -8.5]
  });
  sb.backgroundLayer.add(foam);
  sb.animatedProps.push({ kind: 'foam_wave', mesh: foam, baseZ: -8.5 });

  // Distant Sailboat & Lighthouse
  const boat = KIT.boat({ color: '#e8452c', scale: 1.15 });
  boat.position.set(4.5, -0.05, -15.5);
  boat.rotation.y = -0.6;
  sb.backgroundLayer.add(boat);
  sb.animatedProps.push({ kind: 'duck_swim', mesh: boat, baseX: 4.5, baseY: -0.05, baseZ: -15.5, baseRotY: -0.6, phase: 0.8 });

  // Colorful Coastal Buildings along the left background
  const townColors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'];
  for (let i = 0; i < 5; i++) {
    const b = KIT.building({
      color: townColors[i],
      w: 2.6,
      h: 4.2 + (i % 3) * 1.4,
      d: 2.2,
      floors: 3 + (i % 2)
    });
    b.position.set(-8.2 + i * 2.9, 0, -9.8);
    sb.backgroundLayer.add(b);
  }

  // Lifeguard Tower (right)
  const tower = KIT.lifeguardTower({ scale: 1.05 });
  tower.position.set(3.4, 0, -4.6);
  tower.rotation.y = -0.35;
  sb.midgroundLayer.add(tower);

  // Swaying Palm Trees + Beach Umbrellas + Towels
  for (const [x, z, sc, sd] of [[-3.8, -3.2, 1.05, 1], [4.8, -2.5, 0.95, 2], [-5.2, -6.5, 1.15, 3]]) {
    const palm = KIT.palm({ seed: sd, scale: sc, height: 3.4 });
    palm.position.set(x, 0, z);
    sb.midgroundLayer.add(palm);
  }

  const umb1 = KIT.umbrella({ colors: ['#e8452c', '#ffffff'], scale: 0.95 });
  umb1.position.set(-2.4, 0, -2.2);
  umb1.rotation.z = 0.14;
  sb.midgroundLayer.add(umb1);

  const tow1 = KIT.towel({ colors: ['#3b82f6', '#ffffff'] });
  tow1.position.set(-2.0, 0, -1.6);
  tow1.rotation.y = 0.25;
  sb.midgroundLayer.add(tow1);

  const umb2 = KIT.umbrella({ colors: ['#f59e0b', '#ffffff'], scale: 0.9 });
  umb2.position.set(2.5, 0, -2.6);
  umb2.rotation.z = -0.12;
  sb.midgroundLayer.add(umb2);

  // Optional glowing Sand Drawing on the beach (e.g. star/crown)
  if (env.sandDrawing !== false) {
    const ring = tm(new THREE.TorusGeometry(0.95, 0.055, 8, 28), '#c78c3c', {
      t: 0.014,
      pos: [0, 0.02, 1.2],
      rot: [Math.PI / 2, 0, 0]
    });
    sb.midgroundLayer.add(ring);
  }
}

// ===========================================================================
// 4. DETERMINISTIC UPDATE FOR V4 ANIMATED PROPS
// ===========================================================================
export function updateV4AnimatedProps(animatedProps, t, localT, sceneDur) {
  for (const anim of animatedProps) {
    if (anim.kind === 'water_ripple') {
      anim.mesh.position.y = anim.baseY + Math.sin(t * 2.8) * 0.025;
      if (anim.mesh.material?.map) {
        anim.mesh.material.map.offset.x = (t * 0.06) % 1;
        anim.mesh.material.map.offset.y = Math.sin(t * 0.9) * 0.04;
      }
    } else if (anim.kind === 'foam_wave') {
      anim.mesh.position.z = anim.baseZ + Math.sin(t * 2.2) * 0.45;
    } else if (anim.kind === 'duck_swim') {
      const ph = t * 2.4 + anim.phase;
      anim.mesh.position.x = anim.baseX + Math.sin(ph * 0.55) * 0.35;
      anim.mesh.position.y = anim.baseY + Math.sin(ph * 1.5) * 0.03;
      anim.mesh.position.z = anim.baseZ + Math.cos(ph * 0.45) * 0.14;
      anim.mesh.rotation.z = Math.sin(ph * 1.3) * 0.06;
      anim.mesh.rotation.y = anim.baseRotY + Math.cos(ph * 0.55) * 0.25;
      if (anim.mesh.userData?.head) {
        anim.mesh.userData.head.rotation.x = Math.sin(ph * 1.9) * 0.12;
      }
    } else if (anim.kind === 'lighthouse_beam') {
      const isOff = anim.lampOffAt != null && localT >= anim.lampOffAt && localT < anim.lampOffAt + 1.8;
      anim.pivot.visible = !isOff;
      anim.pivot.rotation.y = -0.35 + Math.sin(t * 0.9) * 0.55;
      if (anim.lampLight) anim.lampLight.intensity = isOff ? 0.25 : 3.2 + Math.sin(t * 6) * 0.2;
      if (anim.glow) anim.glow.material.opacity = isOff ? 0.05 : 0.92;
    } else if (anim.kind === 'lever_pull') {
      if (anim.arm) {
        const k = ease.smooth(anim.triggerAt - 0.35, anim.triggerAt + 0.15, localT);
        anim.arm.rotation.z = -0.55 + k * 1.1;
      }
    } else if (anim.kind === 'kit_prop') {
      const appearAt = anim.appearAt ?? 0;
      if (localT < appearAt) {
        anim.mesh.visible = false;
        continue;
      }
      anim.mesh.visible = true;
      const pop = ease.outBack(Math.min(1, (localT - appearAt) / 0.35), 1.6);
      const s = (anim.baseScale || 1) * pop;
      anim.mesh.scale.setScalar(s);
      if (anim.anim === 'bob' || anim.anim === 'float') {
        anim.mesh.position.y = anim.baseY + Math.sin(t * 3.4 + anim.seed) * 0.09;
      } else if (anim.anim === 'spin') {
        anim.mesh.rotation.y = anim.baseRotY + t * 2.2;
      } else if (anim.anim === 'sway') {
        anim.mesh.rotation.z = Math.sin(t * 2.6 + anim.seed) * 0.09;
      } else if (anim.anim === 'pulse') {
        anim.mesh.scale.setScalar(s * (1 + Math.sin(t * 6 + anim.seed) * 0.08));
      }
    }
  }
}
