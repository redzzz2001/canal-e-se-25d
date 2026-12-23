import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK, rng, tm, toonMat, basic, canvasTex, skyDome, ease, lerp } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';

/**
 * diyCutawayFarm.js v2 — Polished frame-by-frame!
 * Combines:
 *  - Exact "Fazenda de Patos" 2.5D/3D Cutaway Explainer Diorama
 *  - Iconic Feijãozinho (bean3d @EfeitoFeijao) articulated farmer character
 *  - Zero clipping, zero popping, exact audio-synced visual choreography
 */

// ===========================================================================
// SPECIALIZED PROCEDURAL TEXTURES FOR THE CUTAWAY
// ===========================================================================
function makeCutawaySoilTex() {
  return canvasTex('cutaway_soil_v3', 1024, 1024, (g, w, h) => {
    const r = rng(101);
    g.fillStyle = '#c96b3b';
    g.fillRect(0, 0, w, h);

    for (let i = 0; i < 24; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(165,72,32,0.28)' : 'rgba(224,132,78,0.22)';
      g.beginPath();
      g.ellipse(r() * w, h * 0.12 + r() * h * 0.62, 60 + r() * 140, 22 + r() * 48, (r() - 0.5) * 0.4, 0, Math.PI * 2);
      g.fill();
    }

    // Dark topsoil band + dangling roots
    g.fillStyle = '#6f3b1e';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    g.lineTo(w, h * 0.13);
    for (let x = w; x >= 0; x -= 32) {
      g.lineTo(x, h * 0.12 + Math.sin(x * 0.025) * 14);
    }
    g.closePath();
    g.fill();

    g.strokeStyle = '#9c6844';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = 20 + r() * (w - 40);
      const len = 35 + r() * 65;
      g.beginPath();
      g.moveTo(x, h * 0.08);
      g.quadraticCurveTo(x + (r() - 0.5) * 35, h * 0.08 + len * 0.5, x + (r() - 0.5) * 45, h * 0.08 + len);
      g.stroke();
    }

    // Pebbles embedded in terracotta clay
    for (let i = 0; i < 85; i++) {
      const x = r() * w;
      const y = h * 0.16 + r() * h * 0.56;
      const rx = 7 + r() * 24;
      const ry = rx * (0.55 + r() * 0.35);
      const isGray = r() > 0.84;
      g.fillStyle = isGray ? '#a4aeb8' : r() > 0.45 ? '#e6a373' : '#b2582e';
      g.strokeStyle = 'rgba(72,30,14,0.75)';
      g.lineWidth = 3.5;
      g.beginPath();
      g.ellipse(x, y, rx, ry, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Lower golden sand layer
    const sandY = h * 0.74;
    g.fillStyle = '#efc676';
    g.beginPath();
    g.moveTo(0, sandY);
    for (let x = 0; x <= w; x += 24) g.lineTo(x, sandY + Math.sin(x * 0.012) * 18);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();

    g.strokeStyle = INK;
    g.lineWidth = 8;
    g.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const yy = sandY + Math.sin(x * 0.012) * 18;
      if (x === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();

    // Ammonite fossil + cartoon bone
    const fx = w * 0.24;
    const fy = h * 0.87;
    g.fillStyle = '#f6efe0';
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(fx, fy, 34, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.2) {
      const rad = a * 1.95;
      const px = fx + Math.cos(a) * rad;
      const py = fy + Math.sin(a) * rad;
      if (a === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();

    const bx = w * 0.76;
    const by = h * 0.85;
    g.save();
    g.translate(bx, by);
    g.rotate(-0.18);
    g.fillStyle = '#f8f4ea';
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(-42, -11, 84, 22, 8);
    g.fill();
    g.stroke();
    for (const [ox, oy] of [[-42, -10], [-42, 10], [42, -10], [42, 10]]) {
      g.beginPath();
      g.arc(ox, oy, 13, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();

    const rockY = h * 0.94;
    g.fillStyle = '#7e7d91';
    g.fillRect(0, rockY, w, h - rockY);
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, rockY);
    g.lineTo(w, rockY);
    g.stroke();
  }, { wrap: false });
}

function makeCrackedMudTex() {
  return canvasTex('cracked_mud_v2', 512, 512, (g, w, h) => {
    const r = rng(202);
    g.fillStyle = '#a86b3e';
    g.fillRect(0, 0, w, h);
    const pts = [];
    for (let gy = 0; gy < 6; gy++) {
      for (let gx = 0; gx < 6; gx++) {
        pts.push([(gx + 0.2 + r() * 0.6) * (w / 6), (gy + 0.2 + r() * 0.6) * (h / 6)]);
      }
    }
    g.strokeStyle = '#3b1f0f';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dist = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (dist < 118) {
          g.beginPath();
          g.moveTo(pts[i][0], pts[i][1]);
          g.lineTo((pts[i][0] + pts[j][0]) / 2 + (r() - 0.5) * 14, (pts[i][1] + pts[j][1]) / 2 + (r() - 0.5) * 14);
          g.lineTo(pts[j][0], pts[j][1]);
          g.stroke();
        }
      }
    }
  }, { repeat: [2, 1] });
}

function makeBlackTarpTex() {
  return canvasTex('black_tarp_v2', 512, 512, (g, w, h) => {
    g.fillStyle = '#323842';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = (i / 18) * w;
      const grad = g.createLinearGradient(x, 0, x + 28, 0);
      grad.addColorStop(0, 'rgba(18,21,26,0.68)');
      grad.addColorStop(0.45, 'rgba(92,102,118,0.42)');
      grad.addColorStop(1, 'rgba(18,21,26,0.58)');
      g.fillStyle = grad;
      g.fillRect(x, 0, 28, h);
    }
  }, { repeat: [2, 1] });
}

function makePlaidShirtTex() {
  return canvasTex('bean_farmer_plaid', 256, 256, (g, w, h) => {
    g.fillStyle = '#faf4e6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#dc4a3a';
    for (let i = 0; i < 4; i++) {
      g.fillRect(i * 64, 0, 24, h);
      g.globalAlpha = 0.72;
      g.fillRect(0, i * 64, w, 24);
      g.globalAlpha = 1;
    }
  }, { repeat: [2, 2] });
}

// ===========================================================================
// ICONIC FEIJÃOZINHO (BEAN 3D @EfeitoFeijao) FARMER WITH ARTICULATED LIMBS!
// ===========================================================================
export function buildBeanFarmer() {
  const root = new THREE.Group();
  root.name = 'bean_farmer';
  const inkMat = new THREE.MeshBasicMaterial({ color: INK });
  const denim = '#2f62b5';
  const bootYellow = '#eab308';
  const plaid = makePlaidShirtTex();

  // 1. Articulated 2-segment slender Feijãozinho legs + chunky yellow rain boots
  const mkLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.155, 0.64, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.30, 10), inkMat);
    thigh.position.y = -0.15;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.30;
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), inkMat));
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.28, 10), inkMat);
    shin.position.y = -0.14;
    shin.castShadow = true;
    knee.add(shin);

    // Yellow rain boot
    const cuff = tm(new THREE.CylinderGeometry(0.072, 0.064, 0.17, 12), bootYellow, { t: 0.016, pos: [0, -0.22, 0] });
    const foot = tm(new THREE.SphereGeometry(0.088, 12, 8), bootYellow, { t: 0.018 });
    foot.scale.set(0.95, 0.58, 1.45);
    foot.position.set(0, -0.30, 0.045);
    knee.add(cuff, foot);
    hip.add(knee);
    return { hip, knee };
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);
  root.add(legL.hip, legR.hip);

  // 2. Classic Capsule Bean Torso wearing Plaid Shirt + Blue Denim Overalls!
  const body = new THREE.Group();
  body.position.set(0, 1.02, 0);
  root.add(body);

  const torso = tm(new THREE.CapsuleGeometry(0.28, 0.36, 12, 24), '#ffffff', { map: plaid, t: 0.034 });
  const lowerPants = tm(new THREE.CylinderGeometry(0.292, 0.285, 0.30, 20), denim, { t: 0.025, pos: [0, -0.15, 0] });
  const bottomCap = tm(new THREE.SphereGeometry(0.285, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), denim, { t: 0.024, pos: [0, -0.30, 0] });
  const bib = tm(new RoundedBoxGeometry(0.32, 0.25, 0.11, 2, 0.03), denim, { t: 0.02, pos: [0, 0.06, 0.24] });
  const pocket = tm(new RoundedBoxGeometry(0.16, 0.12, 0.05, 2, 0.02), '#244d91', { t: 0.014, pos: [0, 0.03, 0.295] });
  for (const sx of [-0.11, 0.11]) {
    body.add(tm(new RoundedBoxGeometry(0.058, 0.25, 0.05, 2, 0.015), denim, { t: 0.012, pos: [sx, 0.21, 0.23], rot: [-0.22, 0, 0] }));
    body.add(tm(new THREE.SphereGeometry(0.028, 10, 8), '#f5c518', { t: 0.01, pos: [sx, 0.14, 0.30] }));
  }
  body.add(torso, lowerPants, bottomCap, bib, pocket);

  // 3. Articulated 2-segment Feijãozinho Arms (with cute short plaid sleeve + elbow + mitten hand!)
  const mkArm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.29, 0.16, 0);
    sh.add(tm(new THREE.CylinderGeometry(0.072, 0.064, 0.14, 12), '#ffffff', { map: plaid, t: 0.015, pos: [0, -0.05, 0] }));
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.25, 10), inkMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    sh.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.25;
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), inkMat));
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.030, 0.24, 10), inkMat);
    fore.position.y = -0.12;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.060, 10, 8), inkMat);
    hand.position.y = -0.24;
    const propMount = new THREE.Group();
    propMount.position.set(0, -0.24, 0.04);
    elbow.add(hand, propMount);
    sh.add(elbow);
    return { sh, elbow, propMount };
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);
  body.add(armL.sh, armR.sh);

  // Held tools on right hand (shovel for digging, green hose nozzle for filling!)
  const shovel = KIT.shovel({ scale: 0.78 });
  shovel.position.set(0, -0.42, 0.04);
  armR.propMount.add(shovel);

  const hoseNozzle = new THREE.Group();
  hoseNozzle.add(tm(new THREE.CylinderGeometry(0.042, 0.048, 0.28, 10), '#22c55e', { t: 0.014, rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.12] }));
  hoseNozzle.add(tm(new THREE.CylinderGeometry(0.052, 0.052, 0.06, 10), '#eab308', { t: 0.012, rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.26] }));
  hoseNozzle.visible = false;
  armR.propMount.add(hoseNozzle);

  // 4. Iconic Creamy-White Feijãozinho Spherical Head + Expressive 512x512 Cartoon Face!
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 0.62, 0);
  const head = tm(new THREE.SphereGeometry(0.355, 28, 20), '#fff9f0', { t: 0.032 });
  head.scale.set(1.05, 0.96, 0.98);
  headGrp.add(head);

  const fc = document.createElement('canvas');
  fc.width = 512;
  fc.height = 512;
  const fctx = fc.getContext('2d');
  const ftex = new THREE.CanvasTexture(fc);
  ftex.colorSpace = THREE.SRGBColorSpace;

  const drawFace = (expr = 'happy') => {
    fctx.clearRect(0, 0, 512, 512);
    const lx = 182;
    const rx = 330;
    const ey = 224;
    fctx.lineCap = 'round';
    fctx.lineJoin = 'round';

    // Rosy blush
    fctx.fillStyle = 'rgba(255, 110, 122, 0.36)';
    fctx.beginPath(); fctx.ellipse(lx - 42, ey + 60, 42, 24, 0, 0, Math.PI * 2); fctx.fill();
    fctx.beginPath(); fctx.ellipse(rx + 42, ey + 60, 42, 24, 0, 0, Math.PI * 2); fctx.fill();

    // Eyes (Iconic @EfeitoFeijao expressive eyes!)
    fctx.strokeStyle = INK;
    if (expr === 'happy') {
      fctx.lineWidth = 18;
      for (const ex of [lx, rx]) {
        fctx.beginPath();
        fctx.moveTo(ex - 36, ey + 8);
        fctx.quadraticCurveTo(ex, ey - 34, ex + 36, ey + 8);
        fctx.stroke();
      }
    } else if (expr === 'ew') {
      // Squinting > < eyes!
      fctx.lineWidth = 16;
      fctx.beginPath();
      fctx.moveTo(lx - 26, ey - 22); fctx.lineTo(lx + 24, ey); fctx.lineTo(lx - 26, ey + 22);
      fctx.moveTo(rx + 26, ey - 22); fctx.lineTo(rx - 24, ey); fctx.lineTo(rx + 26, ey + 22);
      fctx.stroke();
    } else {
      const isWide = expr === 'shocked';
      const rX = isWide ? 42 : 34;
      const rY = isWide ? 52 : 42;
      const pR = isWide ? 13 : 18;
      fctx.lineWidth = 13;
      for (const ex of [lx, rx]) {
        fctx.fillStyle = '#ffffff';
        fctx.beginPath(); fctx.ellipse(ex, ey, rX, rY, 0, 0, Math.PI * 2); fctx.fill(); fctx.stroke();
        fctx.fillStyle = INK;
        fctx.beginPath(); fctx.ellipse(ex + 3, ey + 3, pR, pR * 1.15, 0, 0, Math.PI * 2); fctx.fill();
        fctx.fillStyle = '#ffffff';
        fctx.beginPath(); fctx.arc(ex + 9, ey - 7, 7, 0, Math.PI * 2); fctx.fill();
      }
    }

    // Eyebrows
    fctx.strokeStyle = INK;
    fctx.lineWidth = 16;
    if (expr === 'determined') {
      fctx.beginPath();
      fctx.moveTo(lx - 38, ey - 68); fctx.lineTo(lx + 28, ey - 46);
      fctx.moveTo(rx + 38, ey - 68); fctx.lineTo(rx - 28, ey - 46);
      fctx.stroke();
    } else if (expr === 'shocked') {
      for (const ex of [lx, rx]) {
        fctx.beginPath(); fctx.moveTo(ex - 32, ey - 74); fctx.quadraticCurveTo(ex, ey - 94, ex + 32, ey - 74); fctx.stroke();
      }
    } else {
      for (const ex of [lx, rx]) {
        fctx.beginPath(); fctx.moveTo(ex - 30, ey - 58); fctx.quadraticCurveTo(ex, ey - 70, ex + 30, ey - 58); fctx.stroke();
      }
    }

    // Mouth
    const my = 342;
    fctx.lineWidth = 15;
    if (expr === 'shocked') {
      fctx.fillStyle = '#5c1a2e';
      fctx.beginPath(); fctx.ellipse(256, my, 32, 38, 0, 0, Math.PI * 2); fctx.fill(); fctx.stroke();
      fctx.fillStyle = '#ef5350';
      fctx.beginPath(); fctx.ellipse(256, my + 20, 18, 10, 0, 0, Math.PI * 2); fctx.fill();
    } else if (expr === 'ew') {
      fctx.beginPath();
      fctx.moveTo(212, my + 8);
      fctx.quadraticCurveTo(234, my - 12, 256, my + 6);
      fctx.quadraticCurveTo(278, my + 24, 300, my + 4);
      fctx.stroke();
    } else if (expr === 'happy') {
      fctx.fillStyle = '#5c1a2e';
      fctx.beginPath();
      fctx.arc(256, my - 10, 42, 0.06 * Math.PI, 0.94 * Math.PI);
      fctx.closePath();
      fctx.fill();
      fctx.stroke();
      fctx.fillStyle = '#ef5350';
      fctx.beginPath(); fctx.ellipse(256, my + 16, 22, 10, 0, 0, Math.PI * 2); fctx.fill();
    } else {
      fctx.beginPath(); fctx.moveTo(214, my); fctx.quadraticCurveTo(256, my + 26, 298, my); fctx.stroke();
    }
    ftex.needsUpdate = true;
  };
  drawFace('determined');

  const faceGeo = new THREE.SphereGeometry(0.367, 20, 16, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.24, Math.PI * 0.56);
  faceGeo.rotateY(Math.PI / 2);
  const faceMesh = new THREE.Mesh(
    faceGeo,
    new THREE.MeshBasicMaterial({
      map: ftex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    })
  );
  faceMesh.scale.set(1.05, 0.96, 0.98);
  headGrp.add(faceMesh);

  // Woven Straw Hat with blue ribbon!
  const straw = TEX.straw();
  const crown = tm(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 22), '#ffffff', { map: straw, t: 0.025, pos: [0, 0.34, 0] });
  const ribbon = tm(new THREE.CylinderGeometry(0.335, 0.345, 0.06, 22), '#2f6fb3', { t: 0.015, pos: [0, 0.25, 0] });
  const brim = tm(new THREE.CylinderGeometry(0.60, 0.62, 0.04, 28), '#ffffff', { map: straw, t: 0.024, pos: [0, 0.22, 0.02] });
  brim.rotation.x = -0.07;
  headGrp.add(crown, ribbon, brim);

  body.add(headGrp);

  return { root, body, headGrp, legL, legR, armL, armR, shovel, hoseNozzle, drawFace, lastExpr: 'determined' };
}

