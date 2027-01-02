import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INK, rng, hashStr, tm, toonMat, basic, ink, canvasTex, glowSprite } from './toonKit.js';

/**
 * kitProps v4 — biblioteca de props 3D cel-shaded com contorno grosso
 * (inspirada em @EfeitoFeijao / fazenda de patos / farol / praia).
 * Todos os props são determinísticos (seed) e podem ser instanciados via video.json:
 *   { "id": "pato1", "kit": "duck", "position": [x,y,z], "rotationY": 0, "scale": 1, "opts": {...},
 *     "anim": "swim|bob|sway|spin|pulse|float|walk", "appearAt": 1.2 }
 */

// ===========================================================================
// TEXTURES
// ===========================================================================
export const TEX = {
  grass(repeat = [8, 8]) {
    return canvasTex('grass', 512, 512, (g, w, h) => {
      const r = rng(11);
      g.fillStyle = '#5fbf3c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(120,214,80,0.35)' : 'rgba(60,150,40,0.28)';
        g.beginPath();
        g.ellipse(r() * w, r() * h, 40 + r() * 70, 18 + r() * 30, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.lineCap = 'round';
      for (let i = 0; i < 900; i++) {
        const x = r() * w;
        const y = r() * h;
        const len = 6 + r() * 10;
        g.strokeStyle = r() > 0.45 ? '#7fd855' : '#3f9a2c';
        g.lineWidth = 2 + r() * 1.5;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 5, y - len);
        g.stroke();
      }
    }, { repeat });
  },

  field(color = '#7ccf4a', stripe = '#93dc5e', repeat = [6, 3]) {
    return canvasTex(`field_${color}_${stripe}`, 256, 256, (g, w, h) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      g.fillStyle = stripe;
      for (let i = 0; i < 8; i += 2) g.fillRect(0, (i * h) / 8, w, h / 8);
    }, { repeat });
  },

  soilSection(depth = 3.2) {
    // Non repeating vertically: v=1 top (ground level) -> v=0 bottom (y=-depth)
    return canvasTex(`soil_${depth}`, 512, 1024, (g, w, h) => {
      const r = rng(23);
      const yOf = (worldY) => (worldY / depth) * h; // worldY: distance below ground
      // orange soil
      g.fillStyle = '#c4683c';
      g.fillRect(0, 0, w, h);
      // subtle darker strata
      g.fillStyle = 'rgba(150,70,35,0.35)';
      for (let i = 0; i < 6; i++) {
        const y = yOf(0.4 + i * 0.36);
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 8);
        g.lineTo(w, y + 22);
        g.lineTo(0, y + 22);
        g.fill();
      }
      // pebbles
      for (let i = 0; i < 70; i++) {
        const x = r() * w;
        const y = yOf(0.25) + r() * (yOf(depth * 0.74) - yOf(0.25));
        const rr = 5 + r() * 16;
        g.fillStyle = r() > 0.8 ? '#9aa3ad' : '#e39a6a';
        g.strokeStyle = 'rgba(90,40,20,0.65)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.ellipse(x, y, rr, rr * (0.6 + r() * 0.3), r() * 3, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      // dark topsoil + roots band
      g.fillStyle = '#6e3b1d';
      g.fillRect(0, 0, w, yOf(0.16));
      g.strokeStyle = '#4b2712';
      g.lineWidth = 3;
      for (let i = 0; i < 24; i++) {
        const x = r() * w;
        g.beginPath();
        g.moveTo(x, yOf(0.1));
        g.quadraticCurveTo(x + (r() - 0.5) * 30, yOf(0.22), x + (r() - 0.5) * 40, yOf(0.3 + r() * 0.15));
        g.stroke();
      }
      // grass lip
      g.fillStyle = '#4fae34';
      g.fillRect(0, 0, w, yOf(0.05));
      // ink line between soil & sand
      const sandY = yOf(depth * 0.78);
      g.fillStyle = '#ecc57d';
      g.beginPath();
      g.moveTo(0, sandY);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, sandY + Math.sin(x * 0.02) * 10);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(0, sandY);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, sandY + Math.sin(x * 0.02) * 10);
      g.stroke();
      for (let i = 0; i < 26; i++) {
        g.fillStyle = r() > 0.6 ? '#d9a95e' : '#f6dca4';
        g.beginPath();
        g.ellipse(r() * w, sandY + 20 + r() * (h - sandY - 30), 6 + r() * 12, 4 + r() * 6, 0, 0, Math.PI * 2);
        g.fill();
      }
    }, { wrap: true });
  },

  wood(color = '#b8773e', repeat = [1, 1], key = 'wood') {
    return canvasTex(`${key}_${color}`, 512, 512, (g, w, h) => {
      const r = rng(hashStr(color));
      const base = new THREE.Color(color);
      const planks = 6;
      for (let i = 0; i < planks; i++) {
        const c = base.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08);
        g.fillStyle = `#${c.getHexString()}`;
        g.fillRect(0, (i * h) / planks, w, h / planks);
        g.strokeStyle = 'rgba(70,35,12,0.35)';
        g.lineWidth = 2;
        for (let k = 0; k < 5; k++) {
          const y = (i * h) / planks + 8 + r() * (h / planks - 16);
          g.beginPath();
          g.moveTo(0, y);
          for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + k * 2 + i) * 3);
          g.stroke();
        }
        g.strokeStyle = 'rgba(40,20,8,0.85)';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(0, (i * h) / planks);
        g.lineTo(w, (i * h) / planks);
        g.stroke();
        const sx = r() * w;
        g.beginPath();
        g.moveTo(sx, (i * h) / planks);
        g.lineTo(sx, ((i + 1) * h) / planks);
        g.stroke();
        // nails
        g.fillStyle = 'rgba(40,20,8,0.7)';
        for (const nx of [sx - 12, sx + 12]) {
          g.beginPath();
          g.arc(nx, (i * h) / planks + 12, 3, 0, Math.PI * 2);
          g.arc(nx, ((i + 1) * h) / planks - 12, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }, { repeat });
  },

  roofTiles(color = '#c9462d', repeat = [3, 2]) {
    return canvasTex(`roof_${color}`, 256, 256, (g, w, h) => {
      const base = new THREE.Color(color);
      g.fillStyle = `#${base.clone().offsetHSL(0, 0, -0.12).getHexString()}`;
      g.fillRect(0, 0, w, h);
      const rows = 5;
      const cols = 5;
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = -1; cc <= cols; cc++) {
          const x = (cc + (rr % 2) * 0.5) * (w / cols);
          const y = rr * (h / rows);
          g.fillStyle = `#${base.clone().offsetHSL(0, 0, ((rr + cc) % 2) * 0.04).getHexString()}`;
          g.strokeStyle = 'rgba(60,15,8,0.8)';
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + w / cols, y);
          g.lineTo(x + w / cols, y + h / rows * 0.7);
          g.quadraticCurveTo(x + w / cols / 2, y + (h / rows) * 1.15, x, y + (h / rows) * 0.7);
          g.closePath();
          g.fill();
          g.stroke();
          g.fillStyle = 'rgba(255,220,200,0.25)';
          g.fillRect(x + 6, y + 6, 8, h / rows * 0.45);
        }
      }
    }, { repeat });
  },

  plaster(color = '#f5efe3', band = '#2f6fb3', repeat = [1, 1]) {
    return canvasTex(`plaster_${color}_${band}`, 256, 256, (g, w, h) => {
      const r = rng(5);
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        g.fillStyle = `rgba(120,100,80,${0.03 + r() * 0.05})`;
        g.beginPath();
        g.arc(r() * w, r() * h, 2 + r() * 8, 0, Math.PI * 2);
        g.fill();
      }
      if (band) {
        g.fillStyle = band;
        g.fillRect(0, h * 0.78, w, h * 0.22);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(0, h * 0.78, w, 5);
      }
    }, { repeat });
  },

  sand(repeat = [6, 6]) {
    return canvasTex('sand', 512, 512, (g, w, h) => {
      const r = rng(31);
      g.fillStyle = '#f2d08a';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(255,236,180,0.45)' : 'rgba(214,168,96,0.25)';
        g.beginPath();
        g.ellipse(r() * w, r() * h, 30 + r() * 60, 10 + r() * 20, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 1200; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(180,130,70,0.35)' : 'rgba(255,250,230,0.5)';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
    }, { repeat });
  },

  water(repeat = [3, 3], dark = false) {
    return canvasTex(`water_${dark}`, 256, 256, (g, w, h) => {
      const r = rng(41);
      g.fillStyle = dark ? '#2b6c9e' : '#55bdf0';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const x = r() * w;
        const y = r() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 14, y - 8, x + 28, y);
        g.stroke();
      }
    }, { repeat });
  },

  rug() {
    return canvasTex('rug', 512, 512, (g, w, h) => {
      const cols = ['#3f6f3a', '#c98a3a', '#2f4f7a', '#8b3a2e', '#d9b45a', '#456b3d'];
      for (let i = 0; i < 18; i++) {
        const rad = (w / 2) * (1 - i / 18);
        g.fillStyle = cols[i % cols.length];
        g.beginPath();
        g.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(20,10,5,0.35)';
        g.lineWidth = 3;
        g.setLineDash([10, 7]);
        g.beginPath();
        g.arc(w / 2, h / 2, rad - 6, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
    }, { wrap: false });
  },

  straw() {
    return canvasTex('straw', 256, 256, (g, w, h) => {
      g.fillStyle = '#e8c368';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(150,100,30,0.55)';
      g.lineWidth = 3;
      for (let y = 0; y < h; y += 12) {
        for (let x = (y / 12) % 2 ? 0 : 12; x < w; x += 24) {
          g.strokeRect(x, y, 12, 12);
        }
      }
    }, { repeat: [3, 1] });
  },

  copacabana(repeat = [4, 1]) {
    return canvasTex('copacabana', 512, 256, (g, w, h) => {
      g.fillStyle = '#f7f3ea';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b1b1f';
      for (let k = 0; k < 3; k++) {
        const y0 = k * (h / 3);
        g.beginPath();
        g.moveTo(0, y0 + h / 6);
        for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + h / 6 + Math.sin((x / w) * Math.PI * 4) * (h / 10));
        for (let x = w; x >= 0; x -= 8) g.lineTo(x, y0 + h / 6 + h / 9 + Math.sin((x / w) * Math.PI * 4) * (h / 10));
        g.closePath();
        g.fill();
      }
    }, { repeat });
  },

  stoneTiles(color = '#d9cdb8', repeat = [6, 3]) {
    return canvasTex(`stone_${color}`, 512, 512, (g, w, h) => {
      const r = rng(77);
      g.fillStyle = '#7b6c58';
      g.fillRect(0, 0, w, h);
      const base = new THREE.Color(color);
      const rows = 4;
      for (let rr = 0; rr < rows; rr++) {
        let x = rr % 2 ? -64 : 0;
        while (x < w) {
          const ww = 96 + r() * 80;
          g.fillStyle = `#${base.clone().offsetHSL(0, 0, (r() - 0.5) * 0.07).getHexString()}`;
          g.beginPath();
          g.roundRect(x + 4, rr * (h / rows) + 4, ww - 8, h / rows - 8, 10);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.18)';
          g.fillRect(x + 10, rr * (h / rows) + 10, ww - 30, 6);
          x += ww;
        }
      }
    }, { repeat });
  },

  text(text, { w = 512, h = 256, bg = '#f8f1dc', fg = '#1d1412', border = '#1d1412', font = 'Lilita One', size = 110, sub = null, subColor = '#c0392b' } = {}) {
    return canvasTex(`txt_${text}_${bg}_${fg}_${sub}`, w, h, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = border;
      g.lineWidth = 18;
      g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const lines = String(text).split('\n');
      const sz = Math.min(size, (h * 0.8) / (lines.length + (sub ? 0.7 : 0)));
      g.font = `${sz}px "${font}", "Arial Black", Impact, sans-serif`;
      lines.forEach((ln, i) => {
        const y = h / 2 + (i - (lines.length - 1) / 2) * sz * 0.98 - (sub ? sz * 0.3 : 0);
        g.fillText(ln, w / 2, y, w * 0.86);
      });
      if (sub) {
        g.fillStyle = subColor;
        g.font = `${sz * 0.62}px "${font}", "Arial Black", sans-serif`;
        g.fillText(sub, w / 2, h / 2 + sz * 0.62 * lines.length, w * 0.86);
      }
    }, { wrap: false });
  },

  clockFace(hour = 9, minute = 0) {
    return canvasTex(`clock_${hour}_${minute}`, 512, 512, (g, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      g.fillStyle = '#fbf6e9';
      g.beginPath();
      g.arc(cx, cy, w / 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = INK;
      g.font = '84px "Lilita One", "Arial Black", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const [n, a] of [[12, -90], [3, 0], [6, 90], [9, 180]]) {
        const rad = (a * Math.PI) / 180;
        g.fillText(String(n), cx + Math.cos(rad) * 180, cy + Math.sin(rad) * 180);
      }
      for (let i = 0; i < 12; i++) {
        if (i % 3 === 0) continue;
        const a = (i / 12) * Math.PI * 2;
        g.beginPath();
        g.arc(cx + Math.cos(a) * 190, cy + Math.sin(a) * 190, 9, 0, Math.PI * 2);
        g.fill();
      }
      const ha = ((hour % 12) / 12 + minute / 720) * Math.PI * 2 - Math.PI / 2;
      const ma = (minute / 60) * Math.PI * 2 - Math.PI / 2;
      g.lineCap = 'round';
      g.strokeStyle = INK;
      g.lineWidth = 22;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ha) * 110, cy + Math.sin(ha) * 110);
      g.stroke();
      g.strokeStyle = '#c0392b';
      g.lineWidth = 14;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ma) * 165, cy + Math.sin(ma) * 165);
      g.stroke();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(cx, cy, 20, 0, Math.PI * 2);
      g.fill();
    }, { wrap: false });
  },

  nightSea() {
    return canvasTex('nightsea', 2048, 768, (g, w, h) => {
      const r = rng(99);
      const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#0b1d4a');
      sky.addColorStop(0.6, '#1d3f86');
      sky.addColorStop(1, '#3d6bb3');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h * 0.62);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(255,255,240,${0.4 + r() * 0.6})`;
        const s = r() * 2.6 + 0.6;
        g.beginPath();
        g.arc(r() * w, r() * h * 0.5, s, 0, Math.PI * 2);
        g.fill();
      }
      // moon + halo
      const mx = w * 0.72;
      const my = h * 0.16;
      const halo = g.createRadialGradient(mx, my, 10, mx, my, 160);
      halo.addColorStop(0, 'rgba(255,250,220,0.75)');
      halo.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = halo;
      g.fillRect(mx - 170, my - 170, 340, 340);
      g.fillStyle = '#fff8d8';
      g.beginPath();
      g.arc(mx, my, 46, 0, Math.PI * 2);
      g.fill();
      // clouds
      g.fillStyle = 'rgba(60,90,150,0.55)';
      for (let i = 0; i < 9; i++) {
        const cx = r() * w;
        const cy = h * (0.25 + r() * 0.25);
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.ellipse(cx + k * 40, cy + Math.sin(k) * 10, 70, 26, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
      // distant cliffs
      g.fillStyle = '#1b2f5c';
      g.beginPath();
      g.moveTo(0, h * 0.62);
      for (let x = 0; x <= w * 0.3; x += 40) g.lineTo(x, h * 0.62 - 40 - Math.abs(Math.sin(x * 0.01)) * 70);
      g.lineTo(w * 0.3, h * 0.62);
      g.fill();
      // sea
      const sea = g.createLinearGradient(0, h * 0.62, 0, h);
      sea.addColorStop(0, '#2a5aa0');
      sea.addColorStop(1, '#0f2a5c');
      g.fillStyle = sea;
      g.fillRect(0, h * 0.62, w, h * 0.38);
      g.strokeStyle = 'rgba(190,220,255,0.55)';
      g.lineWidth = 3;
      for (let i = 0; i < 160; i++) {
        const x = r() * w;
        const y = h * 0.64 + r() * h * 0.34;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 18, y - 6, x + 36, y);
        g.stroke();
      }
      // moon reflection
      g.fillStyle = 'rgba(255,245,200,0.35)';
      for (let i = 0; i < 14; i++) g.fillRect(mx - 40 + r() * 80 - i * 2, h * 0.64 + i * 18, 40 + r() * 50, 5);
      // ships
      const ship = (x, y, s, col) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x - 90 * s, y);
        g.lineTo(x + 90 * s, y);
        g.lineTo(x + 70 * s, y + 26 * s);
        g.lineTo(x - 75 * s, y + 26 * s);
        g.fill();
        g.fillStyle = '#f2efe6';
        g.fillRect(x - 40 * s, y - 34 * s, 70 * s, 34 * s);
        g.fillStyle = '#2a2a2a';
        g.fillRect(x + 6 * s, y - 62 * s, 16 * s, 28 * s);
        g.fillStyle = '#ffd36b';
        for (let k = 0; k < 4; k++) g.fillRect(x - 34 * s + k * 16 * s, y - 24 * s, 8 * s, 8 * s);
      };
      ship(w * 0.18, h * 0.66, 0.8, '#c0392b');
      ship(w * 0.55, h * 0.68, 1.1, '#b83227');
      ship(w * 0.9, h * 0.65, 0.6, '#2f3d5c');
    }, { wrap: true });
  }
};

// ===========================================================================
// PROPS
// ===========================================================================
const g3 = () => new THREE.Group();

function blobGeo(r, detail = 2) {
  return new THREE.IcosahedronGeometry(r, detail);
}

export const KIT = {
  tree({ palette = 'green', seed = 1, scale = 1 } = {}) {
    const r = rng(seed);
    const pal = {
      green: ['#4fae3e', '#63c24a', '#3f9a35'],
      yellow: ['#f4c51f', '#ffd93d', '#e9b30f'],
      pink: ['#f28bb6', '#f7a8c9', '#e46f9f'],
      dark: ['#2f7d3a', '#3a8f45', '#25693a'],
      autumn: ['#e8803a', '#f2a03d', '#cf5f2a']
    }[palette] || ['#4fae3e', '#63c24a', '#3f9a35'];
    const grp = g3();
    const trunk = tm(new THREE.CylinderGeometry(0.16, 0.26, 2.0, 10), '#8a5a33', { t: 0.035, pos: [0, 1.0, 0] });
    grp.add(trunk);
    const br = tm(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 8), '#8a5a33', { t: 0.03, pos: [0.25, 1.75, 0], rot: [0, 0, -0.7] });
    grp.add(br);
    const blobs = [[0, 2.55, 0, 0.95], [-0.65, 2.25, 0.15, 0.68], [0.7, 2.3, 0.1, 0.72], [0.1, 3.15, -0.05, 0.68], [-0.3, 2.85, 0.45, 0.55], [0.45, 2.85, 0.42, 0.5]];
    for (const [x, y, z, rad] of blobs) {
      const col = pal[Math.floor(r() * pal.length)];
      grp.add(tm(blobGeo(rad * (0.92 + r() * 0.16)), col, { t: 0.045, pos: [x, y, z] }));
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  palm({ seed = 2, scale = 1, height = 3.4 } = {}) {
    const r = rng(seed);
    const grp = g3();
    const segs = 7;
    let x = 0;
    for (let i = 0; i < segs; i++) {
      const y = (i + 0.5) * (height / segs);
      x = Math.sin(i * 0.35) * 0.25;
      grp.add(tm(new THREE.CylinderGeometry(0.13 - i * 0.008, 0.16 - i * 0.008, height / segs + 0.02, 9), i % 2 ? '#9a6a3c' : '#a8794a', { t: 0.03, pos: [x, y, 0] }));
    }
    const top = new THREE.Group();
    top.position.set(x, height, 0);
    for (let i = 0; i < 8; i++) {
      const leaf = tm(new THREE.SphereGeometry(1, 14, 8), i % 2 ? '#3fae4a' : '#56c25a', { t: 0.035 });
      leaf.scale.set(0.22, 0.05, 1.15);
      const holder = new THREE.Group();
      holder.rotation.y = (i / 8) * Math.PI * 2 + r() * 0.3;
      leaf.position.set(0, -0.25, 0.95);
      leaf.rotation.x = 0.45;
      holder.add(leaf);
      top.add(holder);
    }
    for (let i = 0; i < 3; i++) {
      top.add(tm(new THREE.SphereGeometry(0.11, 10, 8), '#6b4a2a', { t: 0.02, pos: [Math.cos(i * 2.1) * 0.12, -0.12, Math.sin(i * 2.1) * 0.12] }));
    }
    grp.add(top);
    grp.userData.swayTarget = top;
    grp.scale.setScalar(scale);
    return grp;
  },

  bush({ color = '#4caf3e', seed = 3, scale = 1, flowers = null } = {}) {
    const r = rng(seed);
    const grp = g3();
    for (const [x, y, z, rad] of [[0, 0.35, 0, 0.45], [-0.42, 0.25, 0.05, 0.33], [0.42, 0.27, 0.02, 0.35]]) {
      grp.add(tm(blobGeo(rad), new THREE.Color(color).offsetHSL(0, 0, (r() - 0.5) * 0.06).getStyle(), { t: 0.03, pos: [x, y, z] }));
    }
    if (flowers) {
      for (let i = 0; i < 6; i++) {
        grp.add(tm(new THREE.SphereGeometry(0.06, 8, 6), flowers, { t: 0.015, pos: [(r() - 0.5) * 1.0, 0.35 + r() * 0.35, 0.3 + r() * 0.15] }));
      }
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  flowers({ count = 30, w = 8, d = 3, seed = 4 } = {}) {
    const r = rng(seed);
    const grp = g3();
    const cols = ['#ff6fa8', '#ffd23f', '#ffffff', '#b07cff', '#ff8a3d'];
    const geo = new THREE.SphereGeometry(0.055, 8, 6);
    const stemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4);
    const stemMat = toonMat('#2f7d2a');
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * w;
      const z = (r() - 0.5) * d;
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(x, 0.08, z);
      grp.add(stem);
      grp.add(tm(geo, cols[Math.floor(r() * cols.length)], { t: 0.014, pos: [x, 0.17, z], shadow: false }));
    }
    return grp;
  },

  grassTufts({ count = 24, w = 8, d = 2, seed = 5, color = '#4db33a' } = {}) {
    const r = rng(seed);
    const grp = g3();
    const geo = new THREE.ConeGeometry(0.045, 0.28, 5);
    for (let i = 0; i < count; i++) {
      const tuft = g3();
      tuft.position.set((r() - 0.5) * w, 0, (r() - 0.5) * d);
      for (let k = 0; k < 4; k++) {
        const blade = tm(geo, k % 2 ? color : '#68c94c', { t: 0.012, shadow: false });
        blade.position.set((k - 1.5) * 0.04, 0.12, 0);
        blade.rotation.z = (k - 1.5) * 0.22;
        tuft.add(blade);
      }
      grp.add(tuft);
    }
    return grp;
  },

  rock({ size = 0.4, color = '#9aa3ad', seed = 6 } = {}) {
    const r = rng(seed);
    const m = tm(new THREE.IcosahedronGeometry(size, 1), color, { t: 0.025 });
    m.scale.set(1.2 + r() * 0.3, 0.6 + r() * 0.2, 1 + r() * 0.2);
    m.rotation.y = r() * 3;
    m.position.y = size * 0.3;
    const grp = g3();
    grp.add(m);
    return grp;
  },

  fence({ length = 10, spacing = 1.25, color = '#a8743f', height = 1.0 } = {}) {
    const grp = g3();
    const n = Math.max(2, Math.round(length / spacing) + 1);
    const postGeo = new RoundedBoxGeometry(0.16, height + 0.15, 0.16, 2, 0.03);
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + (i * length) / (n - 1);
      grp.add(tm(postGeo, color, { t: 0.025, pos: [x, (height + 0.15) / 2, 0] }));
    }
    const railGeo = new RoundedBoxGeometry(length + 0.3, 0.12, 0.08, 2, 0.03);
    const wood = TEX.wood(color, [length / 2, 0.25], 'rail');
    for (const y of [height * 0.42, height * 0.85]) {
      grp.add(tm(railGeo, '#ffffff', { map: wood, t: 0.025, pos: [0, y, 0.09] }));
    }
    return grp;
  },

  farmhouse({ wall = '#f5efe3', band = '#2f6fb3', roof = '#c9462d', door = '#2f6fb3', scale = 1 } = {}) {
    const grp = g3();
    const W = 4.2;
    const H = 2.3;
    const D = 3.0;
    const body = tm(new THREE.BoxGeometry(W, H, D), '#ffffff', { map: TEX.plaster(wall, band, [1, 1]), t: 0.04, pos: [0, H / 2, 0] });
    grp.add(body);
    // roof prism
    const sh = new THREE.Shape();
    sh.moveTo(-D / 2 - 0.35, 0);
    sh.lineTo(D / 2 + 0.35, 0);
    sh.lineTo(0, 1.35);
    sh.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(sh, { depth: W + 0.5, bevelEnabled: false });
    roofGeo.translate(0, 0, -(W + 0.5) / 2);
    roofGeo.rotateY(Math.PI / 2);
    const roofMesh = tm(roofGeo, '#ffffff', { map: TEX.roofTiles(roof, [1.2, 1.2]), t: 0.045, pos: [0, H, 0] });
    grp.add(roofMesh);
    // door + windows
    grp.add(tm(new RoundedBoxGeometry(0.75, 1.35, 0.1, 2, 0.04), door, { t: 0.025, pos: [-0.9, 0.68, D / 2 + 0.03] }));
    grp.add(tm(new THREE.SphereGeometry(0.05, 8, 6), '#f2c14e', { t: 0.012, pos: [-0.65, 0.7, D / 2 + 0.1] }));
    for (const x of [0.55, 1.45]) {
      grp.add(tm(new RoundedBoxGeometry(0.72, 0.72, 0.08, 2, 0.03), door, { t: 0.025, pos: [x, 1.35, D / 2 + 0.03] }));
      grp.add(tm(new THREE.BoxGeometry(0.56, 0.56, 0.06), '#bfe6ff', { t: 0.012, pos: [x, 1.35, D / 2 + 0.06], emissive: '#7fc8ff', emissiveIntensity: 0.15 }));
      grp.add(basic(new THREE.BoxGeometry(0.05, 0.56, 0.02), INK, { pos: [x, 1.35, D / 2 + 0.1] }));
      grp.add(basic(new THREE.BoxGeometry(0.56, 0.05, 0.02), INK, { pos: [x, 1.35, D / 2 + 0.1] }));
    }
    // chimney
    grp.add(tm(new RoundedBoxGeometry(0.42, 0.9, 0.42, 2, 0.04), '#b9533a', { t: 0.03, pos: [1.2, H + 1.05, -0.4] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  shed({ color = '#c0392b', scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.BoxGeometry(2.2, 1.6, 1.8), color, { t: 0.035, pos: [0, 0.8, 0] }));
    const roof = tm(new THREE.BoxGeometry(2.6, 0.1, 2.3), '#cfd6dc', { t: 0.03, pos: [0, 1.75, 0], rot: [0.18, 0, 0] });
    grp.add(roof);
    for (let i = 0; i < 6; i++) grp.add(basic(new THREE.BoxGeometry(0.03, 0.12, 2.3), '#9aa4ad', { pos: [-1.1 + i * 0.44, 1.8, 0], rot: [0.18, 0, 0] }));
    grp.add(tm(new THREE.BoxGeometry(0.9, 1.2, 0.06), '#f5efe3', { t: 0.02, pos: [0, 0.6, 0.92] }));
    grp.add(basic(new THREE.BoxGeometry(0.85, 0.05, 0.02), INK, { pos: [0, 0.6, 0.96], rot: [0, 0, 0.9] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  hills({ palette = ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'] } = {}) {
    const grp = g3();
    const defs = [
      [-16, -34, 18, 7, 9, 0],
      [8, -38, 22, 8.5, 10, 1],
      [26, -32, 14, 6, 8, 2],
      [-4, -26, 15, 4.2, 7, 3],
      [14, -24, 12, 3.6, 6, 0]
    ];
    for (const [x, z, rx, ry, rz, ci] of defs) {
      const col = palette[ci % palette.length];
      const mesh = tm(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', {
        map: TEX.field(col, new THREE.Color(col).offsetHSL(0, 0.02, 0.06).getStyle(), [5, 4]),
        t: 0.02,
        shadow: false
      });
      mesh.scale.set(rx, ry, rz);
      mesh.position.set(x, -0.2, z);
      grp.add(mesh);
      // small round trees on hill
      const r = rng(ci + x);
      for (let i = 0; i < 3; i++) {
        const tx = x + (r() - 0.5) * rx * 0.9;
        const tz = z + rz * 0.35;
        const ty = ry * Math.sqrt(Math.max(0.05, 1 - Math.pow((tx - x) / rx, 2) - 0.12)) - 0.2;
        const t = KIT.bush({ color: '#3f9a35', seed: i + ci * 7, scale: 1.6 });
        t.position.set(tx, ty - 0.2, tz);
        grp.add(t);
      }
    }
    return grp;
  },

  cloud({ scale = 1, seed = 7 } = {}) {
    const r = rng(seed);
    const grp = g3();
    const pts = [[0, 0, 0, 0.9], [-0.95, -0.18, 0.05, 0.62], [0.95, -0.15, 0, 0.68], [-0.4, 0.35, -0.1, 0.6], [0.45, 0.3, 0.1, 0.62]];
    for (const [x, y, z, rad] of pts) {
      const m = tm(blobGeo(rad * (0.9 + r() * 0.2), 2), '#ffffff', { t: 0.05, shadow: false, receive: false, emissive: '#eaf4ff', emissiveIntensity: 0.35 });
      m.position.set(x, y, z);
      grp.add(m);
    }
    grp.scale.set(scale, scale * 0.85, scale * 0.7);
    return grp;
  },

  duck({ mallard = false, scale = 1, color = '#9b6b3f' } = {}) {
    const grp = g3();
    const t = 0.018;
    const body = tm(new THREE.SphereGeometry(1, 20, 14), color, { t });
    body.scale.set(0.24, 0.17, 0.33);
    body.position.y = 0.16;
    grp.add(body);
    const tail = tm(new THREE.ConeGeometry(0.09, 0.2, 10), new THREE.Color(color).offsetHSL(0, 0, -0.08).getStyle(), { t, pos: [0, 0.26, -0.33], rot: [-2.2, 0, 0] });
    grp.add(tail);
    for (const s of [-1, 1]) {
      const wing = tm(new THREE.SphereGeometry(1, 14, 10), new THREE.Color(color).offsetHSL(0, 0, -0.1).getStyle(), { t: 0.014 });
      wing.scale.set(0.05, 0.11, 0.22);
      wing.position.set(s * 0.22, 0.2, -0.04);
      wing.rotation.x = 0.25;
      grp.add(wing);
      grp.add(basic(new THREE.BoxGeometry(0.02, 0.05, 0.12), '#2f5fd0', { pos: [s * 0.272, 0.2, -0.05] }));
    }
    const headGrp = g3();
    headGrp.position.set(0, 0.36, 0.24);
    const neck = tm(new THREE.CylinderGeometry(0.075, 0.1, 0.18, 10), mallard ? '#1f7a3a' : color, { t, pos: [0, -0.06, -0.02] });
    headGrp.add(neck);
    const head = tm(new THREE.SphereGeometry(0.13, 16, 12), mallard ? '#1f7a3a' : color, { t, pos: [0, 0.07, 0] });
    headGrp.add(head);
    if (mallard) headGrp.add(basic(new THREE.TorusGeometry(0.085, 0.018, 6, 16), '#ffffff', { pos: [0, -0.08, -0.01], rot: [Math.PI / 2, 0, 0] }));
    const beak = tm(new THREE.SphereGeometry(1, 12, 8), '#f59e0b', { t: 0.014 });
    beak.scale.set(0.065, 0.03, 0.1);
    beak.position.set(0, 0.04, 0.15);
    headGrp.add(beak);
    for (const s of [-1, 1]) {
      headGrp.add(basic(new THREE.SphereGeometry(0.03, 8, 6), '#ffffff', { pos: [s * 0.085, 0.1, 0.085] }));
      headGrp.add(basic(new THREE.SphereGeometry(0.02, 8, 6), INK, { pos: [s * 0.1, 0.105, 0.1] }));
    }
    grp.add(headGrp);
    grp.userData.head = headGrp;
    grp.scale.setScalar(scale);
    return grp;
  },

  duckling({ scale = 1 } = {}) {
    const d = KIT.duck({ color: '#ffd23f', scale: 0.55 * scale });
    return d;
  },

  shovel({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), '#a8743f', { t: 0.018, pos: [0, 0.6, 0] }));
    grp.add(tm(new RoundedBoxGeometry(0.22, 0.05, 0.05, 2, 0.02), '#a8743f', { t: 0.015, pos: [0, 1.2, 0] }));
    const blade = tm(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#aeb8c2', { t: 0.02, side: THREE.DoubleSide });
    blade.scale.set(0.16, 0.26, 0.05);
    blade.rotation.x = Math.PI;
    blade.position.y = 0.02;
    grp.add(blade);
    grp.scale.setScalar(scale);
    return grp;
  },

  bucket({ color = '#e03b3b', scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 16, 1, true), color, { t: 0.02, pos: [0, 0.16, 0], side: THREE.DoubleSide }));
    grp.add(tm(new THREE.CircleGeometry(0.15, 16), new THREE.Color(color).offsetHSL(0, 0, -0.15).getStyle(), { outline: false, pos: [0, 0.01, 0], rot: [-Math.PI / 2, 0, 0] }));
    grp.add(basic(new THREE.TorusGeometry(0.2, 0.012, 6, 20, Math.PI), '#7b8794', { pos: [0, 0.32, 0] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  sign({ text = 'PLACA', sub = null, w = 1.4, h = 0.8, bg = '#f8f1dc', fg = '#1d1412', post = true, scale = 1 } = {}) {
    const grp = g3();
    const tex = TEX.text(text, { bg, fg, sub, w: 512, h: Math.round(512 * (h / w)) });
    const board = tm(new RoundedBoxGeometry(w, h, 0.08, 2, 0.03), '#a8743f', { t: 0.03, pos: [0, post ? 1.3 : h / 2, 0] });
    grp.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.9), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(0, post ? 1.3 : h / 2, 0.045);
    grp.add(face);
    if (post) grp.add(tm(new RoundedBoxGeometry(0.12, 1.3, 0.12, 2, 0.03), '#8a5a33', { t: 0.025, pos: [0, 0.65, -0.02] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  clock({ hour = 9, minute = 0, post = true, scale = 1 } = {}) {
    const grp = g3();
    const y = post ? 2.1 : 0;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshToonMaterial({ map: TEX.clockFace(hour, minute), gradientMap: null }));
    face.position.set(0, y, 0.035);
    grp.add(face);
    const rim = tm(new THREE.TorusGeometry(0.45, 0.06, 10, 40), '#c9963a', { t: 0.022, pos: [0, y, 0.03] });
    grp.add(rim);
    grp.add(tm(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 32), '#7a5a2a', { t: 0.02, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] }));
    if (post) {
      grp.add(tm(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 10), '#c9963a', { t: 0.02, pos: [0, 0.85, -0.05] }));
      grp.add(tm(new THREE.CylinderGeometry(0.25, 0.3, 0.08, 16), '#c9963a', { t: 0.02, pos: [0, 0.04, -0.05] }));
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  lighthouseLamp({ scale = 1, on = true } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.55, 0.7, 0.9, 20), '#2f4a3f', { t: 0.03, pos: [0, 0.45, 0] }));
    grp.add(tm(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 24), '#c9963a', { t: 0.025, pos: [0, 0.96, 0] }));
    const lens = g3();
    lens.position.y = 1.75;
    const glass = on ? '#ffcf5a' : '#c8b27a';
    for (let i = 0; i < 9; i++) {
      const y = (i - 4) * 0.16;
      const rr = 0.62 - Math.abs(i - 4) * 0.045;
      lens.add(tm(new THREE.TorusGeometry(rr, 0.065, 8, 32), glass, { t: 0.012, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], emissive: on ? '#ffb02e' : null, emissiveIntensity: on ? 0.9 : 0 }));
    }
    const core = tm(new THREE.SphereGeometry(0.38, 20, 14), on ? '#fff3c4' : '#d8cfb0', { t: 0.02, emissive: on ? '#ffe08a' : null, emissiveIntensity: on ? 1.4 : 0 });
    lens.add(core);
    grp.add(lens);
    grp.add(tm(new THREE.CylinderGeometry(0.42, 0.62, 0.22, 20), '#c9963a', { t: 0.025, pos: [0, 2.6, 0] }));
    grp.add(tm(new THREE.ConeGeometry(0.42, 0.4, 20), '#2f4a3f', { t: 0.025, pos: [0, 2.9, 0] }));
    grp.add(tm(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), '#c9963a', { t: 0.02, pos: [0, 3.8, 0] }));
    const glow = glowSprite('#ffc15a', 4.2, on ? 0.95 : 0);
    glow.position.y = 1.75;
    grp.add(glow);
    grp.userData.glow = glow;
    grp.userData.core = core;
    grp.userData.lens = lens;
    grp.scale.setScalar(scale);
    return grp;
  },

  lever({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new RoundedBoxGeometry(0.55, 0.8, 0.45, 2, 0.05), '#24486e', { t: 0.025, pos: [0, 0.4, 0] }));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.42), new THREE.MeshBasicMaterial({ map: TEX.text('ON\nOFF', { bg: '#f1e6c8', size: 120 }) }));
    plate.position.set(0, 0.42, 0.231);
    grp.add(plate);
    grp.add(tm(new THREE.TorusGeometry(0.2, 0.06, 8, 12), '#8a6a2a', { t: 0.015, pos: [0, 0.9, 0], rot: [0, Math.PI / 2, 0] }));
    const arm = g3();
    arm.position.set(0, 0.9, 0);
    arm.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8), '#6b6f75', { t: 0.012, pos: [0, 0.3, 0] }));
    arm.add(tm(new THREE.SphereGeometry(0.08, 12, 8), '#d63a2f', { t: 0.015, pos: [0, 0.62, 0] }));
    arm.rotation.z = -0.5;
    grp.add(arm);
    grp.userData.arm = arm;
    grp.scale.setScalar(scale);
    return grp;
  },

  stool({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), '#9a5b2e', { t: 0.02, pos: [0, 0.62, 0] }));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      grp.add(tm(new THREE.CylinderGeometry(0.025, 0.03, 0.62, 6), '#7a4520', { t: 0.012, pos: [Math.cos(a) * 0.18, 0.31, Math.sin(a) * 0.18], rot: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12] }));
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  mug({ color = '#2f6fb3', scale = 1, steam = true } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.08, 0.075, 0.16, 14), color, { t: 0.014, pos: [0, 0.08, 0] }));
    grp.add(tm(new THREE.TorusGeometry(0.045, 0.014, 6, 12), color, { t: 0.01, pos: [0.085, 0.085, 0], rot: [0, 0, 0] }));
    grp.add(basic(new THREE.CircleGeometry(0.07, 14), '#5a3216', { pos: [0, 0.161, 0], rot: [-Math.PI / 2, 0, 0] }));
    if (steam) {
      for (let i = 0; i < 2; i++) {
        const s = glowSprite('#ffffff', 0.16, 0.35);
        s.blending = THREE.NormalBlending;
        s.position.set(i * 0.04 - 0.02, 0.28 + i * 0.1, 0);
        grp.add(s);
      }
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  barrel({ color = '#9a5b2e', scale = 1 } = {}) {
    const grp = g3();
    const geo = new THREE.CylinderGeometry(0.38, 0.38, 0.95, 18);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const k = 1 + 0.12 * (1 - Math.pow(y / 0.475, 2));
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    geo.computeVertexNormals();
    grp.add(tm(geo, '#ffffff', { map: TEX.wood(color, [2, 1], 'barrel'), t: 0.025, pos: [0, 0.475, 0] }));
    for (const y of [0.15, 0.8]) grp.add(basic(new THREE.TorusGeometry(0.4, 0.02, 6, 24), '#3d3d42', { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  crate({ scale = 1, color = '#b8813f' } = {}) {
    const grp = g3();
    grp.add(tm(new RoundedBoxGeometry(0.8, 0.8, 0.8, 2, 0.04), '#ffffff', { map: TEX.wood(color, [1, 1], 'crate'), t: 0.025, pos: [0, 0.4, 0] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  lifebuoy({ scale = 1 } = {}) {
    const grp = g3();
    const n = 8;
    for (let i = 0; i < n; i++) {
      grp.add(tm(new THREE.TorusGeometry(0.4, 0.11, 10, 8, (Math.PI * 2) / n + 0.01), i % 2 ? '#ffffff' : '#e8452c', { t: 0.012, rot: [0, 0, (i / n) * Math.PI * 2] }));
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  shipWheel({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.TorusGeometry(0.6, 0.05, 8, 32), '#8a4f24', { t: 0.018 }));
    grp.add(tm(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 14), '#c9963a', { t: 0.015, rot: [Math.PI / 2, 0, 0] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = tm(new THREE.CylinderGeometry(0.025, 0.035, 1.5, 6), '#8a4f24', { t: 0.012 });
      spoke.rotation.z = a;
      grp.add(spoke);
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  umbrella({ colors = ['#e8452c', '#ffffff'], scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), '#f1f1f1', { t: 0.015, pos: [0, 1.1, 0] }));
    const n = 8;
    for (let i = 0; i < n; i++) {
      grp.add(tm(new THREE.ConeGeometry(1.2, 0.45, 2, 1, true, (i / n) * Math.PI * 2, (Math.PI * 2) / n), colors[i % colors.length], { t: 0.02, pos: [0, 2.25, 0], side: THREE.DoubleSide }));
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  lifeguardTower({ scale = 1 } = {}) {
    const grp = g3();
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      grp.add(tm(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), '#f1f1f1', { t: 0.018, pos: [x, 0.9, z] }));
    }
    grp.add(tm(new RoundedBoxGeometry(1.6, 0.12, 1.6, 2, 0.03), '#f1f1f1', { t: 0.02, pos: [0, 1.8, 0] }));
    grp.add(tm(new RoundedBoxGeometry(1.4, 1.0, 1.3, 2, 0.05), '#e8452c', { t: 0.03, pos: [0, 2.35, 0] }));
    grp.add(tm(new THREE.BoxGeometry(0.9, 0.45, 0.05), '#bfe6ff', { t: 0.012, pos: [0, 2.45, 0.66] }));
    grp.add(tm(new RoundedBoxGeometry(1.7, 0.14, 1.6, 2, 0.04), '#f1f1f1', { t: 0.02, pos: [0, 2.92, 0] }));
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: TEX.text('+', { bg: '#e8452c', fg: '#ffffff', size: 380, border: '#e8452c', w: 256, h: 256 }) }));
    cross.position.set(0.5, 2.15, 0.66);
    grp.add(cross);
    grp.scale.setScalar(scale);
    return grp;
  },

  towel({ colors = ['#3b82f6', '#ffffff'], scale = 1 } = {}) {
    const grp = g3();
    for (let i = 0; i < 5; i++) {
      grp.add(tm(new THREE.BoxGeometry(0.22, 0.02, 1.6), colors[i % 2], { outline: false, pos: [-0.44 + i * 0.22, 0.012, 0] }));
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  boat({ color = '#e8452c', scale = 1 } = {}) {
    const grp = g3();
    const hull = tm(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color, { t: 0.03, side: THREE.DoubleSide });
    hull.scale.set(0.6, 0.4, 1.4);
    hull.position.y = 0.35;
    grp.add(hull);
    grp.add(tm(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), '#8a5a33', { t: 0.015, pos: [0, 1.1, 0] }));
    const sail = tm(new THREE.ConeGeometry(0.5, 1.3, 3), '#ffffff', { t: 0.02, pos: [0, 1.25, 0.25] });
    sail.scale.z = 0.05;
    grp.add(sail);
    grp.scale.setScalar(scale);
    return grp;
  },

  lighthouseTower({ scale = 1, lit = true } = {}) {
    const grp = g3();
    for (let i = 0; i < 5; i++) {
      grp.add(tm(new THREE.CylinderGeometry(0.95 - (i + 1) * 0.08, 0.95 - i * 0.08, 1.2, 20), i % 2 ? '#f5efe3' : '#d63a2f', { t: 0.04, pos: [0, 0.6 + i * 1.2, 0] }));
    }
    grp.add(tm(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 20), '#2f3d5c', { t: 0.03, pos: [0, 6.06, 0] }));
    grp.add(tm(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 16), '#fff3c4', { t: 0.03, pos: [0, 6.5, 0], emissive: lit ? '#ffd36b' : null, emissiveIntensity: lit ? 1.2 : 0 }));
    grp.add(tm(new THREE.ConeGeometry(0.6, 0.6, 16), '#d63a2f', { t: 0.03, pos: [0, 7.2, 0] }));
    if (lit) {
      const glow = glowSprite('#ffd36b', 3.2, 0.9);
      glow.position.y = 6.5;
      grp.add(glow);
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  rug({ radius = 1.6 } = {}) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), toonMat('#ffffff', { map: TEX.rug() }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    m.receiveShadow = true;
    const grp = g3();
    grp.add(m);
    return grp;
  },

  building({ color = '#5b8def', w = 3, h = 5, d = 2.5, floors = 4, scale = 1, roofColor = null } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.BoxGeometry(w, h, d), color, { t: 0.04, pos: [0, h / 2, 0] }));
    grp.add(tm(new THREE.BoxGeometry(w + 0.2, 0.2, d + 0.2), roofColor || new THREE.Color(color).offsetHSL(0, 0, -0.12).getStyle(), { t: 0.03, pos: [0, h + 0.1, 0] }));
    const cols = Math.max(1, Math.floor(w / 1.1));
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const x = -w / 2 + (c + 0.5) * (w / cols);
        const y = 0.9 + f * ((h - 1.2) / floors);
        grp.add(tm(new THREE.BoxGeometry(0.55, 0.65, 0.06), '#cfe9ff', { t: 0.018, pos: [x, y, d / 2 + 0.02] }));
      }
    }
    grp.scale.setScalar(scale);
    return grp;
  },

  well({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.7, 0.75, 0.8, 20, 1, true), '#9aa3ad', { t: 0.03, pos: [0, 0.4, 0], side: THREE.DoubleSide, map: TEX.stoneTiles('#b8bec6', [3, 1]) }));
    grp.add(basic(new THREE.CircleGeometry(0.68, 20), '#1d3a5c', { pos: [0, 0.6, 0], rot: [-Math.PI / 2, 0, 0] }));
    for (const x of [-0.7, 0.7]) grp.add(tm(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), '#8a5a33', { t: 0.02, pos: [x, 1.2, 0] }));
    grp.add(tm(new THREE.ConeGeometry(1.1, 0.6, 4), '#c9462d', { t: 0.03, pos: [0, 2.2, 0], rot: [0, Math.PI / 4, 0] }));
    grp.scale.setScalar(scale);
    return grp;
  },

  moon({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.SphereGeometry(1, 24, 16), '#fff3c4', { t: 0.05, emissive: '#ffe9a0', emissiveIntensity: 1.0, shadow: false }));
    const glow = glowSprite('#fff1b8', 6, 0.6);
    grp.add(glow);
    grp.scale.setScalar(scale);
    return grp;
  },

  stars({ count = 120, seed = 8, radius = 60 } = {}) {
    const r = rng(seed);
    const geo = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI - Math.PI;
      const e = 0.15 + r() * 1.1;
      pts.push(Math.cos(a) * Math.cos(e) * radius, Math.sin(e) * radius, Math.sin(a) * Math.cos(e) * radius);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const pts3 = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fffbe6', size: 0.35, fog: false }));
    const grp = g3();
    grp.add(pts3);
    return grp;
  },

  coin({ scale = 1 } = {}) {
    const grp = g3();
    grp.add(tm(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 24), '#f5c518', { t: 0.02, rot: [Math.PI / 2, 0, 0], emissive: '#b8860b', emissiveIntensity: 0.2 }));
    grp.scale.setScalar(scale);
    return grp;
  },

  egg({ scale = 1, color = '#bfe3ff' } = {}) {
    const grp = g3();
    const m = tm(new THREE.SphereGeometry(0.16, 14, 10), color, { t: 0.016, pos: [0, 0.2, 0] });
    m.scale.set(1, 1.3, 1);
    grp.add(m);
    grp.scale.setScalar(scale);
    return grp;
  }
};

/** Build a kit prop by name (returns null if unknown). */
export function buildKitProp(name, opts = {}) {
  const fn = KIT[name];
  if (!fn) return null;
  return fn(opts);
}

export { ink };
