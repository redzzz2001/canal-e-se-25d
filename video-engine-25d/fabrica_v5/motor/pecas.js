// Biblioteca de pecas. Cada fabrica devolve {g, upd(p,t,ctx)}; p = propriedades animaveis ja avaliadas.
import { THREE, V, M, mat, metal, luzido, caixa, cil, esf, grupo, brilho, Membro, clamp, mix, rnd, tinta, EASE } from './base.js';
const P = Math.PI, C = s => new THREE.Color(s);

/* ---------- SOLO EM CORTE: camadas livres, buraco, agua e lava por shader ---------- */
const SOLO = `
uniform float uProf,uLarg,uT,uFundo,uLava,uNoite; uniform vec3 uCor[6]; uniform float uY[6]; uniform vec3 uTopo; varying vec3 vP;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1)*.3+ns(p*4.3)*.15;}
vec2 pedra(vec2 p,float s){vec2 g=floor(p/s);float b=9.,id=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 c=g+vec2(i,j);float r=h1(c);if(r<.5)continue;
 vec2 o=(c+.5+.5*(vec2(h1(c+3.),h1(c+9.))-.5))*s,d=p-o;float a=r*40.;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.y*=1.5;float e=length(d)-s*(.08+.17*h1(c+5.));if(e<b){b=e;id=r;}}return vec2(b,id);}
float buraco(vec2 p){float w=uLarg+.10*sin(p.y*2.3)+.05*sin(p.y*6.1);float lat=abs(p.x)-w;float b=-(p.y+uProf)+.35*pow(clamp(abs(p.x)/max(w,.01),0.,1.),3.);return max(lat,b);}
vec3 lava(vec2 p){float n=fb(p*.9+vec2(uT*.35,uT*.2)+fb(p*1.3-uT*.25)*1.6);vec3 c=mix(vec3(.55,.03,.0),vec3(1.,.30,.02),smoothstep(.28,.5,n));c=mix(c,vec3(1.,.82,.25),smoothstep(.52,.7,n));return c*1.25;}
`;
export function solo({ camadas, topo = '#5fb83a', lavaY = -46, larg = 1.15, esp = 1.6, ext = 40, neve = false }) {
  const u = { uProf: { value: 0 }, uLarg: { value: larg }, uT: { value: 0 }, uLava: { value: lavaY }, uNoite: { value: 0 }, uTopo: { value: C(topo) },
    uCor: { value: camadas.map(c => C(c[1])) }, uY: { value: camadas.map(c => c[0]) } };
  const mk = fundo => new THREE.ShaderMaterial({ uniforms: { ...u, uFundo: { value: fundo } }, side: 2,
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: SOLO + `void main(){vec2 p=vP.xy;float d=buraco(p);
     float ly=uLava+.5*sin(p.x*.7+1.)+.25*sin(p.x*1.9);bool lv=p.y<ly;
     if(uFundo<.5&&d<0.&&!lv)discard;
     vec3 c=uCor[0];float borda=9.;for(int i=1;i<6;i++){float y=uY[i]+.22*sin(p.x*1.1+float(i)*2.)+.1*sin(p.x*3.1+float(i));if(p.y<y)c=uCor[i];borda=min(borda,abs(p.y-y));}
     c*=.90+.2*fb(p*vec2(1.2,2.6));
     vec2 s=pedra(p,1.5);if(s.x<0.){c=mix(c*1.28+.04,c*.72,step(.78,s.y));c*=1.-.25*smoothstep(-.12,0.,s.x);}if(abs(s.x)<.022)c*=.35;
     vec2 s2=pedra(p+7.,.6);if(s2.x<0.)c*=1.16;
     if(borda<.035)c*=.4;
     float q=exp(-(p.y-ly)*.13);c=mix(c,c*vec3(1.5,.62,.4)+vec3(.30,.04,0.),clamp(q,0.,1.)*step(ly,p.y));
     if(lv){c=lava(p);if(ly-p.y<.10)c=vec3(1.,.93,.55);}
     if(uFundo>.5){c*=lv?1.:.50;}
     else{float g=.30+.10*abs(sin(p.x*4.2))+.06*sin(p.x*9.);if(p.y>-g)c=uTopo*(p.y>-g+.04?(.80+.5*clamp((p.y+g)/g,0.,1.)*.5):.25);
      if(d<.05&&!lv)c=vec3(.13,.07,.05);else if(d<.17&&!lv)c*=.72;}
     if(!lv)c*=mix(vec3(1.),vec3(.30,.36,.62),uNoite*exp(p.y*.12));
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
     }` });
  const pl = () => new THREE.PlaneGeometry(ext * 2, 74).translate(0, -37, 0);
  const frente = new THREE.Mesh(pl(), mk(0)), fundo = new THREE.Mesh(pl(), mk(1)); fundo.position.z = -esp;
  const mg = mat(topo, { side: 2 }); mg.onBeforeCompile = s => { s.uniforms.uProf = u.uProf; s.uniforms.uLarg = u.uLarg;
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = 'varying vec3 vW;uniform float uProf,uLarg;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float e=(vW.x*vW.x)/(uLarg*uLarg*1.12)+(vW.z*vW.z)/${(esp * esp).toFixed(2)};if(uProf>.02&&e<1.)discard;if(uProf>.02&&e<1.22)diffuseColor.rgb*=.45;
      diffuseColor.rgb*=.95+.07*step(.0,sin(vW.z*1.3+sin(vW.x*.6)));`); };
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(ext * 2, 60).rotateX(-P / 2).translate(0, 0, -30), mg); chao.receiveShadow = true;
  const g = grupo(frente, fundo, chao);
  // tufos e flores na beira
  if (!neve) { const n = 150, tg = new THREE.ConeGeometry(.05, .3, 4).translate(0, .13, 0), im = new THREE.InstancedMesh(tg, mat('#7fd04c'), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { let x = (rnd(i) - .5) * 15; if (Math.abs(x) < 1.7) x += Math.sign(x || 1) * 1.8; o.position.set(x, 0, -.1 - rnd(i, 2) * 4); o.rotation.z = (rnd(i, 3) - .5) * .7; o.scale.setScalar(.6 + rnd(i, 4) * .8); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } g.add(im);
    for (let i = 0; i < 16; i++) { let x = (rnd(i, 7) - .5) * 9; if (Math.abs(x) < 1.8) x += Math.sign(x) * 1.9; const c = ['#fff', '#ffd23f', '#ff8fb8'][i % 3]; g.add(grupo(M(esf(.075, 10), c, [x, .2, -.3 - rnd(i, 8) * 2.5], .012), M(esf(.035, 8), '#f59e0b', [x, .22, -.23 - rnd(i, 8) * 2.5], 0))); } }
  const agua = M(new THREE.PlaneGeometry(1, 1, 40, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, uN: { value: -99 } },
    vertexShader: 'varying vec3 vP;uniform float uLarg,uProf,uN;void main(){vP=vec3(position.x*uLarg*2.4,mix(-uProf-.3,uN,position.y+.5),0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}',
    fragmentShader: SOLO + `uniform float uN;void main(){vec2 p=vP.xy;if(buraco(p)>-.02)discard;float y=uN+.07*sin(p.x*4.+uT*6.)+.04*sin(p.x*9.-uT*8.);if(p.y>y)discard;
     float d=y-p.y;vec3 c=mix(vec3(.16,.62,.93),vec3(.03,.25,.60),clamp(d*.3,0.,1.));c+=.12*smoothstep(.55,.75,fb(p*3.+uT*.6));gl_FragColor=vec4(d<.07?vec3(.93,1.,1.):c,d<.07?1.:.74);}` }), [0, 0, -.06], 0); agua.castShadow = false; agua.renderOrder = 3; agua.frustumCulled = false; g.add(agua);
  return { g, upd(p, t, ctx) { u.uNoite.value = ctx.noite; u.uProf.value = p.prof ?? 0; u.uLarg.value = p.larg ?? larg; u.uT.value = t; agua.material.uniforms.uN.value = p.agua ?? -99; agua.visible = (p.agua ?? -99) > -(p.prof ?? 0) + .05; } };
}

/* ---------- PERSONAGEM parametrico com poses por alvos de mao/pe ---------- */
export function pessoa({ pele = '#b9744a', roupa = '#e8467c', detalhe = '#ffe3ec', cabelo = '#ded8e6', bobes = '#ff77b7', sapato = '#35c3b1', oculos = true, estilo = 'vo', chapeu = '', penteado = 'curto', barba = false, calca = '', traje = '', avental: av = estilo === 'vo' }) {
  const corpo = M(new THREE.LatheGeometry([[0, 0], [.47, .02], [.5, .1], [.43, .45], [.33, .78], [.24, .98], [0, 1.03]].map(a => new THREE.Vector2(...a)), 30), roupa);
  const bolas = grupo(); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = .12 + (i / 26) * .72, r = mix(.505, .335, clamp((y - .1) / .68)); bolas.add(M(esf(.045, 8), detalhe, [Math.sin(a) * r, y, Math.cos(a) * r], 0)); }
  const avental = M(new THREE.LatheGeometry([[.475, .1], [.445, .35], [.375, .62]].map(a => new THREE.Vector2(...a)), 16, -.62, 1.24), mat(detalhe, { side: 2 }), [0, .0, .035], .0);
  const veste = new THREE.Group(); if (estilo !== 'vo') { const cc = calca || '#2b3550';
    veste.add(M(new THREE.LatheGeometry([[.3, -.02], [.485, .0], [.512, .1], [.478, .33]].map(a => new THREE.Vector2(...a)), 30), mat(cc, { side: 2 }), [0, 0, 0], .012), M(new THREE.TorusGeometry(.472, .035, 8, 30), '#3a2418', [0, .34, 0], 0, [P / 2, 0, 0]), M(caixa(.13, .1, .05, .02), metal('#ffd23f'), [0, .34, .48], .01));
    if (traje === 'terno') { const b = M(new THREE.ConeGeometry(.2, .55, 3), '#ffffff', [0, .7, .27], .0, [-.28, 0, P]); b.scale.z = .25; veste.add(b, M(new THREE.ConeGeometry(.065, .42, 4), detalhe, [0, .66, .36], .012, [-.28, 0, 0])); for (const s of [-1, 1]) veste.add(M(caixa(.1, .5, .05, .02), roupa, [s * .16, .72, .31], .014, [-.28, 0, s * .32])); }
    else if (traje === 'jaleco') veste.add(M(caixa(.05, .6, .04, .01), '#9fb3bd', [0, .62, .385], 0, [-.26, 0, 0]), M(caixa(.16, .16, .03, .02), '#9fd0e0', [.2, .55, .36], .01, [-.2, .4, 0]));
    else { veste.add(M(new THREE.TorusGeometry(.235, .045, 8, 26), detalhe, [0, .96, 0], .01, [P / 2, 0, 0])); for (let i = 0; i < 3; i++) veste.add(M(esf(.032, 8), detalhe, [0, .8 - i * .15, .305 + i * .05], .006)); } }
  avental.visible = av; bolas.visible = estilo === 'vo'; const torso = grupo(corpo, bolas, avental, veste), cab = new THREE.Group();
  const cr = M(esf(.43, 30), pele); cr.scale.set(1, .96, .93); cab.add(cr);
  const hair = M(new THREE.SphereGeometry(.46, 28, 16, 0, 2 * P, 0, P * .5), cabelo, [0, .05, -.045]); hair.rotation.x = -.42; if (penteado !== 'careca') cab.add(hair);
  if (penteado === 'curto' && !chapeu) for (let i = 0; i < 6; i++) cab.add(M(new THREE.ConeGeometry(.12, .26, 8), cabelo, [-.27 + i * .11, .41 - Math.abs(i - 2.5) * .035, .2], .016, [.9, 0, .5 - i * .2]));
  if (penteado === 'longo') { const l = M(esf(.44, 22), cabelo, [0, -.18, -.16]); l.scale.set(1.08, 1.25, .7); cab.add(l); }
  if (penteado === 'crespo') for (let i = 0; i < 16; i++) cab.add(M(esf(.17, 12), cabelo, [Math.sin(i * 2.4) * .36, .28 + (i % 4) * .08, -.08 + Math.cos(i * 2.4) * .3], .018));
  if (barba) { const b = M(esf(.3, 18), cabelo, [0, -.3, .16]); b.scale.set(1.05, .8, .75); cab.add(b); }
  const H = { coroa: () => { const g = grupo(M(cil(.33, .3, .22, 20, true), metal('#ffc928', { side: 2 }), [0, .46, 0])); for (let i = 0; i < 7; i++) g.add(M(new THREE.ConeGeometry(.075, .2, 6), metal('#ffc928'), [Math.sin(i * .9) * .32, .65, Math.cos(i * .9) * .32], .014)); return g; },
    obra: () => grupo(M(new THREE.SphereGeometry(.47, 24, 12, 0, 2 * P, 0, P / 2), '#ffcf1f', [0, .12, 0]), M(cil(.55, .55, .05, 26), '#ffcf1f', [0, .13, .06])), cartola: () => grupo(M(cil(.3, .28, .5, 24), '#26222c', [0, .62, 0]), M(cil(.5, .5, .05, 26), '#26222c', [0, .38, 0]), M(cil(.305, .3, .1, 24), '#d8383f', [0, .45, 0], 0)),
    farao: () => { const g = grupo(M(new THREE.SphereGeometry(.49, 24, 14, 0, 2 * P, 0, P * .55), '#2f6fd0', [0, .08, -.06])); for (const s of [-1, 1]) g.add(M(caixa(.2, .75, .24, .06), '#ffc928', [s * .45, -.25, .02])); g.add(M(new THREE.TorusGeometry(.43, .045, 8, 26, P), metal('#ffc928'), [0, .2, .12], .012, [-.5, 0, 0]), M(new THREE.ConeGeometry(.06, .25, 8), metal('#ffc928'), [0, .42, .42], .012)); return g; },
    elmo: () => { const a = metal('#aab4c2'), g = grupo(M(new THREE.SphereGeometry(.5, 24, 14, 0, 2 * P, 0, P * .52), a, [0, .06, -.02]), M(caixa(.07, .32, .08, .02), a, [0, .05, .47], .014), M(esf(.1, 12), '#d8383f', [0, .62, -.05])); return g; },
    astronauta: () => grupo(M(esf(.62, 30), mat('#cfeeff', { transparent: true, opacity: .22, roughness: .05, depthWrite: false }), [0, .02, 0], 0), M(new THREE.TorusGeometry(.44, .09, 12, 30), '#f3f6fa', [0, -.42, 0], .02, [P / 2, 0, 0])), palha: () => grupo(M(cil(.27, .32, .28, 24), '#e7c26a', [0, .5, 0]), M(cil(.72, .72, .05, 28), '#e7c26a', [0, .36, 0])), bone: () => grupo(M(new THREE.SphereGeometry(.46, 24, 12, 0, 2 * P, 0, P / 2), detalhe, [0, .12, -.02]), M(caixa(.5, .05, .4, .02), detalhe, [0, .16, .5])), medico: () => grupo(M(new THREE.SphereGeometry(.46, 24, 12, 0, 2 * P, 0, P / 2), '#8fd6cf', [0, .14, -.04])), chifres: () => grupo(M(new THREE.SphereGeometry(.48, 24, 12, 0, 2 * P, 0, P / 2), metal('#8a93a2'), [0, .1, 0]), ...[-1, 1].map(s => M(new THREE.ConeGeometry(.1, .45, 12), '#f3ead2', [s * .5, .35, 0], .018, [0, 0, s * -.7]))) };
  if (H[chapeu]) cab.add(H[chapeu]());
  if (estilo === 'vo') for (const [x, y, z, r] of [[0, .47, .1, 0], [-.25, .41, .1, .4], [.25, .41, .1, -.4], [-.42, .2, -.02, 1], [.42, .2, -.02, -1], [0, .5, -.2, 0], [-.28, .4, -.22, .4], [.28, .4, -.22, -.4]])
    cab.add(M(cil(.095, .095, .25, 14), bobes, [x, y, z], .018, [0, 0, P / 2 + r]));
  for (const s of [-1, 1]) cab.add(M(esf(.09, 12), pele, [s * .43, -.03, 0], .018), estilo === 'vo' || penteado === 'longo' ? M(esf(.04, 10), '#ffd23f', [s * .46, -.14, .02], .01) : new THREE.Group());
  cab.add(M(esf(.075, 14), mat('#a5603a'), [0, -.05, .42], .014));
  const olhos = [], sobr = []; for (const s of [-1, 1]) {
    const o = M(esf(.115, 18), '#fff', [s * .165, .07, .335], .014); o.scale.z = .55; const pu = M(esf(.055, 12), '#20110d', [0, 0, .1], 0); const br = M(esf(.018, 8), '#fff', [.02, .025, .15], 0); o.add(pu, br); cab.add(o); olhos.push([o, pu, br]);
    const b = M(caixa(.17, .04, .04, .02), '#8d8399', [s * .17, .24, .385], .01); cab.add(b); sobr.push(b);
    if (oculos) cab.add(M(new THREE.TorusGeometry(.14, .018, 8, 26), '#7c2d5f', [s * .165, .07, .42], 0)); }
  if (oculos) cab.add(M(caixa(.07, .02, .02, .008), '#7c2d5f', [0, .09, .43], 0));
  const boca = M(esf(.1, 18), '#5b1020', [0, -.2, .36], .012); boca.scale.z = .3; const ling = M(esf(.05, 10), '#ff6f7d', [0, -.05, .07], 0); boca.add(ling); cab.add(boca);
  const arco = M(new THREE.TorusGeometry(.13, .02, 10, 24, P), '#4a0f1c', [0, -.17, .385], 0, [0, 0, P]), dentes = M(caixa(.17, .05, .03, .015), '#fff', [0, -.2, .385], .012); cab.add(arco, dentes);
  const suor = [0, 1, 2].map(i => { const m = M(esf(.05, 10), mat('#7fd8ff', { roughness: .2 }), [0, 0, 0], .01); cab.add(m); return m; });
  const B = [-1, 1].map(() => new Membro(.068, .36, roupa, pele, .1)), E = [-1, 1].map(() => new Membro(.085, .3, calca || pele, calca || pele, .05));
  const pes = [-1, 1].map(s => { const f = M(caixa(.21, .11, .36, .05), sapato); return f; });
  // itens de mao
  const pa = grupo(M(cil(.035, .035, 1.5, 10), '#b9793f', [0, .1, 0]), M(caixa(.26, .05, .07), '#b9793f', [0, .86, 0], .015)); const lam = M(caixa(.36, .46, .05, .04), metal('#aeb9c6'), [0, -.85, 0], .02); pa.add(lam);
  const balde = grupo(M(cil(.3, .21, .46, 24, true), mat('#2f8fe0', { side: 2 })), M(cil(.27, .27, .02, 24), luzido('#4cc4ff', .25), [0, .13, 0], 0), M(new THREE.TorusGeometry(.28, .02, 8, 24, P), '#ddd', [0, .22, 0], 0));
  const boia = M(new THREE.TorusGeometry(.52, .15, 14, 30), '#ffcf33', [0, .5, 0], .02, [P / 2, 0, 0]); for (let i = 0; i < 4; i++) { const f = M(new THREE.TorusGeometry(.52, .156, 12, 8, .5), '#ff4d5e', [0, 0, 0], 0, [0, 0, i * P / 2]); boia.add(f); }
  const g = grupo(torso, cab, ...B.map(b => b.g), ...E.map(e => e.g), pes, pa, balde, boia);
  const poses = {
    parada: t => ({ m: [[-.5, .55 + .02 * Math.sin(t * 3), .15], [.5, .55, .15]] }),
    cintura: t => ({ m: [[-.42, .5, .2], [.42, .5, .2]], fora: 1 }),
    cavar: t => { const c = (t * 2.1) % 1, k = c < .45 ? EASE.entra(c / .45) : 1 - EASE.sai((c - .45) / .55); const y = mix(1.05, .5, k), i = mix(-.1, .35, k); return { y: (1 - k) * .16, inc: mix(-.12, .34, k), m: [[-.12 + .1 * k, y + .12, .55], [.12, y - .25, .62]], pa: [.0, y - .28, .6, mix(.5, .05, k), mix(-.5, .12, k)], ag: k }; },
    panico: t => ({ y: .05 * Math.abs(Math.sin(t * 16)), m: [[-.78 + .08 * Math.sin(t * 23), 1.55, .2], [.78 + .1 * Math.sin(t * 21), 1.55, .2]], trem: 1 }),
    festa: t => { const k = Math.abs(Math.sin(t * 7)); return { y: k * .35, m: [[-.78, 1.5 + .2 * k, .2], [.78, 1.5 + .2 * k, .2]], pe: k }; },
    voar: t => ({ m: [[-.8, 1.2 + .25 * Math.sin(t * 19), .1], [.8, 1.2 + .25 * Math.cos(t * 19), .1]], solto: 1 }),
    boiar: t => ({ y: .06 * Math.sin(t * 4), m: [[-.66, .78 + .05 * Math.sin(t * 5), .25], [.66, .78 + .05 * Math.cos(t * 5), .25]], solto: .5, boia: 1 }),
    despejar: t => ({ inc: .18, m: [[.3, .98, .42], [.72, .82, .42]], balde: [.62, .98, .42] }),
    apontar: t => ({ m: [[-.42, .5, .2], [.78, 1.15 + .04 * Math.sin(t * 9), .35]] }),
    segurar: t => ({ inc: .05, m: [[-.2, .72, .55], [.2, .72, .55]], paMole: 1 })
  };
  const caras = { // [olho, pupila, sobr inclina, sobr altura, boca larg, boca alt, sorriso -1..1 (0 = boca aberta)]
    alegre: [1, 1, 0, .02, 1.5, .75, 0], esforco: [.72, 1, .45, -.05, 1.1, .28, -.5], susto: [1.35, .6, -.25, .09, .9, 1.5, 0], medo: [1.25, .7, -.5, .06, 1.5, .9, 0], malandra: [.62, 1.1, .5, -.04, 1.7, .42, 1.25], triste: [.9, 1, -.5, .03, .9, .3, -1], neutra: [1, 1, 0, 0, .8, .25, .8], orgulho: [.5, 1.1, -.1, .05, 1.6, .6, 1.2] };
  let hp = [];
  return { g, upd(p, t, ctx) {
    const d = clamp((t - ctx.desde('pose')) / .14), A = (poses[p.pose] || poses.parada)(t), Z = (poses[ctx.antes('pose')] || poses.parada)(t), k = EASE.suave(d);
    const n = (a, b) => mix(a || 0, b || 0, k), y = n(Z.y, A.y), inc = n(Z.inc, A.inc), solto = n(Z.solto, A.solto), ag = n(Z.ag, A.ag);
    const q = .36 + y - ag * .1, tr = (A.trem ? .02 * Math.sin(t * 70) : 0);
    torso.position.set(tr, q, 0); torso.rotation.x = inc * .8; const esq = 1 - ag * .06; torso.scale.set(1 + ag * .04, esq, 1 + ag * .04);
    cab.position.set(tr * 2, q + 1.28 * esq - Math.abs(inc) * .08, Math.sin(inc * .8) * 1.15); cab.rotation.set(inc * .35 + .03 * Math.sin(t * 5), (p.olhar || 0) * .6, .04 * Math.sin(t * 3.1) + tr * 2);
    for (const i of [0, 1]) { const s = i ? 1 : -1, a = V(...Z.m[i]), b = V(...A.m[i]); a.lerp(b, k); a.y += q - .36; 
      B[i].mira(V(s * .25 + tr, q + .86, Math.sin(inc * .8) * .8), a, V(s, -.3, -.5)); hp[i] = a;
      const pe = V(s * .2, .06 + solto * (.25 + .18 * Math.sin(t * 15 + i * P)) + n(Z.pe, A.pe) * .25, .03 + solto * .1); E[i].mira(V(s * .19, q + .12, 0), pe, V(0, 0, 1)); pes[i].position.set(pe.x, pe.y, pe.z + .07); pes[i].rotation.x = solto * .5; }
    const c0 = caras[ctx.antes('cara')] || caras.neutra, c1 = caras[p.cara] || caras.neutra, kc = EASE.mola(clamp((t - ctx.desde('cara')) / .2)), c = c1.map((v, i) => mix(c0[i], v, kc));
    const pisca = ((t * .37 + .3) % 1) < .035 ? .1 : 1;
    olhos.forEach(([o, pu, br], i) => { o.scale.set(c[0], c[0] * pisca, .55); pu.scale.setScalar(c[1]); pu.position.set((p.olhar || 0) * .045, (p.olhary || 0) * .05, .1); br.position.set(pu.position.x + .02, pu.position.y + .025, .15); });
    sobr.forEach((b, i) => { b.position.y = .24 + c[3]; b.rotation.z = (i ? 1 : -1) * c[2]; });
    const fala = p.fala ? .6 + .5 * Math.abs(Math.sin(t * 17)) : 1; boca.scale.set(c[4], c[5] * fala, .3); ling.visible = c[5] > .5; const so = c1[6] || 0; boca.visible = !so; arco.visible = Boolean(so); arco.scale.set(Math.min(1, Math.abs(c[6])) * .95, c[6] * .62, 1); arco.position.y = so > 0 ? -.17 : -.25; dentes.visible = so > 1.22;
    suor.forEach((m, i) => { m.visible = (p.suor || 0) > .05; const f = (t * 1.5 + i / 3) % 1; m.position.set([-.4, .42, .2][i], .2 - f * .45, .28); m.scale.set(1, 1.3, 1).multiplyScalar(Math.sin(f * P) * (p.suor || 0)); });
    pa.visible = Boolean(A.pa || A.paMole); if (A.pa) { pa.position.set(A.pa[0], A.pa[1] + y + .25, A.pa[2]); pa.rotation.set(A.pa[3], 0, A.pa[4]); } if (A.paMole) { pa.position.set(0, .98, .6); pa.rotation.set(.1, 0, 1.25); }
    const de = p.derrete || 0; lam.material.emissive.set('#ff4a00'); lam.material.emissiveIntensity = de * 1.4; lam.scale.set(1 - de * .35, 1 + de * 1.1, 1); lam.rotation.z = de * -1.1; lam.position.set(de * -.25, -.85 - de * .05, 0);
    balde.visible = Boolean(A.balde); if (A.balde) { balde.position.set(...A.balde); balde.rotation.z = -.15 - (p.vira || 0) * 1.5; }
    boia.visible = Boolean(A.boia); boia.position.y = .62 + y;
  } };
}

/* ---------- Mascote: tatu de capacete ---------- */
export function tatu() {
  const c = new THREE.Group(); const casco = M(new THREE.SphereGeometry(.5, 26, 14, 0, 2 * P, 0, P * .55), '#a98668', [0, .18, 0]); casco.scale.set(1.15, .9, .8); c.add(casco);
  for (let i = -2; i < 3; i++) { const a = M(new THREE.TorusGeometry(Math.sqrt(.25 - (i * .13) ** 2) * .98, .028, 8, 22, P), '#7a5a43', [i * .15, .16, 0], 0, [0, P / 2, 0]); a.scale.set(.8, .92, 1); c.add(a); }
  const cb = grupo(M(esf(.23, 18), '#d8a98a'), M(new THREE.ConeGeometry(.14, .34, 16), '#d8a98a', [.25, -.05, 0], .02, [0, 0, -P / 2 - .15]), M(esf(.05, 10), '#3a2018', [.42, -.08, 0], .008)); cb.position.set(.62, .22, 0);
  for (const s of [-1, 1]) cb.add(M(esf(.075, 12), '#fff', [.1, .09, s * .13 + (s > 0 ? .05 : 0)], .01), M(esf(.036, 10), '#111', [.14, .1, s * .13 + (s > 0 ? .1 : 0)], 0), M(esf(.07, 10), '#c98d70', [-.1, .25, s * .12], .012));
  cb.add(M(new THREE.SphereGeometry(.25, 20, 10, 0, 2 * P, 0, P / 2), '#ffcf1f', [-.02, .07, 0], .018), M(cil(.06, .06, .07, 14), luzido('#fff7c2', .9), [.2, .2, 0], .012, [0, 0, P / 2])); const fx = brilho('#ffe9a0', .9, .6); fx.position.set(.28, .2, .1); cb.add(fx); c.add(cb);
  const pt = []; for (const x of [-.3, .3]) for (const z of [-.2, .2]) { const f = M(cil(.07, .06, .2, 10), '#c98d70', [x, 0, z], .014); pt.push(f); c.add(f); }
  c.add(M(new THREE.ConeGeometry(.08, .5, 10), '#c98d70', [-.72, .2, 0], .015, [0, 0, 1.9]));
  return { g: grupo(c), upd(p, t) { c.position.y = .1 + .02 * Math.abs(Math.sin(t * 8)) * (p.anda ?? 1); pt.forEach((f, i) => f.rotation.z = Math.sin(t * 14 + i * 2) * .5 * (p.anda ?? 1)); cb.rotation.z = .08 * Math.sin(t * 6) + (p.cabeca || 0); } };
}

/* ---------- Maquinas ---------- */
export function tubo({ r = .62, comp = 60 }) { const a = metal('#b8c4d2', { side: 2 }); const t1 = new THREE.Mesh(cil(r, r, comp, 30, true, P * .5, P), a); t1.position.y = -comp / 2; t1.receiveShadow = true;
  const g = grupo(t1); for (const s of [-1, 1]) { const b = M(caixa(.09, comp, .09, .02), metal('#8793a3'), [s * r, -comp / 2, 0], .02); g.add(b); }
  for (let y = 0; y < comp; y += 2.6) { const f = M(new THREE.TorusGeometry(r + .05, .065, 8, 26, P), metal('#7b8796'), [0, -y, 0], .012, [P / 2, 0, 0]); f.rotation.set(-P / 2, 0, 0); g.add(f); } return { g, upd() {} }; }
export function broca({ haste: hc = 60 } = {}) { const cb = new THREE.Group(), cz = metal('#5c6878'); cb.add(M(cil(.52, .42, .6, 26), metal('#f2b71f'), [0, .55, 0]), M(cil(.4, .32, .35, 24), cz, [0, .12, 0]));
  for (let i = 0; i < 3; i++) { const a = i * 2 * P / 3, cone = M(new THREE.ConeGeometry(.3, .5, 16), cz, [Math.sin(a) * .2, -.15, Math.cos(a) * .2], .02, [P, 0, 0]); cb.add(cone); for (let j = 0; j < 7; j++) { const b = j * P / 3.5; cb.add(M(new THREE.OctahedronGeometry(.07), luzido('#bff4ff', .45), [Math.sin(a) * .2 + Math.sin(b) * .22, -.1 - .07 * (j % 3), Math.cos(a) * .2 + Math.cos(b) * .22], .01)); } }
  const haste = M(cil(.17, .17, hc, 16), metal('#98a5b5'), [0, hc / 2 + .8, 0]); cb.add(haste); for (let y = 1.6; y < hc; y += 1.5) cb.add(M(cil(.23, .23, .16, 16), cz, [0, y, 0], .012), M(caixa(.1, .5, .06, .02), '#f2b71f', [0, y + .6, .15], 0));
  const q = brilho('#ff6a1f', 3.4, .9); const g = grupo(cb, q); return { g, upd(p, t, ctx) { cb.rotation.y = p.giro || 0; cb.position.x = .025 * Math.sin(t * 90) * (p.treme || 0); q.material.opacity = (p.quente || 0) * .9; } }; }
export function turbina() { const rot = new THREE.Group(); rot.add(M(esf(.2, 18), '#f8fafc', [0, 0, .1], .02)); for (let i = 0; i < 9; i++) { const b = M(caixa(.25, .8, .06, .03), i % 3 ? '#ff7a3c' : '#ffd23f', [0, .52, 0], .018, [0, .5, 0]); const h = grupo(b); h.rotation.z = i * 2 * P / 9; rot.add(h); }
  const anel = M(new THREE.TorusGeometry(1.08, .15, 14, 40), metal('#3a8fe0')), fundo = M(cil(1.05, 1.05, .1, 36), '#16324f', [0, 0, -.25], .0, [P / 2, 0, 0]);
  const base = grupo(M(cil(.66, 1.0, .5, 30), metal('#8a97a8'), [0, -1.3, 0]), M(cil(1.05, 1.05, .14, 30), metal('#5c6878'), [0, -1.58, 0])); for (let i = 0; i < 7; i++) base.add(M(cil(.06, .06, .12, 8), '#ffd23f', [Math.sin(i * .9 - 2.7) * .88, -1.48, Math.cos(i * .9 - 2.7) * .88], .01));
  const ger = M(caixa(1.1, .8, .8, .1), '#f2b71f', [1.55, -.45, -.1]); const raio = M(new THREE.ExtrudeGeometry(new THREE.Shape([[.08, .28], [-.16, -.04], [-.01, -.04], [-.08, -.28], [.16, .05], [.01, .05]].map(a => new THREE.Vector2(...a))), { depth: .03, bevelEnabled: false }), '#20150f', [1.55, -.45, .31], 0);
  const lz = M(esf(.1, 12), luzido('#7bff6a', 1), [1.95, .05, .1], .012), gl = brilho('#7bff6a', 1.1); gl.position.set(1.95, .05, .2);
  const g = grupo(fundo, anel, rot, base, ger, raio, M(caixa(.5, .2, .25), metal('#5c6878'), [1.1, -.45, -.1]), lz, gl); return { g, upd(p) { rot.rotation.z = -(p.giro || 0); lz.material.emissiveIntensity = p.luz || 0; gl.material.opacity = (p.luz || 0) * .8; } }; }
export function condensador() { const vid = new THREE.Mesh(cil(.62, .62, 1.9, 30), mat('#bfeaff', { transparent: true, opacity: .33, roughness: .1, depthWrite: false })); const ag = M(cil(.56, .56, 1, 28), mat('#2f9fee', { roughness: .15, transparent: true, opacity: .85 }), [0, 0, 0], 0); const pts = []; for (let i = 0; i <= 140; i++) pts.push(V(Math.cos(i * .28) * .38, .75 - i * .0098, Math.sin(i * .28) * .38));
  const serp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, .055, 8), metal('#e88848')); const gs = [0, 1, 2, 3, 4, 5].map(i => M(esf(.06, 10), mat('#5cc8ff', { roughness: .1 }), [0, 0, 0], .01));
  const g = grupo(serp, ag, ...gs, vid, M(cil(.7, .7, .16, 30), metal('#3a8fe0'), [0, 1, 0]), M(cil(.7, .7, .16, 30), metal('#3a8fe0'), [0, -1, 0])); return { g, upd(p, t) { const n = clamp(p.nivel || .05, .03, 1); ag.scale.y = 1.8 * n; ag.position.y = -.92 + .9 * n; gs.forEach((m, i) => { const f = (t * 1.6 + i / 6) % 1; m.position.set(Math.cos(i * 2.1) * .36, mix(.1, -.9 + 1.8 * n, f * f), Math.sin(i * 2.1) * .3 + .15); m.visible = (p.pinga || 0) > 0; }); } }; }
/** Cano generico por pontos, com fluido correndo. */
export function cano({ pts, r = .13, cor = '#8793a3', fluido = '#4cc4ff' }) { const cv = new THREE.CatmullRomCurve3(pts.map(a => V(...a)), false, 'centripetal'); const a = M(new THREE.TubeGeometry(cv, Math.round(cv.getLength() * 8 + 30), r, 14), mat(cor, { transparent: true, opacity: .5, depthWrite: false }), [0, 0, 0], .02); const nb = Math.min(150, Math.round(cv.getLength() / .32)); const bs = [...Array(nb)].map(() => M(esf(r * .78, 10), luzido(fluido, .5), [0, 0, 0], 0)); return { g: grupo(a, bs), upd(p, t) { bs.forEach((b, i) => { const f = ((i + t * 11) / nb) % 1; b.position.copy(cv.getPointAt(f)); b.visible = f < (p.fluxo || 0); }); } }; }
export function torrePerf() { const g = new THREE.Group(), r = '#e5483b'; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const m = new Membro(.07, 1, r); m.liga(m.a, V(x * 1.2, 0, z * 1.2 - 1.2), V(x * .3, 7, z * .3 - 1.2)); g.add(m.a); } for (let i = 1; i < 7; i++) { const w = mix(1.2, .3, i / 7), y = i; for (const z of [-1, 1]) g.add(M(caixa(w * 2, .08, .08, .02), i % 2 ? '#fff' : r, [0, y, z * w - 1.2], .015)); const d = new Membro(.035, 1, r); d.liga(d.a, V(-w, y, w - 1.2), V(w * .9, y + 1, w * .9 - 1.2)); g.add(d.a); } g.add(M(caixa(3.6, .3, 3, .05), '#5c6878', [0, .15, -1.9]), M(caixa(1.7, 1.2, 1.3, .08), '#f2b71f', [2.6, .6, -2.4]), M(caixa(.5, .5, .05, .03), luzido('#ffe9a0', .8), [2.6, .75, -1.74], .01)); return { g, upd() {} }; }

/* ---------- Cenario ---------- */
function telhado(w, d, h, cor) { const g = new THREE.Group(), L = Math.hypot(d / 2, h), a = Math.atan2(h, d / 2); for (const s of [1, -1]) { const f = new THREE.Group(); f.add(M(caixa(w, .12, L, .03), cor)); if (s > 0) for (let i = 0; i < Math.round(w / .26); i++) { const m = M(cil(.09, .09, L, 8), cor, [-w / 2 + .13 + i * .26, .07, 0], .0, [P / 2, 0, 0]); m.material = mat(i % 2 ? cor : '#b5452c'); f.add(m); } f.position.set(0, h / 2, s * d / 4); f.rotation.x = s * a; g.add(f); } return g; }
export function casa({ parede = '#8fd8c0', porta = '#ffc531', tel = '#cf5a38' }) { const g = new THREE.Group(), js = []; g.add(M(caixa(4.4, 2.7, 3, .05), parede, [0, 1.35, 0]), M(caixa(4.5, .35, 3.1, .03), '#4fa58c', [0, .18, 0], .02)); const te = telhado(5.1, 3.9, 1.35, tel); te.position.set(0, 2.7, 0); g.add(te);
  g.add(M(caixa(.95, 1.85, .1, .04), porta, [.95, .95, 1.52]), M(esf(.05, 10), '#7a4a12', [1.28, .95, 1.6], .01)); for (const x of [-1.15]) { g.add(M(caixa(1.45, 1.15, .1, .03), '#fff', [x, 1.5, 1.52])); const v = M(caixa(1.2, .9, .06, .02), mat('#5d93b8', { emissive: '#ffc94d', emissiveIntensity: 0 }), [x, 1.5, 1.57], 0); js.push(v); g.add(v, M(caixa(.06, .9, .08, .01), '#fff', [x, 1.5, 1.6], 0), M(caixa(1.2, .06, .08, .01), '#fff', [x, 1.5, 1.6], 0)); const b = brilho('#ffc14d', 3.6, 0); b.position.set(x, 1.5, 1.9); b.userData.k = 1; g.add(b); js.push(b); }
  g.add(M(cil(.62, .52, .8, 26), '#2f7fd6', [1.25, 4.2, -.4]), M(cil(.67, .67, .1, 26), '#2468b5', [1.25, 4.62, -.4]));
  const pl = new THREE.PointLight('#ffb347', 0, 9, 1.4); pl.position.set(-.8, 1.6, 3); g.add(pl); const c = grupo(g); return { g: c, upd(p, t) { const l = p.luz || 0; js.forEach(m => m.isSprite ? m.material.opacity = l * .7 : m.material.emissiveIntensity = l * 1.3); pl.intensity = l * 16; g.scale.y = 1 + .05 * (p.pulo || 0) * Math.sin(t * 38); g.rotation.z = .02 * (p.pulo || 0) * Math.sin(t * 47); } }; }
export function quintal() { const g = new THREE.Group(); // muro, mangueira, varal
  for (let i = -7; i < 8; i++) g.add(M(caixa(1.15, 1.25, .2, .03), i % 2 ? '#f2dfc2' : '#ecd6b5', [i * 1.15, .62, -7], .02)); g.add(M(caixa(17.5, .16, .34, .04), '#c98456', [0, 1.3, -7]));
  const tr = grupo(M(cil(.2, .32, 2.3, 14), '#8a5a33', [0, 1.1, 0])); [[0, 3, 0, 1.25], [-.9, 2.5, .2, .85], [.9, 2.6, .1, .9], [.2, 3.8, -.1, .8]].forEach(a => tr.add(M(esf(a[3], 20), '#3f9d43', a.slice(0, 3)))); for (let i = 0; i < 9; i++) tr.add(M(esf(.14, 12), '#ffae2b', [Math.sin(i * 2.4) * 1.1, 2.4 + rnd(i) * 1.4, .85 + .2 * rnd(i, 2)], .014)); tr.position.set(3.6, 0, -4); g.add(tr);
  for (let i = 0; i < 5; i++) { const m = M(esf(3 + rnd(i) * 2, 26), i % 2 ? '#7cc45a' : '#66b350', [(i - 2) * 6.5, -1.4, -24 - rnd(i, 3) * 6], .05); m.scale.y = .9; m.castShadow = false; g.add(m); }
  const ro = []; g.add(M(cil(.05, .05, 1.9, 10), '#b9793f', [-3.1, .95, -2.6]), M(cil(.05, .05, 1.9, 10), '#b9793f', [-.7, .95, -3.2], .02)); g.add(M(cil(.012, .012, 2.5, 6), '#fff', [-1.9, 1.75, -2.9], 0, [0, .24, P / 2]));
  [['#ff5d73', -2.6], ['#fff', -1.9], ['#5b8def', -1.25]].forEach(([c, x]) => { const r = M(caixa(.5, .62, .04, .03), c, [x, 1.42, -2.9], .015); ro.push(r); g.add(r); }); return { g, upd(p, t) { ro.forEach((r, i) => r.rotation.x = .12 * Math.sin(t * 2.4 + i) + (p.vento || 0) * (.9 + .3 * Math.sin(t * 20 + i))); } }; }
export function poste() { const l = M(esf(.17, 14), mat('#fff2c0', { emissive: '#ffcf5a', emissiveIntensity: 0 }), [.75, 4.1, 0], .015), b = brilho('#ffca5a', 3.4, 0); b.position.set(.75, 4, .2); return { g: grupo(M(cil(.08, .11, 4.3, 12), '#8d99a8', [0, 2.15, 0]), M(caixa(.9, .09, .09, .03), '#8d99a8', [.4, 4.25, 0]), l, b), upd(p) { l.material.emissiveIntensity = (p.luz || 0) * 2; b.material.opacity = (p.luz || 0) * .9; } }; }
/** Cidade instanciada; luz 0..1 acende do perto para o longe. */
export function cidade({ n = 620, z0 = -12, z1 = -120 }) { const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), u = { uL: { value: 0 }, uN: { value: 0 } }; const m = mat('#fff'); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vW,vL;varying vec3 vNN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(instanceMatrix*vec4(position,1.)).xyz;vL=position;vNN=normal;'); s.fragmentShader = 'varying vec3 vW,vL,vNN;uniform float uL,uN;float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
     if(abs(vNN.y)<.5){vec2 q=vec2(vW.x+vW.z,vW.y)*1.5;vec2 f=fract(q),i=floor(q);float w=step(.26,f.x)*step(f.x,.74)*step(.25,f.y)*step(f.y,.76);float d=clamp((-vW.z-10.)/112.,0.,1.);float on=step(d,uL*1.05)*step(.22,hh(i));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.27,.40),w*.8);totalEmissiveRadiance+=w*on*uN*vec3(1.5,.95,.34)*(.7+.5*hh(i+4.));}`); }; const im = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D(), cs = ['#f4b183', '#9cc9e8', '#f6dd8b', '#b6dfa8', '#e9a3b4', '#d9cdbd', '#a9b6d8'];
  for (let i = 0; i < n; i++) { const f = Math.pow(rnd(i, 1), .8), z = mix(z0, z1, f), L = 16 + f * 62; let x = (rnd(i, 2) - .5) * 2 * L; x = Math.round(x / 2.6) * 2.6 + .2; if (Math.abs(x) < 2.4) x = 2.8 * (rnd(i, 9) > .5 ? 1 : -1); o.position.set(x, 0, Math.round(z / 3) * 3); o.scale.set(1.9, 1.6 + rnd(i, 3) * 2 + f * f * rnd(i, 4) * 13, 1.9); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, C(cs[i % 7])); } im.castShadow = false; im.frustumCulled = false; return { g: grupo(im), upd(p, t, ctx) { u.uL.value = p.luz ?? 0; u.uN.value = (p.luz || 0) > .01 ? 1 : 0; } }; }