// ===========================================================================
// CUTE PINK EARTHWORM WITH STRIPED STRAW
// ===========================================================================
function buildCuteWorm() {
  const grp = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const x = -0.58 + i * 0.15;
    const y = Math.sin(i * 0.85) * 0.08;
    const rad = 0.085 - Math.abs(i - 4) * 0.005;
    grp.add(tm(new THREE.SphereGeometry(rad, 12, 10), i % 2 ? '#f48fb1' : '#f078a0', { t: 0.014, pos: [x, y, 0] }));
  }
  for (const oy of [0.055, 0.02]) {
    grp.add(tm(new THREE.SphereGeometry(0.036, 10, 8), '#ffffff', { t: 0.008, pos: [0.50, oy, 0.075] }));
    grp.add(basic(new THREE.SphereGeometry(0.018, 8, 6), INK, { pos: [0.52, oy, 0.105] }));
  }
  const strawTex = canvasTex('straw_candy', 64, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e53935';
    for (let y = 0; y < h; y += 36) g.fillRect(0, y, w, 18);
  });
  const s1 = tm(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 10), '#ffffff', { map: strawTex, t: 0.01, pos: [0.64, 0.04, 0], rot: [0, 0, -1.25] });
  const s2 = tm(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 10), '#ffffff', { map: strawTex, t: 0.01, pos: [0.76, 0.36, 0], rot: [0, 0, -0.1] });
  grp.add(s1, s2);
  return grp;
}

