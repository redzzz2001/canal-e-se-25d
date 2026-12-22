import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK, tm, toonMat, basic, skyDome, ease, lerp } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';
import { buildBeanFarmer, buildDiyCutawayFarmTheme } from './diyCutawayFarm.js';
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
  buildEggBasket
} from './duckFarmProps.js';

/**
 * diyCutawayFarmFull.js — Complete 70-second, 12-chapter episode replicating
 * EVERY visual beat of "Cave um buraco, encha de água e tenha uma fazenda de patos 🦆.mp4"
 * using our Feijãozinho 3D engine!
 */

export function buildDiyCutawayFarmFullTheme(sb, env = {}) {
  // Reuse the audited, bug-free cutaway farm base (soil, U-basin, water, stones, ducks, biofilter, Feijãozinho)
  buildDiyCutawayFarmTheme(sb, env);

  // Grab the base state registered by buildDiyCutawayFarmTheme and upgrade its kind to 'diy_cutaway_farm_full'
  const base = sb.animatedProps.find((a) => a.kind === 'diy_cutaway_farm');
  base.kind = 'diy_cutaway_farm_full';

  // --- Night sky backdrop + moon + stars (toggled smoothly during Chapters 8 & 9: 42s -> 54s!) ---
  const nightGroup = new THREE.Group();
  nightGroup.visible = false;
  const nightDome = skyDome({
    top: '#091436',
    mid: '#152c63',
    bottom: '#2a4a8c',
    sunDir: [0.05, 0.55, -1],
    sunColor: '#fff6c4',
    sunStrength: 0.35,
    radius: 88
  });
  const moon = KIT.moon({ scale: 0.95 });
  moon.position.set(0.2, 6.2, -16);
  const stars = KIT.stars({ count: 160, seed: 44, radius: 55 });
  nightGroup.add(nightDome, moon, stars);
  sb.backgroundLayer.add(nightGroup);

  // --- Chapter 4: Wooden Ramp on right edge of pond ---
  const ramp = buildWoodRamp();
  ramp.position.set(1.75, 0.12, 0.35);
  ramp.visible = false;
  sb.midgroundLayer.add(ramp);

  // --- Chapter 5: Submerged Pump (inside pond cutaway!) + Bill R$312 + Solar Panel + Battery ---
  const pump = buildSubmergedPump();
  pump.position.set(0.15, -0.92, 0.96);
  pump.scale.setScalar(0.85);
  pump.visible = false;
  sb.midgroundLayer.add(pump);

  const billSign = buildElectricBillSign();
  billSign.position.set(0.05, 0, -0.55);
  billSign.visible = false;
  sb.midgroundLayer.add(billSign);

  const solarPanel = buildSolarPanel();
  solarPanel.position.set(-1.35, 0, -1.65);
  solarPanel.scale.setScalar(0.95);
  solarPanel.visible = false;
  sb.midgroundLayer.add(solarPanel);

  const battery = buildBattery();
  battery.position.set(1.22, 0, -0.78);
  battery.scale.setScalar(0.92);
  battery.visible = false;
  sb.midgroundLayer.add(battery);

  // --- Chapter 6: 4 Pink Tilapia Fish swimming inside the blue cutaway water! ---
  const fishList = [];
  const fishSpecs = [
    { x: -0.95, y: -0.52, dir: 1, col: '#f48fb1', phase: 0.0 },
    { x: 0.35, y: -0.68, dir: -1, col: '#f06292', phase: 1.7 },
    { x: -0.25, y: -0.44, dir: 1, col: '#ff8a80', phase: 3.1 },
    { x: 0.85, y: -0.56, dir: -1, col: '#f48fb1', phase: 4.5 }
  ];
  for (const fs of fishSpecs) {
    const f = buildFish(fs.col, 0.92);
    f.position.set(fs.x, fs.y, 1.05);
    f.visible = false;
    sb.midgroundLayer.add(f);
    fishList.push({ mesh: f, ...fs });
  }

  // --- Chapter 7: Red Duck Coop + Nest + Gutter + Underground 250L Cistern ---
  const coop = buildDuckCoop();
  coop.position.set(-0.25, 0, -1.45);
  coop.scale.setScalar(0.95);
  coop.visible = false;
  sb.midgroundLayer.add(coop);

  const cistern = buildCistern();
  cistern.position.set(0.0, -1.78, 1.32);
  cistern.scale.setScalar(0.95);
  cistern.visible = false;
  sb.foregroundLayer.add(cistern);

  // --- Chapter 8: Glowing Incubator on table ---
  const incubator = buildIncubator();
  incubator.position.set(-0.15, 0, -0.75);
  incubator.scale.setScalar(0.92);
  incubator.visible = false;
  sb.midgroundLayer.add(incubator);

  // --- Chapter 9: Orange Fox + L-shaped Wire Mesh Fence ---
  const fox = buildFox();
  fox.position.set(1.25, 0, -0.55);
  fox.scale.setScalar(0.92);
  fox.visible = false;
  sb.midgroundLayer.add(fox);

  const wireFence = buildWireFenceL();
  wireFence.position.set(-0.05, 0, -0.55);
  wireFence.visible = false;
  sb.midgroundLayer.add(wireFence);

  // --- Chapter 10: 4 Cute Yellow Ducklings marching in a line! ---
  const ducklings = [];
  for (let i = 0; i < 4; i++) {
    const dl = KIT.duckling({ scale: 0.95 });
    dl.visible = false;
    sb.midgroundLayer.add(dl);
    ducklings.push(dl);
  }

  // --- Chapter 11: Tall Corn Stalks + Round Wooden Duckweed Tub ---
  const corn = buildCornStalks();
  corn.position.set(1.38, 0, -1.35);
  corn.scale.setScalar(0.95);
  corn.visible = false;
  sb.midgroundLayer.add(corn);

  const tub = buildDuckweedTub();
  tub.position.set(-1.18, 0, -0.58);
  tub.scale.setScalar(0.92);
  tub.visible = false;
  sb.midgroundLayer.add(tub);

  // --- Chapter 12: Egg Basket held in Feijãozinho's hands! ---
  const basket = buildEggBasket();
  basket.position.set(0, -0.15, 0.34);
  basket.visible = false;
  base.farmer.body.add(basket);

  // Attach all new props onto the controller state
  Object.assign(base, {
    nightGroup,
    ramp,
    pump,
    billSign,
    solarPanel,
    battery,
    fishList,
    coop,
    cistern,
    incubator,
    fox,
    wireFence,
    ducklings,
    corn,
    tub,
    basket,
    sbLights: sb.lightsGroup
  });
}

