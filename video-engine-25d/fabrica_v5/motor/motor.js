// Motor por batidas: le episodio.json + tempos.json. Nenhum tema fica no codigo.
import { THREE, V, M, mat, esf, grupo, clamp, mix, rnd, EASE } from './base.js';
import * as BASICAS from './pecas.js';
import * as UNIVERSAIS from './universal.js';
import * as NICHO from './nicho.js';
import { brilho, mat as mt, caixa } from './base.js';
const PECAS = { ...BASICAS, ...UNIVERSAIS, ...NICHO };
const q = new URLSearchParams(location.search), $ = i => document.getElementById(i);
const [ep, tp] = await Promise.all(['episodio.json', 'tempos.json'].map(f => `../${q.get('ep') ? q.get('ep') + '/' : ''}${f}`).map(u => fetch(u).then(r => r.json())));
const bat = Object.fromEntries(tp.batidas.map(b => [b.id, b]));
/** "batida", "batida/3" (4a palavra), "+0.2" opcional, ou segundos. */
export const quando = r => { if (typeof r === 'number') return r; const m = /^([a-z]+)(?:\/(\d+))?([+-][\d.]+)?$/.exec(r), b = m && bat[m[1]]; if (!b) throw Error('tempo invalido: ' + r); if (m[2] && !b.palavras[+m[2]]) throw Error('palavra inexistente: ' + r); return (m[2] ? b.palavras[+m[2]][1] : b.ini) + +(m[3] || 0); };
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, preserveDrawingBuffer: true }); R.setSize(1080, 1920, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 9 / 16, .1, 400);
const hemi = new THREE.HemisphereLight('#dff1ff', '#c79a72', 1.9), sol = new THREE.DirectionalLight('#fff0d2', 2.6), contra = new THREE.DirectionalLight('#9ecbff', .7); contra.position.set(-4, 3, -6);
sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; S.add(hemi, sol, sol.target, contra);
const ceuU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, n: { value: 0 } };
const ceu = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: 1, depthWrite: false, uniforms: ceuU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 a,b;uniform float n;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 void main(){vec3 c=mix(b,a,smoothstep(-.02,.42,d.y));vec2 p=d.xy*70.;vec2 i=floor(p),f=fract(p)-.5;float s=step(.93,h(i))*smoothstep(.16,.02,length(f));c+=s*n*.9*step(.02,d.y);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }` })); S.add(ceu);
const nuvens = [0, 1, 2, 3, 4].map(i => { const g = grupo([0, 1, 2, 3].map(j => M(esf([.8, 1.35, 1.1, .65][j] + rnd(i, j) * .3, 20), '#fff', [(j - 1.5) * 1.15, [0, .5, .25, -.05][j], rnd(i, j)], .05))); g.position.set((i - 2) * 9, 11 + rnd(i) * 6, -34); g.scale.y = .8; S.add(g); return g; });
// objetos
const obj = {}; for (const o of ep.objetos) { if (!PECAS[o.tipo]) throw Error('peca desconhecida: ' + o.tipo); const p = PECAS[o.tipo](o.opc || {}); if (o.altura) { try { p.upd({}, 0, {}); } catch (e) { /* peca sem estado inicial */ } p.g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p.g), s = o.altura / Math.max(.01, b.max.y - b.min.y), w = grupo(p.g); p.g.scale.setScalar(s); p.g.position.y = -b.min.y * s; p.g = w; p.alt = o.altura; } S.add(p.g); obj[o.id] = { ...p, k: {} }; for (const [n, v] of Object.entries({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, esc: 1, ver: 1, ...(o.ini || {}) })) obj[o.id].k[n] = [{ t: -1, d: 0, v }]; }
for (const a of ep.acoes.map(a => ({ ...a, t: quando(a.em) })).sort((a, b) => a.t - b.t)) { const o = obj[a.alvo]; if (!o) throw Error('alvo inexistente: ' + a.alvo); for (const [n, v] of Object.entries(a.faz)) (o.k[n] ||= [{ t: -1, d: 0, v: typeof v === 'number' ? 0 : v }]).push({ t: a.t, d: a.dur || 0, v, c: a.curva || 'suave' }); }
function val(ks, t, i = ks.length - 1) { if (!ks) return undefined; while (i > 0 && ks[i].t > t) i--; const k = ks[i]; if (i === 0 || typeof k.v !== 'number' || !k.d || t >= k.t + k.d) return k.v; return mix(val(ks, k.t, i - 1), k.v, EASE[k.c]((t - k.t) / k.d)); }
const ctxDe = o => { const f = (n, t) => { const ks = o.k[n] || [{ t: -1 }]; let i = ks.length - 1; while (i > 0 && ks[i].t > t) i--; return [ks, i]; }; return { em: (n, t) => val(o.k[n], t) ?? 0, desde: n => f(n, ctxT)[0][f(n, ctxT)[1]].t, antes: n => { const [ks, i] = f(n, ctxT); return ks[Math.max(0, i - 1)].v; }, noite: 0 }; }; let ctxT = 0; for (const o of Object.values(obj)) o.ctx = ctxDe(o);
// camera
const cams = ep.camera.map(c => ({ ...c, t: quando(c.em) })).sort((a, b) => a.t - b.t);
const alvoCam = (c, t) => { const s = c.segue ? obj[c.segue] : 0, o = s ? [val(s.k.x, t) * (c.sx ?? 1), val(s.k.y, t), 0] : [0, 0, 0], u = Math.max(0, t - c.t), d = c.deriva || [0, 0, 0]; return [...c.pos.map((v, i) => v + o[i] + d[i] * u), ...c.olhar.map((v, i) => v + o[i]), c.fov || 42]; };
const evCam = (t, i) => { const c = cams[i], a = alvoCam(c, t); if (i === 0 || !c.dur || t >= c.t + c.dur) return a; const k = EASE[c.curva || 'suave']((t - c.t) / c.dur); return evCam(t, i - 1).map((v, j) => mix(v, a[j], k)); };
// textos
const txts = (ep.textos || []).map(x => ({ ...x, t: quando(x.em) })); const tremor = (ep.tremores || []).map(x => ({ ...x, t: quando(x.em) }));
const falas = tp.batidas.flatMap(b => { const g = []; let c = []; b.palavras.forEach((w, i) => { c.push(w); const ch = c.map(x => x[0]).join(' ').length, nx = b.palavras[i + 1]; if (!nx || /[.,!?:]$/.test(w[0]) || c.length >= 3 || ch + nx[0].length > 17) { g.push(c); c = []; } }); return g; });
const cor = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k), ult = {}; const html = (id, h) => { if (ult[id] !== h) $(id).innerHTML = ult[id] = h; };
window.DUR = tp.duracao;
const ES = ep.estilo || {}; document.body.className = 'es-' + (ES.nome || 'padrao'); if (ES.filtro) $('c').style.filter = ES.filtro; $('vin').style.opacity = ES.vinheta ?? 0;
const HUD = (ep.hud || []).map(h => ({ ...h, t: quando(h.em) })), nf = v => Math.round(v).toLocaleString('pt-BR');
function hudNicho(t) { let H = ''; for (const h of HUD) { if (t < h.t || t > h.t + h.dur) continue; const u = t - h.t, k = EASE.mola(clamp(u / .22)) * EASE.suave(clamp((h.t + h.dur - t) / .1));
  if (h.tipo === 'contador') { const f = EASE.suave(clamp(u / (h.conta || h.dur * .75))), v = h.de * h.ate > 0 && h.ate / h.de > 50 ? h.de * Math.pow(h.ate / h.de, f) : mix(h.de, h.ate, f); H += `<div class="cont" style="transform:translateX(-50%) scale(${k})"><b style="font-size:${Math.min(150, 1150 / (h.pre + nf(h.ate) + h.pos).length * 1.15)}px">${h.pre}${nf(v)}${h.pos}</b></div>`; }
  if (h.tipo === 'balao') H += `<div class="balao" style="left:${h.x}%;top:${h.y}%;transform:translate(-50%,-100%) scale(${k})">${h.texto}<i style="left:${h.rabo || 50}%"></i></div>`;
  if (h.tipo === 'chat') { H += `<div class="fone" style="transform:translateX(-50%) translateY(${(1 - EASE.sai(clamp(u / .3))) * 1500}px)"><div class="topo"><span>${h.nome[0]}</span>${h.nome}<small>online</small></div>${h.msgs.map((m, i) => { const tm = .3 + i * h.passo, a = clamp((u - tm) / .18); return a <= 0 ? (u > tm - .45 && !m.eu ? '<div class="msg digita">•••</div>' : '') : `<div class="msg ${m.eu ? 'eu' : ''}" style="transform:scale(${EASE.mola(a)})">${m.t}</div>`; }).join('')}</div>`; }
  if (h.tipo === 'barras') { const c = l => { const v = h[l]; const f = EASE.sai(clamp((t - v.t) / .35)), x = mix(v.de, v.ate, f), b = mix(v.de, v.ate, EASE.suave(clamp((t - v.t - .35) / .6))); return `<div class="lado ${l}"><em>${v.nome}</em><div class="bar"><u style="width:${b}%"></u><s style="width:${x}%;background:${x > 50 ? '#3ddc5a' : x > 22 ? '#ffc928' : '#ff3d3d'}"></s></div></div>`; }; H += `<div class="vs">${c('a')}<div class="x">VS</div>${c('b')}</div>`; }
  if (h.tipo === 'carimbo') { const z = mix(2.6, 1, EASE.sai(clamp(u / .16))); H += `<div class="carimbo" style="opacity:${clamp(u / .06)};transform:translateX(-50%) rotate(-9deg) scale(${z})">${h.texto}</div>`; }
  if (h.tipo === 'rotulo') H += `<div class="rot" style="top:${h.y}%;transform:translateX(-50%) scale(${k})">${h.texto}</div>`;
  if (h.tipo === 'flash') H += `<div style="position:absolute;inset:0;background:${h.cor || '#fff'};opacity:${(1 - u / h.dur) * .9}"></div>`;
 } html('hud', H); }
// efeitos que valem para qualquer objeto: gelo (bloco) e brilho (halo)
function extra(o, p) { const h = o.alt || 1.6; if (p.gelo > .01) { o.gel ||= (() => { const m = M(caixa(h * 1.15, h * 1.15, h * .9, .15), mt('#9fe4ff', { transparent: true, opacity: .5, roughness: .05, depthWrite: false }), [0, h * .55, 0], .02); m.renderOrder = 5; o.g.add(m); return m; })(); o.gel.visible = true; o.gel.scale.set(1, p.gelo, 1); } else if (o.gel) o.gel.visible = false;
  if (p.brilho > .01) { o.bri ||= (() => { const b = brilho(p.corBrilho || '#ffe27a', h * 3, 0); b.position.set(0, h * .5, .3); o.g.add(b); return b; })(); o.bri.material.opacity = .42 * p.brilho; } else if (o.bri) o.bri.material.opacity = 0; }
const ondeX = x => (ep.lugares || []).reduce((a, l) => !a || Math.abs(l.x - x) < Math.abs(a.x - x) ? l : a, null);
window.quadro = t => {
  ctxT = t; const P = {}; for (const [id, o] of Object.entries(obj)) P[id] = Object.fromEntries(Object.entries(o.k).map(([n, ks]) => [n, val(ks, t)]));
  let ic = cams.length - 1; while (ic > 0 && cams[ic].t > t) ic--; const aqui = ondeX(alvoCam(cams[ic], t)[3]); const a = P.ambiente || {}, n = Math.max(a.noite || 0, aqui?.noite || 0), fim = a.entardecer || 0;
  for (const [id, o] of Object.entries(obj)) { const p = P[id]; o.ctx.noite = n; o.g.visible = p.ver > .5; if (!o.livre) { o.g.position.set(p.x, p.y, p.z); o.g.rotation.set(p.rx, p.ry, p.rz); const e = Math.max(.0001, p.esc); o.g.scale.set(e * (p.ex ?? 1), e * Math.max(.001, p.ey ?? 1), e * (p.ex ?? 1)); } if (!o.livre && p.treme) { o.g.position.x += .05 * p.treme * Math.sin(t * 71); o.g.rotation.z += .03 * p.treme * Math.sin(t * 59); } extra(o, p); if (o.g.visible) o.upd(p, t, o.ctx); }
  ceuU.a.value.copy(cor(aqui?.ceu[0] || '#2f9df0', '#0b1440', n * (aqui?.escuro ? 0 : 1))).lerp(new THREE.Color('#6a4fb0'), fim * (1 - n)); ceuU.b.value.copy(cor(aqui?.ceu[1] || '#cdeeff', '#33408f', n * (aqui?.escuro ? 0 : 1))).lerp(new THREE.Color('#ff9a5c'), fim * (1 - n * .7)); ceuU.n.value = Math.max(n, aqui?.estrelas ? 1 : 0);
  hemi.intensity = mix(1.9, 1.15, n); hemi.color.copy(cor(aqui?.mar ? '#8fd6ff' : '#dff1ff', '#8ba0ff', n)); sol.intensity = mix(2.6, 1.15, n); sol.color.copy(cor(aqui?.mar ? '#bfeaff' : '#fff0d2', '#9db4ff', n)); nuvens.forEach((g, i) => { g.position.x = (i - 2) * 9 + t * .35; g.visible = n < .6 && !aqui?.escuro; if (aqui) g.position.x += aqui.x; });
  let i = cams.length - 1; while (i > 0 && cams[i].t > t) i--; const c = evCam(t, i); let sx = 0, sy = 0; for (const s of tremor) { const k = (t - s.t) / s.dur; if (k >= 0 && k < 1) { const f = s.forca * (1 - k); sx += f * Math.sin(t * 83); sy += f * Math.sin(t * 97 + 1); } }
  cam.position.set(c[0] + sx, c[1] + sy, c[2]); cam.fov = c[6]; cam.updateProjectionMatrix(); cam.lookAt(c[3] + sx * .6, c[4] + sy * .6, c[5]); ceu.position.set(cam.position.x, 0, 0);
  sol.target.position.set(c[3], c[4], 0); sol.position.set(c[3] + 5, c[4] + 12, 11); contra.target = sol.target; const lar = cam.position.z > 16 ? 26 : 9; if (sol.shadow.camera.right !== lar) { Object.assign(sol.shadow.camera, { left: -lar, right: lar, top: lar, bottom: -lar }); sol.shadow.camera.updateProjectionMatrix(); }
  R.render(S, cam);
  const f = falas.find((g, j) => t >= g[0][1] - .04 && t < (falas[j + 1] ? falas[j + 1][0][1] - .04 : 1e9));
  html('leg', f ? f.map(w => { const at = t >= w[1] - .03 && t < w[2] + .06; return `<span class="${at ? 'on' : ''}">${w[0]}</span>`; }).join(' ') : '');
  html('txt', txts.filter(x => t >= x.t && t < x.t + x.dur).map(x => { const k = EASE.mola(clamp((t - x.t) / .22)), s = clamp((x.t + x.dur - t) / .12); return `<div class="tx" style="top:${x.y ?? 15}%;color:${x.cor || '#ffd23f'};font-size:${x.tam || 128}px;transform:translateX(-50%) rotate(${x.rot ?? -3}deg) scale(${(k * s).toFixed(3)})">${x.texto}${x.sub ? `<small>${x.sub}</small>` : ''}</div>`; }).join(''));
  hudNicho(t); const h = P.medidor; html('med', h && h.ver > .5 ? `<div class="md"><b>${Math.round(h.metros).toLocaleString('pt-BR')} m</b><i style="background:hsl(${mix(200, 8, clamp((h.temp - 20) / 420))},90%,55%)">${Math.round(h.temp)} °C</i></div>` : '');
};
await document.fonts.load('80px Lilita'); window.quadro(+(q.get('t') || 0)); window.PRONTO = true;
if (q.get('tocar')) { const a = new Audio('../audio/mix.wav'); document.onclick = () => a.play(); (function l() { window.quadro(a.currentTime); requestAnimationFrame(l); })(); }