function buildAnimatedDuck(mallard = false, scale = 1.0) {
  const grp = KIT.duck({ mallard, scale });
  const wingGeo = new THREE.SphereGeometry(1, 12, 8);
  const wingCol = mallard ? '#7a5a3a' : '#8a5d34';
  const mkWing = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.18 * scale, 0.24 * scale, 0);
    const w = tm(wingGeo, wingCol, { t: 0.012 });
    w.scale.set(0.32 * scale, 0.04 * scale, 0.18 * scale);
    w.position.set(side * 0.26 * scale, 0, 0);
    piv.add(w);
    return piv;
  };
  const wingL = mkWing(-1);
  const wingR = mkWing(1);
  grp.add(wingL, wingR);
  grp.userData.wingL = wingL;
  grp.userData.wingR = wingR;
  return grp;
}

function buildBiofilter() {
  const grp = new THREE.Group();
  const woodTex = TEX.wood('#c29157', [1, 1], 'bio_wood');
  grp.add(tm(new RoundedBoxGeometry(1.25, 0.88, 0.08, 2, 0.02), '#ffffff', { map: woodTex, t: 0.018, pos: [0, 0.44, -0.32] }));
  for (const sx of [-0.61, 0.61]) {
    grp.add(tm(new RoundedBoxGeometry(0.10, 0.94, 0.68, 2, 0.02), '#ffffff', { map: woodTex, t: 0.018, pos: [sx, 0.47, 0] }));
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 5; i++) {
      const st = tm(new THREE.SphereGeometry(0.12, 10, 8), row === 0 ? '#8c96a6' : '#a8b2c0', { t: 0.014 });
      st.scale.set(1.1, 0.78, 0.95);
      st.position.set(-0.44 + i * 0.22, 0.18 + row * 0.32, 0.04);
      grp.add(st);
    }
  }
  for (let i = 0; i < 6; i++) {
    const leaf = tm(new THREE.ConeGeometry(0.055, 0.50, 6), i % 2 ? '#45a838' : '#65c94d', { t: 0.012 });
    leaf.position.set(-0.32 + i * 0.13, 1.02, 0);
    leaf.rotation.z = (i - 2.5) * 0.14;
    grp.add(leaf);
  }
  // Wooden waterfall spout + cascading blue water pouring into the pond!
  const spout = tm(new RoundedBoxGeometry(0.55, 0.1, 0.22, 2, 0.02), '#a8743f', { t: 0.014, pos: [0.84, 0.56, 0.05], rot: [0, 0, -0.22] });
  const stream = tm(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 10), '#58c7ff', { t: 0.012, pos: [1.14, 0.22, 0.08], rot: [0, 0, 0.25], emissive: '#38bdf8', emissiveIntensity: 0.2 });
  grp.add(spout, stream);
  return grp;
}

