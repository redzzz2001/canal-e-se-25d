import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawCartoon2DCharacter, normalizeCharacterConfig } from './characterGenerator.js';
import { INK, tm, toonMat, basic, ink, canvasTex } from './toonKit.js';
import { TEX, buildKitProp } from './kitProps.js';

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
 * CharacterSystem v4:
 * Upgraded bean3d ("3D que parece 2D desenhado" estilo @EfeitoFeijao / Fazenda de Patos / Farol):
 *  - Articulated 2-segment limbs (shoulder+elbow+hand, hip+knee+boot)
 *  - Detailed 3D outfits (buttons, overalls, raincoat, captain, dress, hoodie)
 *  - Rich 3D hats, hair (braids, long, short, curly), glasses, mustaches & beards
 *  - Held 3D props in hand (shovel, bucket, mug, sign)
 *  - 512x512 expressive cartoon face (suspicious, angry, happy, surprised, scared, determined, etc.)
 *  - 100% deterministic animation & lip-sync
 * Maintains full backward compatibility with cartoon2d, sprite2d, and glb characters.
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

  updateCartoon2DConfig(charId, patch) {
    const char = this.characters.get(charId);
    if (!char || char.kind !== 'cartoon2d') return null;
    char.config = { ...char.config, ...patch };
    char.lastDrawKey = '';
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

    if (def.type === 'bean3d' || shading === 'bean3d') {
      return this._createBean3DCharacter(member, def, basePos, baseRotY, seedIdx);
    }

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

  // =========================================================================
  // BEAN 3D v4 — HIGH-DETAIL ARTICULATED CEL-SHADED CHARACTERS
  // =========================================================================
  _makePlaidTex(base = '#e25343', stripe = '#f9f3e3') {
    return canvasTex(`plaid_${base}_${stripe}`, 256, 256, (g, w, h) => {
      g.fillStyle = stripe;
      g.fillRect(0, 0, w, h);
      g.fillStyle = base;
      for (let i = 0; i < 4; i++) {
        g.fillRect(i * 64, 0, 26, h);
        g.globalAlpha = 0.7;
        g.fillRect(0, i * 64, w, 26);
        g.globalAlpha = 1;
      }
    }, { repeat: [2, 2] });
  }

  _drawBeanFace(ctx, w, h, {
    expression = 'neutral',
    mouthShape = 'closed',
    isBlinking = false,
    gender = 'male',
    freckles = false,
    skinTone = '#fff9f0',
    glasses = false
  } = {}) {
    ctx.clearRect(0, 0, w, h);
    const inkCol = INK;
    ctx.strokeStyle = inkCol;
    ctx.fillStyle = inkCol;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const lx = w * 0.355;
    const rx = w * 0.645;
    const ey = h * 0.43;

    // 1. Dynamic Cheeks / Blush (pink, red-hot, icy-blue, or sick-green!)
    let cheekRgb = '255, 105, 118';
    let blushAlpha = ['happy', 'laughing', 'love', 'shy', 'embarrassed', 'proud'].includes(expression) ? 0.54 : 0.30;
    if (expression === 'hot' || expression === 'furious') {
      cheekRgb = '239, 68, 68';
      blushAlpha = 0.62;
    } else if (expression === 'freezing') {
      cheekRgb = '56, 189, 248';
      blushAlpha = 0.58;
    } else if (expression === 'sick' || expression === 'ew') {
      cheekRgb = '132, 204, 22';
      blushAlpha = 0.52;
    }
    const blushGrad = (cx, cy) => {
      const grd = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
      grd.addColorStop(0, `rgba(${cheekRgb}, ${blushAlpha})`);
      grd.addColorStop(1, `rgba(${cheekRgb}, 0)`);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 48, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    blushGrad(lx - 42, ey + 64);
    blushGrad(rx + 42, ey + 64);

    if (freckles) {
      ctx.fillStyle = 'rgba(138, 76, 46, 0.55)';
      for (const bx of [lx - 46, rx + 46]) {
        for (const [ox, oy] of [[-12, 48], [0, 56], [12, 46], [-5, 64]]) {
          ctx.beginPath();
          ctx.arc(bx + ox, ey + oy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. Eyes (32+ distinct cartoon expressions!)
    const drawLashes = (ex, side) => {
      if (gender !== 'female') return;
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 10;
      const sx = ex + side * 32;
      ctx.beginPath();
      ctx.moveTo(sx, ey - 18);
      ctx.lineTo(sx + side * 18, ey - 32);
      ctx.moveTo(sx + side * 4, ey - 4);
      ctx.lineTo(sx + side * 20, ey - 12);
      ctx.stroke();
    };

    const drawHeart = (cx, cy, sz) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.45);
      ctx.bezierCurveTo(-sz, -sz * 0.25, -sz * 0.55, -sz * 0.95, 0, -sz * 0.35);
      ctx.bezierCurveTo(sz * 0.55, -sz * 0.95, sz, -sz * 0.25, 0, sz * 0.45);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawStar = (cx, cy, outerR, innerR, col = '#facc15') => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = col;
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 9;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    if (expression === 'cool') {
      // Sleek dark aviator/wayfarer sunglasses!
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 14;
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.roundRect(ex - 52, ey - 32, 104, 68, 18);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(ex - 30, ey - 16);
        ctx.lineTo(ex - 8, ey + 14);
        ctx.stroke();
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 14;
      }
      ctx.beginPath();
      ctx.moveTo(lx + 52, ey - 8);
      ctx.lineTo(rx - 52, ey - 8);
      ctx.stroke();
    } else if (expression === 'dead') {
      ctx.lineWidth = 22;
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.moveTo(ex - 34, ey - 34); ctx.lineTo(ex + 34, ey + 34);
        ctx.moveTo(ex + 34, ey - 34); ctx.lineTo(ex - 34, ey + 34);
        ctx.stroke();
      }
    } else if (expression === 'love') {
      drawHeart(lx, ey, 46);
      drawHeart(rx, ey, 46);
    } else if (expression === 'starstruck' || expression === 'excited') {
      drawStar(lx, ey, 44, 20, '#facc15');
      drawStar(rx, ey, 44, 20, '#facc15');
    } else if (expression === 'rich') {
      for (const ex of [lx, rx]) {
        ctx.fillStyle = '#dcfce7';
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 13;
        ctx.beginPath(); ctx.arc(ex, ey, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#16a34a';
        ctx.font = '900 62px "Segoe UI", Arial Black, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', ex, ey + 4);
      }
    } else if (expression === 'dizzy') {
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 11;
      for (const ex of [lx, rx]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex, ey, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4.5; a += 0.25) {
          const r = a * 2.4;
          const px = ex + Math.cos(a) * r;
          const py = ey + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    } else if (expression === 'ew' || expression === 'pain') {
      // Tight > < squint eyes!
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(lx - 30, ey - 24); ctx.lineTo(lx + 26, ey); ctx.lineTo(lx - 30, ey + 24);
      ctx.moveTo(rx + 30, ey - 24); ctx.lineTo(rx - 26, ey); ctx.lineTo(rx + 30, ey + 24);
      ctx.stroke();
    } else if (isBlinking || ['happy', 'laughing', 'proud', 'sleeping'].includes(expression)) {
      ctx.lineWidth = 20;
      const archUp = ['happy', 'laughing', 'proud'].includes(expression);
      for (const [idx, ex] of [lx, rx].entries()) {
        ctx.beginPath();
        if (archUp) {
          ctx.moveTo(ex - 38, ey + 10);
          ctx.quadraticCurveTo(ex, ey - 36, ex + 38, ey + 10);
        } else {
          ctx.moveTo(ex - 38, ey + 2);
          ctx.quadraticCurveTo(ex, ey + 26, ex + 38, ey + 2);
        }
        ctx.stroke();
        drawLashes(ex, idx === 0 ? -1 : 1);
      }
    } else if (['suspicious', 'smug', 'annoyed', 'tired'].includes(expression)) {
      ctx.lineWidth = 14;
      for (const [idx, ex] of [lx, rx].entries()) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(ex, ey + 4, 38, 32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = inkCol;
        ctx.beginPath(); ctx.ellipse(ex + (expression === 'tired' ? 0 : 5), ey + 8, 16, 17, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex + 10, ey + 1, 6, 0, Math.PI * 2); ctx.fill();
        // Heavy upper eyelid
        ctx.fillStyle = skinTone;
        ctx.beginPath(); ctx.rect(ex - 44, ey - 40, 88, 38); ctx.fill();
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = 15;
        ctx.beginPath(); ctx.moveTo(ex - 42, ey - 2); ctx.lineTo(ex + 42, ey - 2); ctx.stroke();
        if (expression === 'tired') {
          ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
          ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(ex - 26, ey + 44); ctx.quadraticCurveTo(ex, ey + 54, ex + 26, ey + 44); ctx.stroke();
          ctx.strokeStyle = inkCol;
        }
        drawLashes(ex, idx === 0 ? -1 : 1);
      }
    } else {
      const isWide = ['surprised', 'shocked', 'mind_blown', 'scared', 'panicked', 'furious'].includes(expression);
      const isPinpoint = ['shocked', 'mind_blown', 'panicked'].includes(expression);
      const rX = isWide ? 44 : 36;
      const rY = isWide ? 54 : 44;
      const pupR = isPinpoint ? 9 : (isWide ? 14 : 19);
      const lookX = expression === 'thinking' ? 10 : 3;
      const lookY = expression === 'thinking' ? -10 : 4;
      ctx.lineWidth = 14;
      for (const [idx, ex] of [lx, rx].entries()) {
        if (expression === 'wink' && idx === 1) {
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.moveTo(ex - 36, ey + 6);
          ctx.quadraticCurveTo(ex, ey - 24, ex + 36, ey + 6);
          ctx.stroke();
          continue;
        }
        ctx.fillStyle = expression === 'furious' ? '#fee2e2' : '#ffffff';
        ctx.beginPath(); ctx.ellipse(ex, ey, rX, rY, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.fillStyle = expression === 'furious' ? '#dc2626' : inkCol;
        ctx.beginPath(); ctx.ellipse(ex + lookX, ey + lookY, pupR, pupR * 1.15, 0, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex + lookX + 6, ey + lookY - 10, isPinpoint ? 4 : 8, 0, Math.PI * 2); ctx.fill();
        drawLashes(ex, idx === 0 ? -1 : 1);
      }
    }

    // Tears for crying
    if (expression === 'crying') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.roundRect(ex - 16, ey + 34, 32, 95, 14);
        ctx.fill();
      }
    }

    // Anime anger vein for furious!
    if (expression === 'furious') {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 10;
      const vx = rx + 65; const vy = ey - 82;
      ctx.beginPath();
      ctx.moveTo(vx - 18, vy - 6); ctx.quadraticCurveTo(vx - 6, vy - 6, vx - 6, vy - 18);
      ctx.moveTo(vx + 18, vy - 6); ctx.quadraticCurveTo(vx + 6, vy - 6, vx + 6, vy - 18);
      ctx.moveTo(vx - 18, vy + 6); ctx.quadraticCurveTo(vx - 6, vy + 6, vx - 6, vy + 18);
      ctx.moveTo(vx + 18, vy + 6); ctx.quadraticCurveTo(vx + 6, vy + 6, vx + 6, vy + 18);
      ctx.stroke();
    }

    // 3. Eyebrows
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 18;
    if (['angry', 'furious', 'pain', 'determined'].includes(expression)) {
      ctx.beginPath();
      ctx.moveTo(lx - 44, ey - 72); ctx.lineTo(lx + 34, ey - 42);
      ctx.moveTo(rx + 44, ey - 72); ctx.lineTo(rx - 34, ey - 42);
      ctx.stroke();
    } else if (['sad', 'crying', 'sick', 'scared', 'panicked', 'freezing'].includes(expression)) {
      ctx.beginPath();
      ctx.moveTo(lx - 42, ey - 46); ctx.lineTo(lx + 32, ey - 74);
      ctx.moveTo(rx + 42, ey - 46); ctx.lineTo(rx - 32, ey - 74);
      ctx.stroke();
    } else if (['suspicious', 'confused', 'thinking', 'smug'].includes(expression)) {
      ctx.beginPath();
      ctx.moveTo(lx - 42, ey - 46); ctx.lineTo(lx + 36, ey - 50);
      ctx.moveTo(rx - 36, ey - 66); ctx.quadraticCurveTo(rx, ey - 86, rx + 42, ey - 58);
      ctx.stroke();
    } else if (['surprised', 'shocked', 'mind_blown', 'excited'].includes(expression)) {
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.moveTo(ex - 34, ey - 78);
        ctx.quadraticCurveTo(ex, ey - 102, ex + 34, ey - 78);
        ctx.stroke();
      }
    } else if (expression !== 'cool') {
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.moveTo(ex - 34, ey - 64);
        ctx.quadraticCurveTo(ex, ey - 78, ex + 34, ey - 64);
        ctx.stroke();
      }
    }

    // Nerd or standard glasses
    if (glasses || expression === 'nerd') {
      ctx.strokeStyle = '#3b2b1a';
      ctx.lineWidth = expression === 'nerd' ? 15 : 12;
      ctx.fillStyle = 'rgba(220, 245, 255, 0.24)';
      for (const ex of [lx, rx]) {
        ctx.beginPath(); ctx.arc(ex, ey + 2, 54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(lx + 54, ey + 2); ctx.lineTo(rx - 54, ey + 2); ctx.stroke();
    }

    // 4. Sweat drop (scared / shocked / panicked / pain / hot)
    if (['scared', 'shocked', 'panicked', 'pain', 'hot'].includes(expression)) {
      ctx.fillStyle = '#56ccf2';
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(rx + 86, ey - 78);
      ctx.quadraticCurveTo(rx + 112, ey - 32, rx + 86, ey - 18);
      ctx.quadraticCurveTo(rx + 60, ey - 32, rx + 86, ey - 78);
      ctx.fill();
      ctx.stroke();
    }

    // 5. Expressive Mouth
    const my = h * 0.69;
    ctx.strokeStyle = inkCol;
    ctx.lineWidth = 16;

    if (expression === 'freezing') {
      // Chattering zigzag teeth box!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.roundRect(w * 0.34, my - 16, w * 0.32, 38, 12); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(w * 0.34, my + 3); ctx.lineTo(w * 0.66, my + 3);
      for (const tx of [0.42, 0.50, 0.58]) {
        ctx.moveTo(w * tx, my - 16); ctx.lineTo(w * tx, my + 22);
      }
      ctx.stroke();
    } else if (mouthShape === 'O' || (mouthShape === 'closed' && ['surprised', 'shocked', 'mind_blown', 'scared', 'panicked', 'sleeping'].includes(expression))) {
      const rxM = expression === 'sleeping' ? 18 : 36;
      const ryM = expression === 'sleeping' ? 18 : 42;
      ctx.fillStyle = '#5c1a2e';
      ctx.beginPath(); ctx.ellipse(w * 0.5, my, rxM, ryM, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (expression !== 'sleeping') {
        ctx.fillStyle = '#ef5350';
        ctx.beginPath(); ctx.ellipse(w * 0.5, my + 24, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (mouthShape === 'A' || ['laughing', 'excited', 'hot'].includes(expression)) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w * 0.35, my - 16);
      ctx.quadraticCurveTo(w * 0.5, my - 22, w * 0.65, my - 16);
      ctx.quadraticCurveTo(w * 0.66, my + 44, w * 0.5, my + 46);
      ctx.quadraticCurveTo(w * 0.34, my + 44, w * 0.35, my - 16);
      ctx.closePath();
      ctx.fillStyle = '#5c1a2e';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w * 0.35, my - 24, w * 0.30, 22);
      ctx.fillStyle = '#ef5350';
      ctx.beginPath(); ctx.ellipse(w * 0.5, my + 34, 34, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(w * 0.35, my - 16);
      ctx.quadraticCurveTo(w * 0.5, my - 22, w * 0.65, my - 16);
      ctx.quadraticCurveTo(w * 0.66, my + 44, w * 0.5, my + 46);
      ctx.quadraticCurveTo(w * 0.34, my + 44, w * 0.35, my - 16);
      ctx.closePath();
      ctx.stroke();
    } else if (expression === 'nerd') {
      ctx.beginPath(); ctx.moveTo(w * 0.38, my - 4); ctx.quadraticCurveTo(w * 0.5, my + 28, w * 0.62, my - 4); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.roundRect(w * 0.46, my + 6, 20, 22, 4); ctx.roundRect(w * 0.50, my + 6, 20, 22, 4); ctx.fill(); ctx.stroke();
    } else if (['happy', 'smile', 'proud', 'love', 'rich', 'starstruck', 'cool'].includes(expression) || mouthShape === 'smile') {
      ctx.beginPath();
      ctx.moveTo(w * 0.36, my - 8);
      ctx.quadraticCurveTo(w * 0.5, my + 38, w * 0.64, my - 8);
      ctx.stroke();
    } else if (expression === 'smug') {
      ctx.beginPath();
      ctx.moveTo(w * 0.40, my + 6);
      ctx.quadraticCurveTo(w * 0.52, my + 12, w * 0.63, my - 14);
      ctx.stroke();
    } else if (['sick', 'ew', 'confused', 'dizzy'].includes(expression)) {
      ctx.beginPath();
      ctx.moveTo(w * 0.38, my + 6);
      ctx.quadraticCurveTo(w * 0.44, my - 12, w * 0.50, my + 6);
      ctx.quadraticCurveTo(w * 0.56, my + 22, w * 0.62, my + 4);
      ctx.stroke();
    } else if (['angry', 'furious', 'pain', 'sad', 'crying'].includes(expression)) {
      ctx.beginPath();
      ctx.moveTo(w * 0.38, my + 20);
      ctx.quadraticCurveTo(w * 0.5, my - 16, w * 0.62, my + 20);
      ctx.stroke();
    } else if (['suspicious', 'annoyed', 'thinking', 'tired'].includes(expression)) {
      ctx.beginPath();
      ctx.moveTo(w * 0.42, my + 6);
      ctx.quadraticCurveTo(w * 0.5, my + 2, w * 0.58, my - 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(w * 0.40, my);
      ctx.quadraticCurveTo(w * 0.5, my + 18, w * 0.60, my);
      ctx.stroke();
    }
  }

  _buildArticulatedLeg(side, bootColor) {
    const inkMat = new THREE.MeshBasicMaterial({ color: INK });
    const hip = new THREE.Group();
    hip.position.set(side * 0.165, 0.72, 0);

    // Upper leg (thigh)
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.039, 0.35, 10), inkMat);
    thigh.position.y = -0.175;
    thigh.castShadow = true;
    hip.add(thigh);

    // Knee joint
    const knee = new THREE.Group();
    knee.position.y = -0.34;
    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), inkMat);
    knee.add(kneeBall);

    // Lower leg (shin)
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.036, 0.34, 10), inkMat);
    shin.position.y = -0.17;
    shin.castShadow = true;
    knee.add(shin);

    // Stylized 3D Boot / Shoe with thick ink outline
    const bootGrp = new THREE.Group();
    bootGrp.position.set(0, -0.34, 0.035);
    const bootCol = bootColor || '#26201d';
    const cuff = tm(new THREE.CylinderGeometry(0.068, 0.062, 0.14, 12), bootCol, { t: 0.018, pos: [0, 0.07, -0.025] });
    const sole = tm(new THREE.SphereGeometry(0.088, 12, 8), bootCol, { t: 0.02 });
    sole.scale.set(0.95, 0.58, 1.48);
    sole.position.set(0, 0.01, 0.025);
    bootGrp.add(cuff, sole);
    knee.add(bootGrp);

    hip.add(knee);
    return { hip, knee };
  }

  _buildArticulatedArm(side, sleeveColor = null, handColor = INK) {
    const inkMat = new THREE.MeshBasicMaterial({ color: INK });
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.18, 0);

    // Optional sleeve cuff at shoulder
    if (sleeveColor) {
      const sleeve = tm(new THREE.CylinderGeometry(0.075, 0.068, 0.16, 12), sleeveColor, { t: 0.018, pos: [0, -0.06, 0] });
      shoulder.add(sleeve);
    }

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.034, 0.28, 10), inkMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), inkMat));

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.27, 10), inkMat);
    fore.position.y = -0.135;
    fore.castShadow = true;
    elbow.add(fore);

    // Rounded mitten hand with thumb
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    if (handColor === INK) {
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), inkMat);
      palm.scale.set(0.95, 1.05, 0.85);
      hand.add(palm);
    } else {
      const palm = tm(new THREE.SphereGeometry(0.068, 12, 8), handColor, { t: 0.018 });
      palm.scale.set(0.95, 1.05, 0.85);
      hand.add(palm);
    }
    const propMount = new THREE.Group();
    propMount.position.set(0, -0.02, 0.06);
    hand.add(propMount);

    elbow.add(hand);
    shoulder.add(elbow);
    return { shoulder, elbow, hand, propMount };
  }

  _createBean3DCharacter(member, def, basePos, baseRotY, seedIdx) {
    const cfg = normalizeCharacterConfig(def, member.id);
    const scale = def.scale ?? 1.0;
    const outfit = def.outfit || (cfg.gender === 'female' ? 'dress' : 'buttons');
    const skinTone = def.skinColor || '#fff9f0';
    const bodyColor = def.color || cfg.color || '#f59e0b';
    const hairColor = def.hairColor || cfg.hairColor || '#5c3118';
    const hairStyle = def.hairStyle || (cfg.gender === 'female' ? 'long' : 'short');
    const accessory = def.accessory ?? cfg.accessory ?? (member.id === 'leo' ? 'cap' : 'none');
    const accColor = def.accessoryColor || cfg.accessoryColor || '#c98a3a';
    const bootColor = def.bootColor || (outfit === 'overalls' ? '#eab308' : outfit === 'raincoat' ? '#dc2626' : '#26201d');
    const hasGlasses = Boolean(def.glasses || accessory === 'glasses');

    const group = new THREE.Group();
    group.name = member.id;
    group.position.set(...basePos);
    group.rotation.y = baseRotY;

    const pivot = new THREE.Group();
    pivot.scale.setScalar(scale);
    group.add(pivot);

    // 1. Articulated 2-segment Legs + Boots
    const legL = this._buildArticulatedLeg(-1, bootColor);
    const legR = this._buildArticulatedLeg(1, bootColor);

    // 2. 3D Cel-Shaded Bean Torso + Outfit Details
    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 1.12, 0);

    let torsoMatOpts = { t: 0.038 };
    if (outfit === 'overalls') {
      torsoMatOpts.map = this._makePlaidTex(def.shirtColor || '#dc4a3a', '#f9f3e3');
    }
    const torso = tm(
      new THREE.CapsuleGeometry(0.30, 0.40, 12, 24),
      outfit === 'overalls' ? '#ffffff' : bodyColor,
      torsoMatOpts
    );
    bodyGroup.add(torso);

    // Outfit-specific 3D garments
    if (outfit === 'overalls') {
      const denim = def.overallsColor || '#2f62b5';
      // Lower pants wrap
      const lower = tm(new THREE.CylinderGeometry(0.312, 0.305, 0.34, 20), denim, { t: 0.028, pos: [0, -0.17, 0] });
      const bottomCap = tm(new THREE.SphereGeometry(0.305, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), denim, { t: 0.025, pos: [0, -0.34, 0] });
      // Front bib + pocket
      const bib = tm(new RoundedBoxGeometry(0.34, 0.28, 0.12, 2, 0.03), denim, { t: 0.022, pos: [0, 0.06, 0.26] });
      const pocket = tm(new RoundedBoxGeometry(0.18, 0.13, 0.06, 2, 0.02), '#244d91', { t: 0.015, pos: [0, 0.03, 0.32] });
      // Straps + brass buttons
      for (const sx of [-0.12, 0.12]) {
        bodyGroup.add(tm(new RoundedBoxGeometry(0.065, 0.28, 0.06, 2, 0.015), denim, { t: 0.014, pos: [sx, 0.22, 0.25], rot: [-0.22, 0, 0] }));
        bodyGroup.add(tm(new THREE.SphereGeometry(0.032, 10, 8), '#f5c518', { t: 0.012, pos: [sx, 0.15, 0.325] }));
      }
      bodyGroup.add(lower, bottomCap, bib, pocket);
    } else if (outfit === 'raincoat') {
      // Flared yellow raincoat + collar + buttons + pockets
      const skirt = tm(new THREE.CylinderGeometry(0.31, 0.38, 0.38, 22), bodyColor, { t: 0.03, pos: [0, -0.22, 0] });
      const collar = tm(new THREE.TorusGeometry(0.24, 0.065, 10, 22), bodyColor, { t: 0.022, pos: [0, 0.33, 0], rot: [Math.PI / 2, 0, 0] });
      bodyGroup.add(skirt, collar);
      for (const by of [0.16, 0.02, -0.12]) {
        bodyGroup.add(tm(new THREE.SphereGeometry(0.036, 10, 8), '#5c3a21', { t: 0.012, pos: [0, by, 0.31] }));
      }
      for (const sx of [-0.16, 0.16]) {
        bodyGroup.add(tm(new RoundedBoxGeometry(0.13, 0.12, 0.05, 2, 0.02), new THREE.Color(bodyColor).offsetHSL(0, 0, -0.06).getStyle(), { t: 0.014, pos: [sx, -0.16, 0.31], rot: [0, sx * 1.1, 0] }));
      }
    } else if (outfit === 'captain') {
      // Navy double-breasted uniform + gold epaulettes + belt
      const belt = tm(new THREE.CylinderGeometry(0.315, 0.315, 0.09, 20), '#1d1412', { t: 0.02, pos: [0, -0.18, 0] });
      const buckle = tm(new RoundedBoxGeometry(0.12, 0.1, 0.06, 2, 0.015), '#f5c518', { t: 0.014, pos: [0, -0.18, 0.305] });
      bodyGroup.add(belt, buckle);
      for (const sx of [-0.08, 0.08]) {
        for (const by of [0.16, 0.04, -0.07]) {
          bodyGroup.add(tm(new THREE.SphereGeometry(0.03, 10, 8), '#f5c518', { t: 0.011, pos: [sx, by, 0.295] }));
        }
      }
      for (const sx of [-0.24, 0.24]) {
        bodyGroup.add(tm(new RoundedBoxGeometry(0.14, 0.05, 0.1, 2, 0.015), '#f5c518', { t: 0.014, pos: [sx, 0.29, 0] }));
      }
    } else if (outfit === 'dress') {
      // Flared cozy dress + white hem + crossbody purse (like @FloraExplica!)
      const skirt = tm(new THREE.CylinderGeometry(0.30, 0.40, 0.36, 22), bodyColor, { t: 0.03, pos: [0, -0.22, 0] });
      const collar = tm(new THREE.TorusGeometry(0.22, 0.048, 8, 20), '#fff9f0', { t: 0.016, pos: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0] });
      bodyGroup.add(skirt, collar);
      // Crossbody strap + cute purse
      const strap = tm(new THREE.TorusGeometry(0.33, 0.018, 6, 28), '#f5c518', { t: 0.008, pos: [0.02, 0.0, 0.02], rot: [0.25, 0.2, 0.72] });
      const bag = tm(new RoundedBoxGeometry(0.18, 0.14, 0.08, 2, 0.02), '#7c3aed', { t: 0.016, pos: [0.26, -0.22, 0.22], rot: [0, 0.5, 0] });
      const clasp = tm(new THREE.SphereGeometry(0.022, 8, 6), '#f5c518', { t: 0.008, pos: [0.29, -0.20, 0.26] });
      bodyGroup.add(strap, bag, clasp);
    } else {
      // Classic @EfeitoFeijao shirt: belt + gold buckle + 3 crisp buttons + collar
      const belt = tm(new THREE.CylinderGeometry(0.312, 0.312, 0.095, 20), '#5c3a21', { t: 0.022, pos: [0, -0.18, 0] });
      const buckle = tm(new RoundedBoxGeometry(0.12, 0.105, 0.055, 2, 0.015), '#f5c518', { t: 0.014, pos: [0, -0.18, 0.305] });
      const collar = tm(new THREE.TorusGeometry(0.22, 0.045, 8, 20), new THREE.Color(bodyColor).offsetHSL(0, 0, -0.1).getStyle(), { t: 0.016, pos: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0] });
      bodyGroup.add(belt, buckle, collar);
      for (const by of [0.16, 0.04, -0.07]) {
        bodyGroup.add(tm(new THREE.SphereGeometry(0.04, 10, 8), '#fff8e7', { t: 0.014, pos: [0, by, 0.295] }));
      }
    }

    // 3. Articulated 2-segment Arms
    const sleeveCol = outfit === 'overalls' ? (def.shirtColor || '#dc4a3a') : outfit === 'raincoat' ? bodyColor : outfit === 'captain' ? bodyColor : null;
    const handCol = def.gloveColor || INK;
    const armL = this._buildArticulatedArm(-1, sleeveCol, handCol);
    const armR = this._buildArticulatedArm(1, sleeveCol, handCol);
    bodyGroup.add(armL.shoulder, armR.shoulder);

    // Optional held prop in right hand
    if (def.heldProp) {
      const hp = typeof def.heldProp === 'string' ? { kit: def.heldProp } : def.heldProp;
      const propObj = buildKitProp(hp.kit, hp.opts || {});
      if (propObj) {
        if (hp.scale) propObj.scale.multiplyScalar(hp.scale);
        if (hp.pos) propObj.position.set(...hp.pos);
        if (hp.rot) propObj.rotation.set(...hp.rot);
        armR.propMount.add(propObj);
      }
    }

    // 4. 3D Cel-Shaded Head + High-Res 512x512 Dynamic Face
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.67, 0);
    const head = tm(new THREE.SphereGeometry(0.38, 28, 20), skinTone, { t: 0.036, receive: false });
    head.scale.set(1.05, 0.96, 0.98);
    headGroup.add(head);

    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const faceCtx = faceCanvas.getContext('2d');
    const faceOpts = {
      expression: member.expression || cfg.expression || 'neutral',
      gender: cfg.gender || 'male',
      freckles: Boolean(def.freckles),
      skinTone,
      glasses: hasGlasses
    };
    this._drawBeanFace(faceCtx, 512, 512, faceOpts);
    const faceTex = new THREE.CanvasTexture(faceCanvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    // Slightly curved spherical patch so the face hugs the 3D head naturally!
    const faceGeo = new THREE.SphereGeometry(0.392, 20, 16, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.24, Math.PI * 0.56);
    faceGeo.rotateY(Math.PI / 2);
    const faceMesh = new THREE.Mesh(
      faceGeo,
      new THREE.MeshBasicMaterial({
        map: faceTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      })
    );
    faceMesh.scale.set(1.05, 0.96, 0.98);
    headGroup.add(faceMesh);

    // Optional 3D Mustache or Beard (like lighthouse captain / guard)
    if (def.mustache) {
      const mCol = def.mustacheColor || hairColor;
      for (const s of [-1, 1]) {
        const lobe = tm(new THREE.SphereGeometry(0.11, 12, 8), mCol, { t: 0.016 });
        lobe.scale.set(1.45, 0.62, 0.65);
        lobe.position.set(s * 0.11, -0.09, 0.36);
        lobe.rotation.z = s * 0.28;
        headGroup.add(lobe);
      }
    }
    if (def.beard) {
      const bCol = def.beardColor || '#e2e8f0';
      const beard = tm(new THREE.SphereGeometry(0.28, 16, 12), bCol, { t: 0.025 });
      beard.scale.set(1.1, 1.35, 0.65);
      beard.position.set(0, -0.26, 0.26);
      headGroup.add(beard);
    }

    // 5. 3D Hair (never blocking eyes!)
    if (hairStyle === 'braids') {
      // Hair dome + two braided pigtails with cute red ribbons (like the lighthouse woman!)
      const dome = tm(new THREE.SphereGeometry(0.405, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.38), hairColor, { t: 0.028, pos: [0, 0.04, -0.02] });
      headGroup.add(dome);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const bead = tm(new THREE.SphereGeometry(0.082 - i * 0.008, 12, 8), hairColor, {
            t: 0.018,
            pos: [s * (0.38 + i * 0.02), 0.04 - i * 0.13, -0.04 + i * 0.015]
          });
          headGroup.add(bead);
        }
        const tie = tm(new THREE.SphereGeometry(0.045, 10, 8), def.ribbonColor || '#e8452c', {
          t: 0.014,
          pos: [s * 0.44, -0.44, 0.02]
        });
        headGroup.add(tie);
      }
    } else if (hairStyle === 'long') {
      // Flowing back hair + bangs high on forehead + optional earrings (like @FloraExplica!)
      const dome = tm(new THREE.SphereGeometry(0.405, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.36), hairColor, { t: 0.028, pos: [0, 0.045, -0.02] });
      const backHair = tm(new THREE.CapsuleGeometry(0.35, 0.52, 10, 18), hairColor, { t: 0.032, pos: [0, -0.22, -0.14] });
      backHair.scale.set(1.25, 1.0, 0.65);
      headGroup.add(dome, backHair);
      if (def.earrings !== false && cfg.gender === 'female') {
        for (const s of [-1, 1]) {
          headGroup.add(tm(new THREE.TorusGeometry(0.055, 0.016, 8, 16), '#f5c518', { t: 0.008, pos: [s * 0.40, -0.05, 0.02] }));
        }
      }
    } else if (hairStyle === 'curly') {
      const puffs = [[0, 0.32, -0.04, 0.24], [-0.26, 0.26, -0.04, 0.2], [0.26, 0.26, -0.04, 0.2], [-0.34, 0.1, -0.08, 0.18], [0.34, 0.1, -0.08, 0.18], [0, 0.22, -0.26, 0.24]];
      for (const [x, y, z, rad] of puffs) {
        headGroup.add(tm(new THREE.SphereGeometry(rad, 12, 10), hairColor, { t: 0.022, pos: [x, y, z] }));
      }
    } else if (hairStyle === 'short' && accessory === 'none') {
      const cap = tm(new THREE.SphereGeometry(0.40, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hairColor, { t: 0.028, pos: [0, 0.04, -0.02] });
      headGroup.add(cap);
    }

    // 6. 3D Hats & Accessories
    if (accessory === 'straw_hat') {
      const straw = TEX.straw();
      const crown = tm(new THREE.CylinderGeometry(0.31, 0.37, 0.24, 22), '#ffffff', { map: straw, t: 0.028, pos: [0, 0.38, 0] });
      const ribbon = tm(new THREE.CylinderGeometry(0.365, 0.375, 0.065, 22), accColor || '#2f6fb3', { t: 0.016, pos: [0, 0.29, 0] });
      const brim = tm(new THREE.CylinderGeometry(0.64, 0.66, 0.045, 28), '#ffffff', { map: straw, t: 0.026, pos: [0, 0.25, 0.02] });
      brim.rotation.x = -0.08;
      headGroup.add(crown, ribbon, brim);
    } else if (accessory === 'rain_hat') {
      // Iconic yellow sou'wester hat (lighthouse woman!)
      const dome = tm(new THREE.SphereGeometry(0.41, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), accColor || '#eab308', { t: 0.028, pos: [0, 0.08, 0] });
      const brim = tm(new THREE.CylinderGeometry(0.58, 0.66, 0.07, 24), accColor || '#eab308', { t: 0.026, pos: [0, 0.22, -0.04] });
      brim.rotation.x = -0.14;
      headGroup.add(dome, brim);
    } else if (accessory === 'captain_hat') {
      const base = tm(new THREE.CylinderGeometry(0.40, 0.37, 0.14, 22), '#1e293b', { t: 0.024, pos: [0, 0.31, 0] });
      const top = tm(new THREE.CylinderGeometry(0.48, 0.40, 0.14, 22), '#f8fafc', { t: 0.026, pos: [0, 0.43, -0.02] });
      const visor = tm(new THREE.CylinderGeometry(0.36, 0.38, 0.04, 18, 1, false, -Math.PI * 0.45, Math.PI * 0.9), '#111827', { t: 0.018, pos: [0, 0.24, 0.14] });
      const badge = tm(new THREE.SphereGeometry(0.06, 10, 8), '#f5c518', { t: 0.012, pos: [0, 0.33, 0.39] });
      headGroup.add(base, top, visor, badge);
    } else if (accessory === 'beanie') {
      const dome = tm(new THREE.SphereGeometry(0.41, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), accColor || '#ea580c', { t: 0.028, pos: [0, 0.08, 0] });
      const cuff = tm(new THREE.TorusGeometry(0.39, 0.075, 10, 22), '#fff3d6', { t: 0.02, pos: [0, 0.22, 0], rot: [Math.PI / 2, 0, 0] });
      const pom = tm(new THREE.SphereGeometry(0.11, 12, 8), '#fff3d6', { t: 0.02, pos: [0, 0.52, 0] });
      headGroup.add(dome, cuff, pom);
    } else if (accessory === 'cap') {
      const dome = tm(new THREE.SphereGeometry(0.41, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), accColor || '#e89d3e', { t: 0.028, pos: [0, 0.06, 0] });
      const brim = tm(new THREE.CylinderGeometry(0.50, 0.52, 0.055, 22), accColor || '#e89d3e', { t: 0.024, pos: [0, 0.17, 0.09] });
      brim.rotation.x = 0.08;
      headGroup.add(dome, brim);
    } else if (accessory === 'bow' || (cfg.gender === 'female' && accessory === 'none')) {
      const bowCol = def.bowColor || '#a855f7';
      const bowGrp = new THREE.Group();
      bowGrp.position.set(-0.22, 0.37, 0.08);
      bowGrp.rotation.z = 0.42;
      bowGrp.add(tm(new THREE.SphereGeometry(0.06, 10, 8), bowCol, { t: 0.015 }));
      for (const s of [-1, 1]) {
        const wing = tm(new THREE.ConeGeometry(0.09, 0.16, 8), bowCol, { t: 0.016, pos: [s * 0.10, 0, 0], rot: [0, 0, s * Math.PI / 2] });
        bowGrp.add(wing);
      }
      headGroup.add(bowGrp);
    }

    bodyGroup.add(headGroup);
    pivot.add(legL.hip, legR.hip, bodyGroup);
    group.add(this._createContactShadow(0.48 * scale));

    return {
      id: member.id,
      kind: 'bean3d',
      group,
      pivot,
      bodyGroup,
      headGroup,
      legL,
      legR,
      armL,
      armR,
      faceCanvas,
      faceCtx,
      faceTex,
      faceOpts,
      config: cfg,
      basePos: [...basePos],
      baseRotY,
      seedOffset: seedIdx * 1.17,
      lastDrawKey: ''
    };
  }

  _updateBean3DCharacter(char, st, globalTime) {
    const t = st.localTime;
    const action = st.action || 'idle';
    const expr = st.expression || 'neutral';
    const lip = Math.max(0, Math.min(1, st.lipSync || 0));
    const s = char.seedOffset;

    // Reset default limb rotations
    char.pivot.rotation.set(0, 0, 0);
    char.bodyGroup.rotation.set(0, 0, 0);
    char.legL.hip.rotation.set(0, 0, 0);
    char.legR.hip.rotation.set(0, 0, 0);
    char.legL.knee.rotation.set(0, 0, 0);
    char.legR.knee.rotation.set(0, 0, 0);
    char.armL.shoulder.rotation.set(0, 0, -0.22);
    char.armR.shoulder.rotation.set(0, 0, 0.22);
    char.armL.elbow.rotation.set(-0.25, 0, 0);
    char.armR.elbow.rotation.set(-0.25, 0, 0);

    if (action === 'collapse' || expr === 'dead') {
      char.pivot.position.y = 0.30;
      char.pivot.rotation.z = -Math.PI / 2;
    } else {
      const breath = Math.sin(globalTime * 3.6 + s);
      const bounce = Math.abs(Math.sin(globalTime * 5.2 + s));

      if (action === 'walk' || action === 'run') {
        const spd = action === 'run' ? 14.0 : 8.5;
        const amp = action === 'run' ? 0.92 : 0.65;
        const sw = Math.sin(t * spd);
        char.pivot.position.y = Math.abs(sw) * (action === 'run' ? 0.17 : 0.11);
        char.bodyGroup.rotation.x = action === 'run' ? 0.16 : 0;
        char.bodyGroup.rotation.z = sw * 0.05;
        char.bodyGroup.scale.set(1 - Math.abs(sw) * 0.03, 1 + Math.abs(sw) * 0.04, 1);

        char.legL.hip.rotation.x = sw * amp;
        char.legR.hip.rotation.x = -sw * amp;
        char.legL.knee.rotation.x = Math.max(0, -sw) * 0.75;
        char.legR.knee.rotation.x = Math.max(0, sw) * 0.75;

        char.armL.shoulder.rotation.x = -sw * amp * 0.85;
        char.armR.shoulder.rotation.x = sw * amp * 0.85;
        char.armL.elbow.rotation.x = -0.45 - Math.max(0, sw) * 0.35;
        char.armR.elbow.rotation.x = -0.45 - Math.max(0, -sw) * 0.35;
      } else if (action === 'hammer') {
        const hit = Math.sin(t * 9.5);
        char.bodyGroup.rotation.x = 0.10 + Math.max(0, hit) * 0.18;
        char.armR.shoulder.rotation.set(-1.35 + hit * 0.85, 0, 0.25);
        char.armR.elbow.rotation.x = -0.55;
        char.armL.shoulder.rotation.set(-0.45, 0, -0.28);
      } else if (action === 'carry' || action === 'drive') {
        char.pivot.position.y = Math.abs(Math.sin(t * 7)) * 0.04;
        const steer = action === 'drive' ? Math.sin(t * 4.5) * 0.25 : 0;
        char.armL.shoulder.rotation.set(-1.05 + steer, 0, -0.15);
        char.armR.shoulder.rotation.set(-1.05 - steer, 0, 0.15);
        char.armL.elbow.rotation.x = -0.45;
        char.armR.elbow.rotation.x = -0.45;
      } else if (action === 'dance') {
        const beat = Math.sin(globalTime * 8.5 + s);
        char.pivot.position.y = Math.abs(beat) * 0.14;
        char.bodyGroup.rotation.z = beat * 0.15;
        char.armL.shoulder.rotation.set(-0.4, 0, -1.7 + beat * 0.55);
        char.armR.shoulder.rotation.set(-0.4, 0, 1.7 + beat * 0.55);
        char.legL.hip.rotation.z = Math.max(0, -beat) * 0.35;
        char.legR.hip.rotation.z = -Math.max(0, beat) * 0.35;
      } else if (action === 'think') {
        char.armR.shoulder.rotation.set(-0.85, 0, 0.22);
        char.armR.elbow.rotation.set(-1.25, 0, -0.45);
        char.armL.shoulder.rotation.set(-0.3, 0, -0.35);
        char.armL.elbow.rotation.set(-0.8, 0, 0.5);
      } else if (action === 'shiver' || expr === 'freezing' || expr === 'scared') {
        const sh = Math.sin(globalTime * 34);
        char.pivot.position.x = sh * 0.025;
        char.bodyGroup.rotation.z = sh * 0.035;
        char.armL.shoulder.rotation.set(-0.6, 0, -0.12);
        char.armR.shoulder.rotation.set(-0.6, 0, 0.12);
        char.armL.elbow.rotation.set(-1.1, 0, 0.45);
        char.armR.elbow.rotation.set(-1.1, 0, -0.45);
      } else if (action === 'panic' || expr === 'panicked') {
        const fl = Math.sin(globalTime * 16);
        char.pivot.position.y = Math.abs(fl) * 0.15;
        char.bodyGroup.rotation.z = fl * 0.12;
        char.armL.shoulder.rotation.set(0, 0, -2.35 + fl * 0.45);
        char.armR.shoulder.rotation.set(0, 0, 2.35 + fl * 0.45);
      } else if (action === 'salute') {
        char.armR.shoulder.rotation.set(-1.45, 0, 0.55);
        char.armR.elbow.rotation.set(-1.15, 0, -0.65);
      } else if (action === 'cry' || expr === 'crying') {
        char.bodyGroup.rotation.x = 0.14;
        char.armL.shoulder.rotation.set(-1.25, 0, -0.2);
        char.armR.shoulder.rotation.set(-1.25, 0, 0.2);
        char.armL.elbow.rotation.set(-0.9, 0, 0.35);
        char.armR.elbow.rotation.set(-0.9, 0, -0.35);
      } else if (action === 'laugh' || expr === 'laughing') {
        const lb = Math.abs(Math.sin(globalTime * 11));
        char.pivot.position.y = lb * 0.12;
        char.bodyGroup.rotation.x = -0.10 * lb;
        char.armL.shoulder.rotation.set(-0.5, 0, -0.5);
        char.armR.shoulder.rotation.set(-0.5, 0, 0.5);
      } else if (action === 'dig') {
        const cyc = Math.sin(t * 5.2);
        char.pivot.position.y = Math.max(0, -cyc) * 0.06;
        char.bodyGroup.rotation.x = 0.18 + cyc * 0.16;
        char.armL.shoulder.rotation.set(-0.75 + cyc * 0.45, 0, -0.25);
        char.armR.shoulder.rotation.set(-0.85 + cyc * 0.5, 0, 0.25);
        char.armL.elbow.rotation.x = -0.45;
        char.armR.elbow.rotation.x = -0.45;
        char.legL.hip.rotation.x = -0.15;
        char.legL.knee.rotation.x = 0.22;
      } else if (action === 'pull_lever') {
        const pull = Math.sin(t * 3.8) * 0.5 + 0.5;
        char.bodyGroup.rotation.z = -0.06 + pull * 0.12;
        char.armR.shoulder.rotation.set(-0.9 - pull * 0.5, 0, 0.45);
        char.armR.elbow.rotation.x = -0.35;
        char.armL.shoulder.rotation.set(-0.35, 0, -0.3);
        char.armL.elbow.rotation.x = -0.65;
      } else if (action === 'wave') {
        char.pivot.position.y = bounce * 0.05;
        char.armR.shoulder.rotation.set(0, 0, 2.35 + Math.sin(globalTime * 11) * 0.32);
        char.armR.elbow.rotation.z = Math.sin(globalTime * 11) * 0.28;
        char.armL.shoulder.rotation.set(-0.2, 0, -0.28);
        char.armL.elbow.rotation.x = -0.45;
      } else if (action === 'point') {
        char.bodyGroup.rotation.y = -0.12;
        char.armR.shoulder.rotation.set(-1.35, 0, 0.25);
        char.armR.elbow.rotation.x = -0.1;
        char.armL.shoulder.rotation.set(0, 0, -0.35);
        char.armL.elbow.rotation.x = -0.7;
      } else if (action === 'celebrate' || expr === 'happy' || expr === 'surprised') {
        char.pivot.position.y = bounce * 0.14;
        char.bodyGroup.scale.set(1 - bounce * 0.04, 1 + bounce * 0.06, 1 - bounce * 0.04);
        char.armL.shoulder.rotation.set(-0.15, 0, -2.25 + Math.sin(globalTime * 9 + s) * 0.25);
        char.armR.shoulder.rotation.set(-0.15, 0, 2.25 - Math.sin(globalTime * 9 + s) * 0.25);
        char.armL.elbow.rotation.z = -0.35;
        char.armR.elbow.rotation.z = 0.35;
      } else if (action === 'talk' || lip > 0.1) {
        const g1 = Math.sin(globalTime * 6.5 + s);
        const g2 = Math.cos(globalTime * 5.1 + s);
        char.pivot.position.y = Math.abs(g1) * 0.045;
        char.bodyGroup.scale.set(1 - lip * 0.03, 1 + lip * 0.045, 1);
        char.bodyGroup.rotation.z = g2 * 0.045;
        char.armL.shoulder.rotation.set(-0.45 + g1 * 0.28, 0, -0.32 - Math.abs(g1) * 0.22);
        char.armR.shoulder.rotation.set(-0.55 - lip * 0.45 + g2 * 0.25, 0, 0.38 + lip * 0.35);
        char.armL.elbow.rotation.x = -0.75 + g2 * 0.25;
        char.armR.elbow.rotation.x = -0.85 + g1 * 0.28;
      } else if (expr === 'angry') {
        const shake = Math.sin(globalTime * 16 + s);
        char.pivot.position.y = Math.abs(shake) * 0.04;
        char.bodyGroup.rotation.z = shake * 0.04;
        // Hands on hips / clenched fists
        char.armL.shoulder.rotation.set(-0.2, 0, -0.75);
        char.armR.shoulder.rotation.set(-0.2, 0, 0.75);
        char.armL.elbow.rotation.z = 1.05;
        char.armR.elbow.rotation.z = -1.05;
      } else if (expr === 'suspicious') {
        // Arms crossed / hand on chin vibe
        char.pivot.position.y = Math.max(0, breath) * 0.025;
        char.bodyGroup.scale.set(1 - breath * 0.018, 1 + breath * 0.022, 1);
        char.armL.shoulder.rotation.set(-0.4, 0, -0.35);
        char.armL.elbow.rotation.set(-0.85, 0, 0.55);
        char.armR.shoulder.rotation.set(-0.5, 0, 0.35);
        char.armR.elbow.rotation.set(-0.95, 0, -0.55);
      } else {
        // Cozy lively idle
        char.pivot.position.y = Math.max(0, breath) * 0.032;
        char.bodyGroup.scale.set(1 - breath * 0.02, 1 + breath * 0.025, 1 - breath * 0.02);
        char.armL.shoulder.rotation.set(-0.15 + breath * 0.08, 0, -0.25);
        char.armR.shoulder.rotation.set(-0.15 - breath * 0.08, 0, 0.25);
        char.armL.elbow.rotation.x = -0.35;
        char.armR.elbow.rotation.x = -0.35;
      }

      // Expressive head tilt + subtle look
      char.headGroup.rotation.z = Math.sin(globalTime * 2.4 + s) * 0.075;
      char.headGroup.rotation.y = Math.sin(globalTime * 1.6 + s) * 0.13;
      char.headGroup.rotation.x = (lip > 0.1 ? -0.05 * Math.sin(globalTime * 9) : 0) + (expr === 'sad' ? 0.12 : 0);
    }

    const blinkCycle = (globalTime + s) % 3.2;
    const noBlink = ['surprised', 'shocked', 'mind_blown', 'dead', 'pain', 'ew', 'scared', 'panicked', 'suspicious', 'love', 'starstruck', 'excited', 'rich', 'dizzy', 'cool'].includes(expr);
    const isBlinking = !noBlink && blinkCycle > 3.06;
    const mouth = st.mouthShape || 'closed';
    const key = `${expr}|${mouth}|${isBlinking ? 1 : 0}`;
    if (key !== char.lastDrawKey) {
      char.lastDrawKey = key;
      this._drawBeanFace(char.faceCtx, 512, 512, {
        ...char.faceOpts,
        expression: expr,
        mouthShape: mouth,
        isBlinking
      });
      char.faceTex.needsUpdate = true;
    }
  }

  // =========================================================================
  // LEGACY MODES (sprite2d, cartoon2d, glb) — 100% preserved
  // =========================================================================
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
      opacity: 0.26,
      depthWrite: false
    });
    const disc = new THREE.Mesh(geo, mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.015;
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
      } else if (char.kind === 'bean3d') {
        const targetRotY = st.rotationY ?? char.baseRotY ?? (st.flipX ? -0.32 : 0.32);
        char.group.rotation.y = targetRotY;
        this._updateBean3DCharacter(char, st, globalTime);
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
      hopY = 0.58;
      offsetX = -0.85 * flipSign;
      wobbleZ = (-Math.PI / 2) * flipSign;
      scaleX = 0.85;
      scaleY = 0.85;
    } else if (action === 'walk') {
      const step = t * 9.0;
      hopY = Math.abs(Math.sin(step)) * 0.14;
      wobbleZ = Math.sin(step) * 0.085;
      scaleY = 1.0 + Math.abs(Math.sin(step)) * 0.04;
      scaleX = 1.0 - Math.abs(Math.sin(step)) * 0.03;
    } else if (st.expression === 'pain') {
      wobbleZ = Math.sin(globalTime * 28 + char.seedOffset) * 0.055;
      scaleY = 0.96 + Math.abs(Math.sin(globalTime * 14)) * 0.04;
      scaleX = 1.04 - Math.abs(Math.sin(globalTime * 14)) * 0.03;
    } else if (st.expression === 'sick') {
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
      const bounce = Math.abs(Math.sin(globalTime * 5.8 + char.seedOffset));
      hopY = bounce * 0.11;
      scaleY = 0.96 + bounce * 0.08;
      scaleX = 1.04 - bounce * 0.06;
      wobbleZ = Math.sin(globalTime * 3.8 + char.seedOffset) * 0.055;
    } else if (st.expression === 'angry') {
      const pulse = Math.abs(Math.sin(globalTime * 9.5 + char.seedOffset));
      hopY = pulse * 0.05;
      scaleY = 0.97 + pulse * 0.05;
      scaleX = 1.04 - pulse * 0.04;
      wobbleZ = Math.sin(globalTime * 11 + char.seedOffset) * 0.04;
    } else {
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
      const clipDur = clipAction.getClip().duration || 1.0;
      char.mixer.setTime(st.localTime % clipDur);
    }

    const lip = Math.max(0, Math.min(1, st.lipSync || 0));
    for (const mt of char.morphTargets) {
      mt.mesh.morphTargetInfluences[mt.index] = lip * 0.85;
    }
    if (char.jawBone) {
      char.jawBone.rotation.x = char.jawBaseRotX + lip * 0.35;
    }
    if (char.headBone) {
      char.headBone.rotation.x = char.headBaseRotX + Math.sin(globalTime * 3.0) * 0.05;
    }
  }

  clear() {
    for (const char of this.characters.values()) {
      this.root.remove(char.group);
      this._disposeChar(char);
    }
    this.characters.clear();
  }

  _disposeChar(char) {
    char.group.traverse?.((node) => {
      if (node.geometry && !node.userData?.isInk) node.geometry.dispose?.();
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m) => {
          if (!m.userData?.shared) m.dispose?.();
        });
      }
    });
  }
}