// ===========================================================================
// COMPLETE 70-SECOND DETERMINISTIC TIMELINE (ALL 12 CHAPTERS!)
//   0.0 –  5.5s : Cap 1 — Cavar buraco + encher de água + título
//   5.5 – 10.0s : Cap 2 — Água seca -> barro rachado + minhoca bebendo
//  10.0 – 16.0s : Cap 3 — Lona grossa + pedras + mangueira + check verde
//  16.0 – 22.0s : Cap 4 — Patos voando + rampinha de madeira + contador
//  22.0 – 31.0s : Cap 5 — Água verde (COCÔ x 97) -> Biofiltro + Bomba + R$312 -> Solar R$0
//  31.0 – 36.0s : Cap 6 — Tilápias nadando no lago
//  36.0 – 42.0s : Cap 7 — Abrigo vermelho + ovos azuis + calha + Cisterna 250 L
//  42.0 – 48.0s : Cap 8 — Noite: Chocadeira + Bateria solar
//  48.0 – 54.0s : Cap 9 — Noite: Raposa tenta cavar + Tela dobrada em L barra!
//  54.0 – 59.0s : Cap 10 — Amanhece! 28 dias depois -> patinhos amarelos nascem!
//  59.0 – 65.0s : Cap 11 — Milho irrigado + Tina de lentilha d'água!
//  65.0 – 70.0s : Cap 12 — Grande final: Sistema completo + Cesta cheia de ovos!
// ===========================================================================
export function updateDiyCutawayFarmFull(st, t) {
  const f = st.farmer;

  // --- 1. Hole digging (0.2s -> 2.4s) ---
  const digProg = ease.smooth(0.25, 2.35, t);
  st.soilPlug.visible = digProg < 0.99;
  st.rimTube.visible = digProg > 0.08;
  if (st.soilPlug.visible) {
    const rem = Math.max(0.001, 1 - digProg);
    st.soilPlug.scale.set(1, rem, 1);
    st.soilPlug.position.y = -st.holeRy * (1 - rem);
  }
  st.topGrassLeft.visible = digProg < 0.96;
  st.topGrassRight.visible = digProg < 0.96;
  if (st.topGrassLeft.visible) {
    const s = Math.max(0.01, 1 - digProg);
    st.topGrassLeft.scale.set(s, 1, 1);
    st.topGrassLeft.position.x = -st.holeRx + (st.holeRx * 0.5) * s;
    st.topGrassRight.scale.set(s, 1, 1);
    st.topGrassRight.position.x = st.holeRx - (st.holeRx * 0.5) * s;
  }

  const isDigging = t >= 0.2 && t <= 2.45;
  for (let i = 0; i < st.clods.length; i++) {
    const cl = st.clods[i];
    cl.visible = isDigging;
    if (isDigging) {
      const ph = (t * 1.75 + i * 0.17) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      cl.position.set(
        side * (0.25 + ph * 1.85 + (i % 3) * 0.14),
        -0.25 + Math.sin(ph * Math.PI) * 1.75,
        0.55 + Math.sin(i * 2) * 0.25
      );
      cl.rotation.set(t * 6 + i, t * 5, i);
    }
  }

  // --- 2. Cracked mud (5.8s -> 10.2s) -> Black tarp liner (10.1s+) ---
  const tarpPop = ease.outBack(Math.min(1, Math.max(0, (t - 10.1) / 0.55)), 1.15);
  st.crackedBowl.visible = t >= 5.7 && tarpPop < 0.98;
  st.tarpBowl.visible = t >= 10.1;
  if (st.tarpBowl.visible) {
    st.tarpBowl.scale.set(st.holeRx * 1.005 * tarpPop, st.holeRy * 1.005 * tarpPop, 1.56 * tarpPop);
  }

  // --- 3. Water level & clean/dirty color ---
  let waterLevel = 0;
  if (t >= 2.4 && t < 5.5) {
    waterLevel = ease.outCubic(Math.min(1, (t - 2.4) / 1.1));
  } else if (t >= 5.5 && t < 6.8) {
    waterLevel = 1 - ease.inOutCubic((t - 5.5) / 1.15);
  } else if (t >= 12.2) {
    waterLevel = ease.outCubic(Math.min(1, (t - 12.2) / 1.8));
  }

  st.waterGrp.visible = waterLevel > 0.02;
  if (st.waterGrp.visible) {
    st.waterGrp.scale.set(1, Math.max(0.02, waterLevel), 1);
    st.waterGrp.position.y = -st.holeRy * (1 - waterLevel) + Math.sin(t * 3.5) * 0.015;
    const dirtyK = t < 22.0 ? 0 : t < 25.0 ? ease.smooth(22.0, 23.6, t) : 1 - ease.smooth(25.2, 26.8, t);
    st.waterFrontMat.color.set('#4cb5ec').lerp(new THREE.Color('#6a9934'), dirtyK);
    st.waterTopMat.color.set('#70d0ff').lerp(new THREE.Color('#7eb338'), dirtyK);
    if (st.waterTopMat.map) st.waterTopMat.map.offset.x = (t * 0.08) % 1;
  }

  // --- 4. Rim stones (11.2s+) + Hose jet (12.1s -> 14.3s) + Checkmark (14.1s -> 15.6s) ---
  for (let i = 0; i < st.rimStones.length; i++) {
    const start = 11.2 + i * 0.08;
    const stone = st.rimStones[i];
    stone.visible = t >= start;
    if (stone.visible) stone.scale.setScalar(ease.outBack(Math.min(1, (t - start) / 0.25), 1.6));
  }

  const isSpraying = t >= 12.1 && t <= 14.3;
  st.waterJet.visible = isSpraying;
  if (isSpraying) st.waterJet.scale.y = 0.94 + Math.sin(t * 18) * 0.06;

  st.checkGrp.visible = t >= 14.1 && t <= 15.7;
  if (st.checkGrp.visible) {
    st.checkGrp.scale.setScalar(ease.outBack(Math.min(1, (t - 14.1) / 0.3), 1.8));
    st.checkGrp.position.y = 1.08 + Math.sin(t * 6) * 0.05;
  }

  // --- 5. Worm (hidden during cistern chapter 37s..42s so it doesn't collide with 250L cistern) ---
  st.worm.visible = !(t >= 37.2 && t <= 42.2);
  if (st.worm.visible) {
    st.worm.position.x = -0.22 + Math.sin(t * 2.2) * 0.14;
    st.worm.rotation.z = Math.sin(t * 3.6) * 0.06;
  }

  // --- 6. Ducks flying in (16.2s+) + Wood ramp (19.0s+) ---
  st.ramp.visible = t >= 19.0 && !(t >= 48.0 && t <= 54.0);
  if (st.ramp.visible) {
    st.ramp.scale.setScalar(ease.outBack(Math.min(1, (t - 19.0) / 0.35), 1.4));
  }

  for (let i = 0; i < st.ducks.length; i++) {
    const d = st.ducks[i];
    const arrive = 16.2 + i * 0.45;
    if (t < arrive) {
      d.mesh.visible = false;
      continue;
    }
    d.mesh.visible = true;
    const fProg = Math.min(1, (t - arrive) / 0.85);
    if (fProg < 1) {
      const k = ease.outCubic(fProg);
      d.mesh.position.set(
        lerp(d.startX, d.endX, k),
        lerp(d.startY, -0.04, k) + Math.sin(fProg * Math.PI) * 0.4,
        lerp(-1.2, d.endZ, k)
      );
      d.mesh.rotation.y = d.endX > d.startX ? 1.1 : -1.1;
      const flap = Math.sin(t * 26 + i) * 0.85;
      d.mesh.userData.wingL.visible = true;
      d.mesh.userData.wingR.visible = true;
      d.mesh.userData.wingL.rotation.z = flap;
      d.mesh.userData.wingR.rotation.z = -flap;
    } else {
      d.mesh.userData.wingL.visible = false;
      d.mesh.userData.wingR.visible = false;
      const sw = t * 2.2 + i * 1.4;
      d.mesh.position.set(
        d.endX + Math.sin(sw * 0.55) * 0.24,
        -0.05 + Math.sin(sw * 1.6) * 0.03,
        d.endZ + Math.cos(sw * 0.45) * 0.08
      );
      d.mesh.rotation.y = d.rot + Math.cos(sw * 0.55) * 0.25;
      d.mesh.rotation.z = Math.sin(sw * 1.3) * 0.06;
    }
  }

  // --- 7. Chapter 5: Biofilter (24.8s -> 36.2s and 65s+), Pump (25.5s+), Bill R$312 (27.2s -> 29.2s), Solar (29.0s+) ---
  const showBio = (t >= 24.8 && t < 36.2) || t >= 65.0;
  st.biofilter.visible = showBio;
  if (showBio && t < 25.5) {
    const bp = ease.outCubic(Math.min(1, (t - 24.8) / 0.45));
    st.biofilter.position.y = (1 - bp) * 2.5;
  } else if (showBio) {
    st.biofilter.position.y = 0;
  }

  st.pump.visible = t >= 25.5;
  if (st.pump.visible) {
    const pp = ease.outBack(Math.min(1, (t - 25.5) / 0.35), 1.4);
    st.pump.scale.setScalar(0.85 * pp);
  }

  st.billSign.visible = t >= 27.2 && t < 29.1;
  if (st.billSign.visible) {
    st.billSign.scale.setScalar(ease.outBack(Math.min(1, (t - 27.2) / 0.3), 1.5));
  }

  st.solarPanel.visible = t >= 29.0 && !(t >= 36.2 && t < 42.0);
  if (st.solarPanel.visible) {
    st.solarPanel.scale.setScalar(0.95 * ease.outBack(Math.min(1, (t - 29.0) / 0.35), 1.4));
  }

  // --- 8. Chapter 6: Tilapia Fish swimming underwater (31.2s+) ---
  for (const fs of st.fishList) {
    fs.mesh.visible = t >= 31.2;
    if (fs.mesh.visible) {
      const sw = t * 1.4 + fs.phase;
      const x = Math.sin(sw) * 1.25 * fs.dir;
      fs.mesh.position.set(x, fs.y + Math.cos(sw * 2.0) * 0.06, 1.05);
      fs.mesh.rotation.y = Math.cos(sw) * fs.dir >= 0 ? 0 : Math.PI;
      if (fs.mesh.userData.tail) fs.mesh.userData.tail.rotation.y = Math.sin(t * 14 + fs.phase) * 0.45;
    }
  }

  // --- 9. Chapter 7: Red Duck Coop + Underground 250L Cistern (36.2s -> 42.2s) ---
  st.coop.visible = t >= 36.2 && t < 42.2;
  if (st.coop.visible) {
    const cp = ease.outCubic(Math.min(1, (t - 36.2) / 0.45));
    st.coop.position.y = (1 - cp) * 2.4;
  }
  st.cistern.visible = t >= 37.5 && t < 42.2;
  if (st.cistern.visible) {
    st.cistern.scale.setScalar(0.95 * ease.outBack(Math.min(1, (t - 37.5) / 0.35), 1.3));
  }

  // --- 10. Chapters 8 & 9: NIGHT MODE (42.2s -> 54.0s) ---
  const isNight = t >= 42.2 && t < 54.0;
  st.nightGroup.visible = isNight;
  if (st.sbLights) {
    st.sbLights.children.forEach((l) => {
      if (l.isDirectionalLight) l.intensity = isNight ? 0.85 : 1.75;
      if (l.isHemisphereLight) l.intensity = isNight ? 0.55 : 1.15;
    });
  }

  // Chapter 8: Incubator + Battery (42.2s -> 48.0s)
  st.incubator.visible = t >= 42.2 && t < 48.0;
  if (st.incubator.visible) {
    st.incubator.scale.setScalar(0.92 * ease.outBack(Math.min(1, (t - 42.2) / 0.35), 1.3));
  }
  st.battery.visible = t >= 44.6 && t < 48.0;
  if (st.battery.visible) {
    st.battery.scale.setScalar(0.92 * ease.outBack(Math.min(1, (t - 44.6) / 0.35), 1.5));
  }

  // Chapter 9: Fox + L-shaped Wire Mesh Fence (48.0s -> 54.0s)
  st.wireFence.visible = t >= 48.0 && t < 54.0;
  st.fox.visible = t >= 48.2 && t < 54.0;
  if (st.fox.visible) {
    const fp = ease.outCubic(Math.min(1, (t - 48.2) / 1.1));
    const retreat = t > 51.8 ? ease.inOutCubic(Math.min(1, (t - 51.8) / 1.2)) : 0;
    st.fox.position.x = lerp(2.8, 0.72, fp) + retreat * 2.4;
    st.fox.position.y = Math.abs(Math.sin(t * 12)) * 0.08;
    st.fox.rotation.y = retreat > 0.05 ? Math.PI : 0;
  }

  // --- 11. Chapter 10: Yellow Ducklings marching (54.2s -> 59.0s) ---
  for (let i = 0; i < st.ducklings.length; i++) {
    const dl = st.ducklings[i];
    dl.visible = t >= 54.2 && t < 59.2;
    if (dl.visible) {
      const mp = Math.min(1, (t - 54.2) / 4.2);
      dl.position.set(lerp(-2.2, 0.8, mp) - i * 0.42, Math.abs(Math.sin(t * 11 + i)) * 0.08, -0.58);
      dl.rotation.y = Math.PI / 2;
    }
  }

  // --- 12. Chapter 11 & 12: Corn Stalks (59.0s+) + Duckweed Tub (61.2s+) + Egg Basket (65.2s+) ---
  st.corn.visible = t >= 59.0;
  if (st.corn.visible) {
    const gp = ease.outBack(Math.min(1, (t - 59.0) / 0.7), 1.2);
    st.corn.scale.set(0.95, 0.95 * gp, 0.95);
  }
  st.tub.visible = t >= 61.2 && t < 65.0;
  if (st.tub.visible) {
    st.tub.scale.setScalar(0.92 * ease.outBack(Math.min(1, (t - 61.2) / 0.35), 1.4));
  }
  st.basket.visible = t >= 65.2;

  // --- 13. Feijãozinho Farmer Choreography across all 70 seconds! ---
  f.shovel.visible = t < 2.55;
  f.hoseNozzle.visible = isSpraying;
  f.root.visible = !(t >= 36.2 && t < 42.2) && !(t >= 48.0 && t < 54.0);

  f.legL.hip.rotation.set(0, 0, 0);
  f.legR.hip.rotation.set(0, 0, 0);
  f.legL.knee.rotation.set(0, 0, 0);
  f.legR.knee.rotation.set(0, 0, 0);
  f.armL.sh.rotation.set(0, 0, -0.25);
  f.armR.sh.rotation.set(0, 0, 0.25);
  f.armL.elbow.rotation.set(-0.25, 0, 0);
  f.armR.elbow.rotation.set(-0.25, 0, 0);
  f.body.rotation.set(0, 0, 0);
  f.root.rotation.y = 0.16;
  f.root.position.y = 0;

  let expr = 'happy';

  if (t < 2.5) {
    expr = 'determined';
    const dig = Math.sin(t * 11);
    f.root.position.set(lerp(-0.2, -1.0, ease.smooth(1.8, 2.5, t)), Math.max(0, dig) * 0.1, -0.78);
    f.body.rotation.x = 0.12 + dig * 0.14;
    f.armR.sh.rotation.set(-0.9 + dig * 0.55, 0, 0.35);
    f.armL.sh.rotation.set(-0.6 - dig * 0.3, 0, -0.3);
  } else if (t >= 5.7 && t < 10.0) {
    expr = 'shocked';
    f.root.position.set(-0.98, Math.abs(Math.sin(t * 7)) * 0.05, -0.78);
    f.armL.sh.rotation.set(0, 0, -2.15 + Math.sin(t * 9) * 0.18);
    f.armR.sh.rotation.set(0, 0, 2.15 - Math.sin(t * 9) * 0.18);
  } else if (isSpraying) {
    f.root.position.set(-0.98, 0, -0.78);
    f.root.rotation.y = 0.32;
    f.armR.sh.rotation.set(-1.15, 0, 0.35);
    f.armL.sh.rotation.set(-0.6, 0, -0.2);
  } else if (t >= 16.0 && t < 22.0) {
    f.root.position.set(-0.98, Math.abs(Math.sin(t * 5.8)) * 0.07, -0.78);
    f.armR.sh.rotation.set(0, 0, 2.3 + Math.sin(t * 9) * 0.22);
  } else if (t >= 22.0 && t < 24.6) {
    expr = 'ew';
    const wp = ease.inOutCubic(Math.min(1, (t - 23.4) / 1.1));
    f.root.position.set(lerp(-0.98, 1.02, wp), Math.abs(Math.sin(t * 14)) * (wp > 0 ? 0.08 : 0.02), -0.78);
    f.root.rotation.y = wp > 0 ? 0.55 : 0.15;
    if (wp > 0 && wp < 1) {
      const step = Math.sin(t * 14);
      f.legL.hip.rotation.x = step * 0.65;
      f.legR.hip.rotation.x = -step * 0.65;
    }
    f.armR.sh.rotation.set(-1.1, 0, -0.35);
  } else if (t >= 24.6 && t < 36.2) {
    expr = t >= 27.2 && t < 29.1 ? 'shocked' : 'happy';
    f.root.position.set(1.02, Math.abs(Math.sin(t * 4.5)) * 0.05, -0.78);
    f.root.rotation.y = -0.22;
    if (expr === 'shocked') {
      f.armL.sh.rotation.set(0, 0, -2.1);
      f.armR.sh.rotation.set(0, 0, 2.1);
    } else {
      f.armL.sh.rotation.set(0, 0, -2.0 + Math.sin(t * 6) * 0.15);
    }
  } else if (t >= 42.2 && t < 48.0) {
    // Next to the glowing incubator at night!
    f.root.position.set(-1.12, Math.abs(Math.sin(t * 3.8)) * 0.03, -0.68);
    f.root.rotation.y = 0.35;
    f.armR.sh.rotation.set(-0.7, 0, 0.35);
  } else if (t >= 54.2 && t < 59.0) {
    // Marching proudly ahead of the 4 yellow ducklings!
    const mp = Math.min(1, (t - 54.2) / 4.2);
    const step = Math.sin(t * 11);
    f.root.position.set(lerp(-1.4, 1.35, mp), Math.abs(step) * 0.08, -0.72);
    f.root.rotation.y = 0.72;
    f.legL.hip.rotation.x = step * 0.6;
    f.legR.hip.rotation.x = -step * 0.6;
    f.armL.sh.rotation.x = -step * 0.5;
    f.armR.sh.rotation.x = step * 0.5;
  } else if (t >= 59.0 && t < 65.2) {
    // Center smiling between duckweed tub & tall corn!
    f.root.position.set(0.05, Math.abs(Math.sin(t * 4.2)) * 0.05, -0.78);
    f.root.rotation.y = 0.0;
    f.armL.sh.rotation.set(0, 0, -0.6);
    f.armR.sh.rotation.set(0, 0, 0.6);
  } else if (t >= 65.2) {
    // Grand finale: holding egg basket with both hands!
    f.root.position.set(0.05, Math.abs(Math.sin(t * 5.2)) * 0.08, -0.72);
    f.root.rotation.y = 0.0;
    f.armL.sh.rotation.set(-0.95, 0, -0.15);
    f.armR.sh.rotation.set(-0.95, 0, 0.15);
  } else {
    f.root.position.set(-0.98, Math.abs(Math.sin(t * 3.8)) * 0.04, -0.78);
    f.armL.sh.rotation.set(0, 0, -0.55);
    f.armR.sh.rotation.set(0, 0, 0.55);
  }

  f.headGrp.rotation.z = Math.sin(t * 2.6) * 0.065;
  if (expr !== f.lastExpr) {
    f.lastExpr = expr;
    f.drawFace(expr);
  }
}