// ===========================================================================
// BUILD THE COMPLETE DIY CUTAWAY FARM SCENE (BUG-FREE!)
// ===========================================================================
export function buildDiyCutawayFarmTheme(sb, env = {}) {
  // 1. Sky dome + soft clouds
  sb.backgroundLayer.add(
    skyDome({
      top: '#47a9ff',
      mid: '#9ad6ff',
      bottom: '#def3ff',
      sunDir: [0.35, 0.55, -1],
      sunColor: '#fff6d0',
      sunStrength: 0.45
    })
  );

  sb.clouds = [];
  for (const [x, y, z, s, seed] of [
    [-2.8, 6.2, -14, 1.15, 1],
    [2.6, 6.8, -16, 1.25, 2],
    [-0.2, 7.6, -18, 0.95, 3]
  ]) {
    const cl = KIT.cloud({ scale: s, seed });
    cl.position.set(x, y, z);
    cl.userData.baseX = x;
    cl.userData.speed = 0.07 + s * 0.02;
    sb.backgroundLayer.add(cl);
    sb.clouds.push(cl);
  }

  sb.backgroundLayer.add(KIT.hills());

  // 2. Meadow grass plane stopping cleanly BEHIND the curved pond back rim (z = -0.35 -> zero green notch!)
  const lawn = tm(new THREE.BoxGeometry(28, 0.24, 14), '#ffffff', {
    map: TEX.grass([8, 5]),
    outline: false,
    pos: [0, -0.12, -7.35]
  });
  sb.floorMesh = lawn;
  sb.midgroundLayer.add(lawn);

  for (const sx of [-4.25, 4.25]) {
    const wing = tm(new THREE.BoxGeometry(4.2, 0.24, 1.65), '#ffffff', {
      map: TEX.grass([1.4, 0.6]),
      outline: false,
      pos: [sx, -0.12, 0.44]
    });
    sb.midgroundLayer.add(wing);
  }

  // 3. Background farm props
  const fence = KIT.fence({ length: 14, spacing: 1.45, color: '#a8743f', height: 0.92 });
  fence.position.set(0, 0, -2.55);
  sb.midgroundLayer.add(fence);

  const house = KIT.farmhouse({ wall: '#f8f3e8', band: '#2f6fb3', roof: '#d84a2a', scale: 0.92 });
  house.position.set(-2.35, 0, -4.6);
  sb.backgroundLayer.add(house);

  const palm1 = KIT.palm({ seed: 4, scale: 0.72, height: 2.8 });
  palm1.position.set(-0.35, 0, -3.5);
  sb.backgroundLayer.add(palm1);

  const palm2 = KIT.palm({ seed: 9, scale: 0.62, height: 2.5 });
  palm2.position.set(0.45, 0, -3.7);
  sb.backgroundLayer.add(palm2);

  const yellowTree = KIT.tree({ palette: 'yellow', seed: 12, scale: 1.25 });
  yellowTree.position.set(2.95, 0, -3.1);
  sb.backgroundLayer.add(yellowTree);
  sb.animatedProps.push({ kind: 'sway', mesh: yellowTree, baseRotZ: 0, seed: 0.8 });

  const greenTree = KIT.tree({ palette: 'green', seed: 15, scale: 1.35 });
  greenTree.position.set(-4.8, 0, -4.4);
  sb.backgroundLayer.add(greenTree);

  const flowers = KIT.flowers({ count: 32, w: 7.2, d: 2.0, seed: 6 });
  flowers.position.set(0, 0, -1.4);
  sb.midgroundLayer.add(flowers);

  const tufts = KIT.grassTufts({ count: 24, w: 7.2, d: 1.6, seed: 8 });
  tufts.position.set(0, 0, -1.6);
  sb.midgroundLayer.add(tufts);

  // 4. CARVED U-SHAPED EARTH CUTAWAY WALL
  const holeRx = 2.15;
  const holeRy = 1.12;
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-6.2, 0);
  wallShape.lineTo(-holeRx, 0);
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI + (i / 32) * Math.PI;
    wallShape.lineTo(Math.cos(a) * holeRx, Math.sin(a) * holeRy);
  }
  wallShape.lineTo(6.2, 0);
  wallShape.lineTo(6.2, -3.5);
  wallShape.lineTo(-6.2, -3.5);
  wallShape.closePath();

  const wallGeo = new THREE.ShapeGeometry(wallShape, 24);
  const posAttr = wallGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = (posAttr.getX(i) + 3.6) / 7.2;
    uvArr[i * 2 + 1] = 1 - (-posAttr.getY(i) / 3.5);
  }
  wallGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const soilTex = makeCutawaySoilTex();
  const soilWall = new THREE.Mesh(wallGeo, toonMat('#ffffff', { map: soilTex }));
  soilWall.position.set(0, 0, 1.22);
  soilWall.receiveShadow = true;
  sb.foregroundLayer.add(soilWall);

  // Solid front soil plug covering the U-cutout at t=0 (smoothly lowers/shrinks as farmer digs -> ZERO awkward green block!)
  const plugShape = new THREE.Shape();
  plugShape.moveTo(-holeRx * 1.02, 0);
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI + (i / 32) * Math.PI;
    plugShape.lineTo(Math.cos(a) * holeRx * 1.02, Math.sin(a) * holeRy * 1.02);
  }
  plugShape.closePath();
  const plugGeo = new THREE.ShapeGeometry(plugShape, 24);
  const pPos = plugGeo.attributes.position;
  const pUv = new Float32Array(pPos.count * 2);
  for (let i = 0; i < pPos.count; i++) {
    pUv[i * 2] = (pPos.getX(i) + 3.6) / 7.2;
    pUv[i * 2 + 1] = 1 - (-pPos.getY(i) / 3.5);
  }
  plugGeo.setAttribute('uv', new THREE.BufferAttribute(pUv, 2));
  const soilPlugMat = toonMat('#ffffff', { map: soilTex });
  soilPlugMat.polygonOffset = true;
  soilPlugMat.polygonOffsetFactor = -2;
  soilPlugMat.polygonOffsetUnits = -2;
  const soilPlug = new THREE.Mesh(plugGeo, soilPlugMat);
  soilPlug.position.set(0, 0, 1.24);
  sb.foregroundLayer.add(soilPlug);

  // Intact top grass over the hole at t=0 (smoothly parts open as the hole is dug!)
  const topGrassLeft = tm(new THREE.BoxGeometry(holeRx + 0.1, 0.24, 1.65), '#ffffff', {
    map: TEX.grass([1, 0.6]),
    outline: false,
    pos: [-holeRx / 2, -0.12, 0.44]
  });
  const topGrassRight = tm(new THREE.BoxGeometry(holeRx + 0.1, 0.24, 1.65), '#ffffff', {
    map: TEX.grass([1, 0.6]),
    outline: false,
    pos: [holeRx / 2, -0.12, 0.44]
  });
  sb.midgroundLayer.add(topGrassLeft, topGrassRight);

  // Ink rim curve tracing the U-shaped pond cutaway
  const rimPts = [];
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI + (i / 32) * Math.PI;
    rimPts.push(new THREE.Vector3(Math.cos(a) * holeRx, Math.sin(a) * holeRy, 1.245));
  }
  const rimTube = basic(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), 32, 0.032, 6, false), INK);
  sb.foregroundLayer.add(rimTube);

  for (const [gx, gw] of [[-4.15, 4.0], [4.15, 4.0]]) {
    sb.foregroundLayer.add(tm(new RoundedBoxGeometry(gw, 0.16, 0.35, 2, 0.04), '#55bd38', { t: 0.02, pos: [gx, -0.02, 1.15] }));
  }

  // 5. INSIDE THE CARVED U-BASIN (Flush right behind soilWall at z = 1.20)
  const basinGroup = new THREE.Group();
  basinGroup.position.set(0, 0, 1.20);
  sb.midgroundLayer.add(basinGroup);

  const makeBowl = (color, map = null, radiusScale = 1.0) => {
    const geo = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const m = new THREE.Mesh(geo, toonMat(color, { map, side: THREE.BackSide }));
    m.scale.set(holeRx * radiusScale, holeRy * radiusScale, 1.56 * radiusScale);
    m.receiveShadow = true;
    return m;
  };

  const dirtBowl = makeBowl('#8c4e2a', null, 1.03);
  const crackedBowl = makeBowl('#ffffff', makeCrackedMudTex(), 1.015);
  crackedBowl.visible = false;
  const tarpBowl = makeBowl('#ffffff', makeBlackTarpTex(), 1.005);
  tarpBowl.visible = false;
  basinGroup.add(dirtBowl, crackedBowl, tarpBowl);

  // 6. ANIMATED WATER VOLUME
  const waterGrp = new THREE.Group();
  waterGrp.position.set(0, 0, 1.18);
  sb.midgroundLayer.add(waterGrp);

  const waterFrontShape = new THREE.Shape();
  waterFrontShape.moveTo(-holeRx * 1.01, 0);
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI + (i / 32) * Math.PI;
    waterFrontShape.lineTo(Math.cos(a) * holeRx * 1.01, Math.sin(a) * holeRy * 1.01);
  }
  waterFrontShape.closePath();
  const waterFrontMat = new THREE.MeshBasicMaterial({
    color: '#4cb5ec',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const waterFront = new THREE.Mesh(new THREE.ShapeGeometry(waterFrontShape, 24), waterFrontMat);
  waterFront.position.set(0, -0.02, 0.01);
  waterGrp.add(waterFront);

  const waterTopMat = toonMat('#66ccff', { map: TEX.water([2, 1], false), transparent: true, opacity: 0.96 });
  const waterTop = new THREE.Mesh(new THREE.CircleGeometry(1, 32), waterTopMat);
  waterTop.rotation.x = -Math.PI / 2;
  waterTop.scale.set(holeRx * 1.01, 1.52, 1);
  waterTop.position.set(0, -0.02, -0.02);
  waterGrp.add(waterTop);

  const meniscus = basic(new THREE.BoxGeometry(holeRx * 1.98, 0.036, 0.02), '#dff5ff', { pos: [0, -0.02, 0.02] });
  waterGrp.add(meniscus);

  // 7. RIVER STONES POPPING IN AROUND POND BACK RIM
  const rimStones = [];
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * 0.05 + (i / 10) * Math.PI * 0.90;
    const rx = Math.cos(a) * (holeRx + 0.04);
    const rz = 1.10 - Math.sin(a) * 1.46;
    const st = KIT.rock({ size: 0.25 + (i % 3) * 0.04, color: i % 2 ? '#9ca3af' : '#c2cad4', seed: 50 + i });
    st.position.set(rx, -0.02, rz);
    st.visible = false;
    sb.midgroundLayer.add(st);
    rimStones.push(st);
  }

  // 8. FLYING DIRT CLODS
  const clods = [];
  for (let i = 0; i < 10; i++) {
    const cl = tm(new THREE.IcosahedronGeometry(0.11 + (i % 3) * 0.03, 0), i % 2 ? '#7c4322' : '#9c572e', { t: 0.015 });
    cl.visible = false;
    sb.midgroundLayer.add(cl);
    clods.push(cl);
  }

  // 9. WATER JET STARTING EXACTLY FROM THE GREEN NOZZLE IN FARMER'S RIGHT HAND!
  const jetPts = [
    new THREE.Vector3(-0.62, 1.06, -0.35),
    new THREE.Vector3(-0.22, 1.14, 0.12),
    new THREE.Vector3(0.08, 0.52, 0.55),
    new THREE.Vector3(0.18, -0.10, 0.72)
  ];
  const waterJet = tm(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(jetPts), 18, 0.052, 8, false), '#52c4ff', {
    t: 0.014,
    emissive: '#38bdf8',
    emissiveIntensity: 0.25
  });
  waterJet.visible = false;
  sb.midgroundLayer.add(waterJet);

  // 3D Green Checkmark ✓
  const checkGrp = new THREE.Group();
  checkGrp.position.set(0.75, 1.05, 0.45);
  checkGrp.add(tm(new RoundedBoxGeometry(0.28, 0.12, 0.12, 2, 0.03), '#22c55e', { t: 0.018, pos: [-0.12, -0.06, 0], rot: [0, 0, -0.78] }));
  checkGrp.add(tm(new RoundedBoxGeometry(0.54, 0.12, 0.12, 2, 0.03), '#22c55e', { t: 0.018, pos: [0.14, 0.08, 0], rot: [0, 0, 0.78] }));
  checkGrp.visible = false;
  sb.midgroundLayer.add(checkGrp);

  // 10. CUTE PINK EARTHWORM WITH STRIPED STRAW
  const worm = buildCuteWorm();
  worm.position.set(-0.22, -1.62, 1.28);
  worm.scale.setScalar(1.05);
  sb.foregroundLayer.add(worm);

  // 11. ANIMATED DUCKS (FLY IN FROM SKY & SWIM INSIDE WATER!)
  const ducks = [];
  const duckSpecs = [
    { endX: -1.12, endZ: 0.58, rot: 0.55, mallard: true, arriveAt: 8.5, startX: -3.4, startY: 4.5 },
    { endX: -0.34, endZ: 0.74, rot: -0.35, mallard: false, arriveAt: 8.9, startX: 3.1, startY: 4.8 },
    { endX: 0.42, endZ: 0.64, rot: 0.4, mallard: false, arriveAt: 9.3, startX: -2.4, startY: 5.0 },
    { endX: 1.12, endZ: 0.54, rot: -0.65, mallard: false, arriveAt: 9.7, startX: 3.4, startY: 4.6 }
  ];
  for (const sp of duckSpecs) {
    const d = buildAnimatedDuck(sp.mallard, 0.94);
    d.visible = false;
    sb.midgroundLayer.add(d);
    ducks.push({ mesh: d, ...sp });
  }

  // 12. WOODEN BIOFILTER BOX (placed cleanly inside 9:16 frame at x = -1.12!)
  const biofilter = buildBiofilter();
  biofilter.position.set(-1.12, 0, -0.58);
  biofilter.scale.setScalar(0.86);
  biofilter.visible = false;
  sb.midgroundLayer.add(biofilter);

  // 13. ICONIC FEIJÃOZINHO FARMER!
  const farmer = buildBeanFarmer();
  farmer.root.position.set(-0.25, 0, -0.78);
  farmer.root.scale.setScalar(0.84);
  sb.midgroundLayer.add(farmer.root);

  sb.animatedProps.push({
    kind: 'diy_cutaway_farm',
    farmer,
    soilPlug,
    topGrassLeft,
    topGrassRight,
    rimTube,
    dirtBowl,
    crackedBowl,
    tarpBowl,
    waterGrp,
    waterFrontMat,
    waterTopMat,
    rimStones,
    clods,
    waterJet,
    checkGrp,
    worm,
    ducks,
    biofilter,
    holeRx,
    holeRy
  });
}