/* ---------- Particulas deterministicas: terra, agua, vapor, faisca, lava, neve ---------- */
export function emissor({ cor = ['#7a4526'], n = 80, vida = 1, vel = 4, g: grav = 9, esp = .4, dir = [0, 1, 0], tam = [.05, .12], cresce = 0, area = [0, 0, 0], brilha = 0, tinta: tt = .018, opaco = 1, forma = 'esf' }) {
  const geo = forma === 'pedra' ? new THREE.DodecahedronGeometry(1) : esf(1, 14), ma = mat('#fff', { emissive: brilha ? '#ff8a20' : '#000', emissiveIntensity: brilha, transparent: opaco < 1, opacity: opaco }); const im = new THREE.InstancedMesh(geo, ma, n), ol = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#24140f', side: 1 }), n), o = new THREE.Object3D(); im.frustumCulled = ol.frustumCulled = false; im.castShadow = opaco === 1; for (let i = 0; i < n; i++) im.setColorAt(i, C(cor[i % cor.length]));
  const D = V(...dir).normalize(); return { g: grupo(im, tt ? ol : null), livre: true, upd(p, t, ctx) { for (let i = 0; i < n; i++) { const ph = t / vida + i / n, k = Math.floor(ph), f = ph - k, tb = t - f * vida, fl = tb < 0 ? ctx.em('fluxo', 0) : ctx.em('fluxo', tb); let s = 0; if (fl > rnd(i, k)) { const ta = f * vida, v = vel * (.65 + .7 * rnd(i, k + 1)) * (.5 + .5 * fl); const ox = ctx.em('x', Math.max(0, tb)) + (rnd(i, k + 2) - .5) * area[0], oy = ctx.em('y', Math.max(0, tb)) + (rnd(i, k + 3) - .5) * area[1], oz = ctx.em('z', Math.max(0, tb)) + (rnd(i, k + 4) - .5) * area[2];
      o.position.set(ox + (D.x + (rnd(i, k + 5) - .5) * esp * 2) * v * ta, oy + (D.y + (rnd(i, k + 6) - .5) * esp) * v * ta - grav * ta * ta / 2, oz + (D.z + (rnd(i, k + 7) - .5) * esp) * v * ta); o.rotation.set(f * 9 * rnd(i), f * 7, 0); s = mix(tam[0], tam[1], rnd(i, k + 8)) * (cresce ? (.35 + cresce * EASE.sai(f)) * Math.min(1, (1 - f) * 3.2) : Math.min(1, (1 - f) * 4)); } o.scale.setScalar(Math.max(1e-5, s)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (tt) { o.scale.setScalar(Math.max(1e-5, s > 0 ? s + tt : 0)); o.updateMatrix(); ol.setMatrixAt(i, o.matrix); } } im.instanceMatrix.needsUpdate = ol.instanceMatrix.needsUpdate = true; } }; }
/** Objetos sem corpo: so guardam propriedades (ambiente, medidor). */
export function dados() { return { g: new THREE.Group(), upd() {} }; }
export function luz({ cor = '#ff7a2a', alcance = 14 }) { const l = new THREE.PointLight(cor, 0, alcance, 1.3), b = brilho(cor, alcance * .9, 0); return { g: grupo(l, b), upd(p, t) { l.intensity = (p.forca || 0) * (1 + .12 * Math.sin(t * 19)); b.material.opacity = clamp((p.forca || 0) / 60) * .5; } }; }