// ===========================================================================
// DETERMINISTIC TIMELINE CONTROLLER (EXACT AUDIO-SYNCED 15s CHOREOGRAPHY!)
//   0.0 – 2.2s : Digging the hole (ground opens cleanly + flying dirt clods)
//   2.0 – 3.2s : First water fill ("encher de água") + Title in clean sky
//   3.2 – 5.3s : Water drains into cracked dry clay ("o buraco seca todo!")
//   5.3 – 6.4s : Black tarp liner drops in ("forra com lona grossa")
//   6.3 – 8.3s : Stones pop + green hose fills pond + green check ("e pedras: a água fica!")
//   8.5 – 11.4s: Ducks fly in & swim + "1 2 3 4" ("Aí chegam os patos...")
//  11.4 – 12.3s: Water gets green + farmer walks cleanly to right side!
//  12.2 – 15.0s: Biofilter drops in on left + waterfall cleans water to crystal blue!
// ===========================================================================
export function updateDiyCutawayFarm(st, t) {
  const f = st.farmer;

  // --- 1. Clean ground opening during digging (0.2s -> 1.8s) ---
  const digProg = ease.smooth(0.25, 1.85, t);
  st.soilPlug.visible = digProg < 0.99;
  st.rimTube.visible = digProg > 0.08;
  if (st.soilPlug.visible) {
    // Soil plug smoothly scales down into the bottom of the U-hole as it's carved!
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

  // Flying dirt clods (0.2s -> 1.95s)
  const isDigging = t >= 0.2 && t <= 1.95;
  for (let i = 0; i < st.clods.length; i++) {
    const cl = st.clods[i];
    cl.visible = isDigging;
    if (isDigging) {
      const ph = ((t * 1.75 + i * 0.17) % 1);
      const side = i % 2 === 0 ? -1 : 1;
      cl.position.set(
        side * (0.25 + ph * 1.85 + (i % 3) * 0.14),
        -0.25 + Math.sin(ph * Math.PI) * 1.75,
        0.55 + Math.sin(i * 2) * 0.25
      );
      cl.rotation.set(t * 6 + i, t * 5, i);
    }
  }

  // --- 2. Cracked mud -> Black tarp liner (zero brown flash!) ---
  const tarpPop = ease.outBack(Math.min(1, Math.max(0, (t - 5.35) / 0.50)), 1.15);
  st.crackedBowl.visible = t >= 3.45 && tarpPop < 0.98;
  st.tarpBowl.visible = t >= 5.35;
  if (st.tarpBowl.visible) {
    st.tarpBowl.scale.set(st.holeRx * 1.005 * tarpPop, st.holeRy * 1.005 * tarpPop, 1.56 * tarpPop);
  }

  // --- 3. Water level & color ---
  let waterLevel = 0;
  if (t >= 1.85 && t < 3.2) {
    waterLevel = ease.outCubic((t - 1.85) / 0.9);
  } else if (t >= 3.2 && t < 4.35) {
    waterLevel = 1 - ease.inOutCubic((t - 3.2) / 0.95);
  } else if (t >= 6.55) {
    waterLevel = ease.outCubic(Math.min(1, (t - 6.55) / 1.25));
  }

  st.waterGrp.visible = waterLevel > 0.02;
  if (st.waterGrp.visible) {
    st.waterGrp.scale.set(1, Math.max(0.02, waterLevel), 1);
    st.waterGrp.position.y = -st.holeRy * (1 - waterLevel) + Math.sin(t * 3.5) * 0.015;
    const dirtyK = t < 11.2 ? 0 : t < 12.2 ? ease.smooth(11.2, 12.1, t) : 1 - ease.smooth(12.6, 13.7, t);
    st.waterFrontMat.color.set('#4cb5ec').lerp(new THREE.Color('#6a9934'), dirtyK);
    st.waterTopMat.color.set('#70d0ff').lerp(new THREE.Color('#7eb338'), dirtyK);
    if (st.waterTopMat.map) {
      st.waterTopMat.map.offset.x = (t * 0.08) % 1;
    }
  }

  // --- 4. Rim river stones popping in (6.15s -> 7.0s) ---
  for (let i = 0; i < st.rimStones.length; i++) {
    const start = 6.15 + i * 0.07;
    const stone = st.rimStones[i];
    if (t < start) {
      stone.visible = false;
    } else {
      stone.visible = true;
      stone.scale.setScalar(ease.outBack(Math.min(1, (t - start) / 0.25), 1.6));
    }
  }

  // --- 5. Hose water jet (6.5s -> 7.75s) + Checkmark ✓ (7.6s -> 8.5s) ---
  const isSpraying = t >= 6.5 && t <= 7.75;
  st.waterJet.visible = isSpraying;
  if (isSpraying) {
    st.waterJet.scale.y = 0.94 + Math.sin(t * 18) * 0.06;
  }
  st.checkGrp.visible = t >= 7.55 && t <= 8.55;
  if (st.checkGrp.visible) {
    st.checkGrp.scale.setScalar(ease.outBack(Math.min(1, (t - 7.55) / 0.28), 1.8));
    st.checkGrp.position.y = 1.08 + Math.sin(t * 6) * 0.05;
  }

  // --- 6. Cute pink worm wiggling ---
  st.worm.position.x = -0.22 + Math.sin(t * 2.2) * 0.14;
  st.worm.rotation.z = Math.sin(t * 3.6) * 0.06;
  const wormSip = (t >= 3.2 && t <= 5.3) ? 1 + Math.sin(t * 14) * 0.06 : 1;
  st.worm.scale.set(1.05 * wormSip, 1.05, 1.05);

  // --- 7. Ducks flying in & swimming ---
  for (let i = 0; i < st.ducks.length; i++) {
    const d = st.ducks[i];
    if (t < d.arriveAt) {
      d.mesh.visible = false;
      continue;
    }
    d.mesh.visible = true;
    const fProg = Math.min(1, (t - d.arriveAt) / 0.85);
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
      const sw = t * 2.3 + i * 1.4;
      d.mesh.position.set(
        d.endX + Math.sin(sw * 0.55) * 0.25,
        -0.05 + Math.sin(sw * 1.6) * 0.03,
        d.endZ + Math.cos(sw * 0.45) * 0.08
      );
      d.mesh.rotation.y = d.rot + Math.cos(sw * 0.55) * 0.25;
      d.mesh.rotation.z = Math.sin(sw * 1.3) * 0.06;
    }
  }

  // --- 8. Wooden Biofilter dropping in on left (12.25s+) ---
  if (t >= 12.25) {
    st.biofilter.visible = true;
    const bp = ease.outCubic(Math.min(1, (t - 12.25) / 0.42));
    st.biofilter.position.y = (1 - bp) * 2.6;
  } else {
    st.biofilter.visible = false;
  }

  // --- 9. Feijãozinho Farmer Choreography (ZERO clipping, ZERO teleporting!) ---
  f.shovel.visible = t < 2.05;
  f.hoseNozzle.visible = isSpraying;

  // Reset limbs cleanly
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

  if (t < 2.0) {
    // Digging in center-left, then stepping cleanly to x = -1.02
    expr = 'determined';
    const dig = Math.sin(t * 11);
    const fx = lerp(-0.2, -1.02, ease.smooth(1.4, 2.0, t));
    f.root.position.set(fx, Math.max(0, dig) * 0.10, -0.78);
    f.body.rotation.x = 0.12 + dig * 0.14;
    f.armR.sh.rotation.set(-0.9 + dig * 0.55, 0, 0.35);
    f.armL.sh.rotation.set(-0.6 - dig * 0.3, 0, -0.3);
  } else if (t >= 3.45 && t < 5.3) {
    // Shocked when the pond dries up! Stays well inside left margin (x = -0.98)
    expr = 'shocked';
    f.root.position.set(-0.98, Math.abs(Math.sin(t * 7)) * 0.05, -0.78);
    f.armL.sh.rotation.set(0, 0, -2.15 + Math.sin(t * 9) * 0.18);
    f.armR.sh.rotation.set(0, 0, 2.15 - Math.sin(t * 9) * 0.18);
  } else if (isSpraying) {
    // Holding green hose nozzle cleanly aimed at the pond!
    expr = 'happy';
    f.root.position.set(-0.98, 0, -0.78);
    f.root.rotation.y = 0.32;
    f.armR.sh.rotation.set(-1.15, 0, 0.35);
    f.armR.elbow.rotation.set(-0.2, 0, 0);
    f.armL.sh.rotation.set(-0.6, 0, -0.2);
  } else if (t >= 8.4 && t < 11.2) {
    // Pointing excitedly at flying ducks!
    expr = 'happy';
    f.root.position.set(-0.98, Math.abs(Math.sin(t * 5.8)) * 0.07, -0.78);
    f.armR.sh.rotation.set(0, 0, 2.3 + Math.sin(t * 9) * 0.22);
    f.armL.sh.rotation.set(0, 0, -0.55);
  } else if (t >= 11.2 && t < 12.2) {
    // Ew! Water turns murky green -> farmer walks smoothly to the RIGHT side BEFORE biofilter drops!
    expr = 'ew';
    const wp = ease.inOutCubic((t - 11.2) / 1.0);
    const fx = lerp(-0.98, 1.02, wp);
    const step = Math.sin(t * 14);
    f.root.position.set(fx, Math.abs(step) * 0.09, -0.78);
    f.root.rotation.y = 0.55;
    f.legL.hip.rotation.x = step * 0.65;
    f.legR.hip.rotation.x = -step * 0.65;
    f.legL.knee.rotation.x = Math.max(0, -step) * 0.6;
    f.legR.knee.rotation.x = Math.max(0, step) * 0.6;
    f.armR.sh.rotation.set(-1.1, 0, -0.35);
  } else if (t >= 12.2) {
    // Proudly celebrating on the right side next to the clean biofilter!
    expr = 'happy';
    f.root.position.set(1.02, Math.abs(Math.sin(t * 4.5)) * 0.05, -0.78);
    f.root.rotation.y = -0.22;
    f.armL.sh.rotation.set(0, 0, -2.1 + Math.sin(t * 6) * 0.15);
    f.armR.sh.rotation.set(0, 0, 0.55);
  } else {
    // Cheerful idle on the left
    expr = 'happy';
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
