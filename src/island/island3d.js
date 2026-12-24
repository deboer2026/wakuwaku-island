/* わくわくアイランドの「生きた島」
   ・形、色、焼き込んだ光(昼/夜)は /home/island/ のデータを使う
   ・three.js は r128 固定(cdnjs)。多くのゲームと同じファイルなので、ここで読むとゲームの起動も速くなる
   ・最初の表示の後に読み込み、使えない端末では静止画のまま動く */

const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const DIR = '/home/island/';
const TAU = Math.PI * 2;

export function loadThree() {
  if (window.THREE) return Promise.resolve(window.THREE);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = THREE_URL;
    s.async = true;
    s.onload = () => (window.THREE ? resolve(window.THREE) : reject(new Error('three')));
    s.onerror = () => reject(new Error('three'));
    document.head.appendChild(s);
  });
}

/* ── island.bin の復号（差分 + 上位/下位バイト分け + gzip） ── */
async function loadMeshes() {
  const res = await fetch(`${DIR}island.bin`);
  if (!res.ok) throw new Error('mesh');
  let buf = await res.arrayBuffer();
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] === 0x1f && head[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new Error('gzip');
    buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const bytes = new Uint8Array(buf);
  const jl = new DataView(buf).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + jl)));
  const base = 4 + jl;
  const wide = (off, n, dims, Out, mul) => {
    const out = new Out(n * dims);
    for (let j = 0; j < dims; j++) {
      const lo = base + off + j * 2 * n, hi = lo + n;
      let v = 0;
      for (let i = 0; i < n; i++) {
        const z = bytes[lo + i] | (bytes[hi + i] << 8);
        v += z & 1 ? -((z + 1) >> 1) : z >> 1;
        out[i * dims + j] = v * mul;
      }
    }
    return out;
  };
  const narrow = (off, n, dims, Out, pad) => {
    const w = dims + pad, out = new Out(n * w);
    for (let j = 0; j < dims; j++) {
      let v = 0;
      const p = base + off + j * n;
      for (let i = 0; i < n; i++) { v = (v + bytes[p + i]) & 255; out[i * w + j] = v; }
    }
    return out;
  };
  const meshes = {};
  for (const [name, m] of Object.entries(meta)) {
    meshes[name] = {
      c: m.c, h: m.h,
      pos: wide(m.p, m.n, 3, Float32Array, m.h / 8191),
      nor: narrow(m.nm, m.n, 3, Int8Array, 1),
      uv: wide(m.u, m.n, 2, Uint16Array, 8),
      col: narrow(m.k, m.n, 4, Uint8Array, 0),
      idx: wide(m.i, m.t, 1, Uint16Array, 1),
    };
  }
  return meshes;
}

/* 島の輪郭とコース（Blender側と同じ式） */
const RB = (t) => 11.3 + 0.55 * Math.cos(2 * t + 0.4) + 0.35 * Math.cos(3 * t - 1.1) + 0.22 * Math.cos(5 * t + 0.7);
const TR = (t) => RB(t) - 2.35 + 0.18 * Math.cos(4 * t);
const GZ = 0.62;

/* 見どころ: カメラの向き先 */
export const LANDS = {
  asobu:    { at: [-4.7, 0.9, 3.9],  pin: [-4.7, 2.2, 3.9],  yaw: -0.34, pitch: 0.5,  dist: 17 },
  nerau:    { at: [-2.9, 2.0, -6.1], pin: [-2.9, 4.0, -6.1], yaw: 0.12,  pitch: 0.36, dist: 19 },
  race:     { at: [0, 1.1, 8.2],     pin: [0, 3.0, 8.95],    yaw: 0.16,  pitch: 0.4,  dist: 17 },
  kangaeru: { at: [4.75, 0.9, 3.9],  pin: [4.75, 2.2, 3.9],  yaw: 0.34,  pitch: 0.5,  dist: 17 },
  tsukuru:  { at: [-6.3, 1.9, -2.2], pin: [-6.4, 2.9, -1.0], yaw: -0.3,  pitch: 0.34, dist: 19 },
  manabu:   { at: [6.35, 1.4, -1.5], pin: [6.35, 4.6, -1.5], yaw: 0.36,  pitch: 0.34, dist: 18 },
};

const TONE = `
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p>.76){float d=.24;float n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);c=mix(c,vec3(n),g);}return pow(max(c,0.),vec3(1./2.2));}
`;

/* 時間ごとの色 */
const MOODS = {
  day:    { top: [0.16, 0.50, 0.93], mid: [0.50, 0.80, 0.98], hor: [0.90, 0.97, 1.0],  sun: [1.0, 0.94, 0.80], sunDir: [-0.55, 0.62, -0.62], tint: [1, 1, 1],         night: 0,    amb: [1.0, 1.0, 1.0],    deep: [0.03, 0.34, 0.62], shal: [0.20, 0.83, 0.83], cloud: [1, 1, 1],          glow: 0.55 },
  sunset: { top: [0.30, 0.36, 0.78], mid: [0.99, 0.55, 0.56], hor: [1.0, 0.84, 0.58],  sun: [1.0, 0.66, 0.34], sunDir: [-0.42, 0.22, -0.88], tint: [1.10, 0.80, 0.66], night: 0.34, amb: [1.0, 0.78, 0.74],  deep: [0.30, 0.26, 0.56], shal: [0.56, 0.66, 0.74], cloud: [1.0, 0.76, 0.72],   glow: 1.0 },
  night:  { top: [0.03, 0.05, 0.22], mid: [0.12, 0.16, 0.46], hor: [0.36, 0.34, 0.72], sun: [0.72, 0.80, 1.0], sunDir: [0.42, 0.40, -0.80],  tint: [0.2, 0.24, 0.5],   night: 1,    amb: [0.44, 0.50, 0.95], deep: [0.02, 0.06, 0.24], shal: [0.08, 0.30, 0.50], cloud: [0.36, 0.40, 0.72],  glow: 0.8 },
};

export function moodForHour(h) {
  if (h >= 5 && h < 16) return 'day';
  if (h >= 16 && h < 18) return 'sunset';
  return 'night';
}

export async function createIsland(host, opts = {}) {
  const [THREE, M] = await Promise.all([loadThree(), loadMeshes()]);
  const reduce = !!opts.reduceMotion;
  const V3 = THREE.Vector3;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.className = 'isl-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  const floor = dpr >= 1.5 ? 1 : 0.6;
  renderer.setPixelRatio(dpr);
  renderer.autoClear = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 260);

  const tex = (name) => new Promise((ok, ng) => new THREE.TextureLoader().load(`${DIR}${name}.webp`, (t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; ok(t); }, undefined, ng));
  const night0 = opts.mood === 'night' || opts.mood === 'sunset';
  const [tDay, tDyn, c1, c2, c3] = await Promise.all([tex('day'), tex('dyn'), tex('cloud1'), tex('cloud2'), tex('cloud3')]);
  let tNight = night0 ? await tex('night') : null;
  let nightLoading = null;
  const needNight = () => { if (!tNight && !nightLoading) nightLoading = tex('night').then((t) => { tNight = t; U.tNight.value = t; }).catch(() => {}); return nightLoading; };

  const U = {
    tDay: { value: tDay }, tNight: { value: tNight || tDay }, tDyn: { value: tDyn },
    uTime: { value: 0 }, uNight: { value: 0 }, uTint: { value: new V3(1, 1, 1) }, uAmb: { value: new V3(1, 1, 1) },
    uSun: { value: new V3() }, uSunDir: { value: new V3() }, uTop: { value: new V3() }, uMid: { value: new V3() }, uHor: { value: new V3() },
    uDeep: { value: new V3() }, uShal: { value: new V3() }, uGlow: { value: 0.5 }, uCloud: { value: new V3(1, 1, 1) }, uRipple: { value: new THREE.Vector4(0, 0, 0, -99) },
  };

  const VS = `
    attribute vec4 col; varying vec4 vC; varying vec2 vU; varying vec3 vN; varying vec3 vP;
    void main(){vC=col;vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const FS = `
    precision highp float; varying vec4 vC; varying vec2 vU; varying vec3 vN; varying vec3 vP;
    uniform sampler2D tDay,tNight,tDyn; uniform float uNight; uniform vec3 uTint,uAmb,uSun,uSunDir,uMid;
    ${TONE}
    void main(){
      vec3 n=normalize(vN), v=normalize(cameraPosition-vP), base=lin(vC.rgb), L; float lit;
      #ifdef DYN
        vec3 a=lin(texture2D(tDyn,vU).rgb)*2.2; float d=max(dot(n,normalize(vec3(-uSunDir.x,uSunDir.y,.75))),0.);
        L=a*lin(uAmb)*.95+lin(uSun)*d*mix(1.0,.14,uNight); L=mix(L,L*.55+vec3(.80,.56,.36)*(.45+.55*max(n.z*.5+.5,0.))*a.g,uNight*.85); lit=d;
      #else
        vec3 dy=lin(texture2D(tDay,vU).rgb)*2.2*uTint; vec3 nt=lin(texture2D(tNight,vU).rgb)*2.2;
        L=mix(dy,nt*1.5,uNight); lit=smoothstep(.55,1.2,dy.g);
      #endif
      vec3 h=normalize(v+normalize(vec3(-uSunDir.x,uSunDir.y,.75))); float s=pow(max(dot(n,h),0.),48.);
      float r=pow(1.-max(dot(n,v),0.),3.);
      vec3 c=base*L+lin(uSun)*s*.32*lit*(1.-uNight*.7)+lin(uMid)*r*.16*(.35+.65*clamp(L.g,0.,1.));
      c+=vC.a*uNight*(vec3(1.35,.86,.36)-base*L*.6);
      gl_FragColor=vec4(tone(c),1.);
    }`;
  const matS = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS });
  const matD = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, defines: { DYN: 1 } });

  const geos = {};
  for (const [k, m] of Object.entries(M)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2, true));
    g.setAttribute('col', new THREE.BufferAttribute(m.col, 4, true));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    g.translate(m.c[0], m.c[1], m.c[2]);
    g.computeBoundingSphere();
    geos[k] = g;
  }
  const root = new THREE.Group();
  scene.add(root);
  const stat = new THREE.Mesh(geos.static, matS);
  stat.frustumCulled = false;
  root.add(stat);

  /* ── 空 ── */
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { ...U, uInv: { value: new THREE.Matrix4() } },
    vertexShader: 'varying vec2 q; void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `precision highp float; varying vec2 q; uniform mat4 uInv; uniform vec3 uTop,uMid,uHor,uSun,uSunDir; uniform float uNight,uTime,uGlow;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec4 f=uInv*vec4(q,1.,1.);vec3 d=normalize(f.xyz/f.w-cameraPosition);
        float y=d.y+.34; vec3 c=mix(uHor,uMid,smoothstep(-.02,.13,y)); c=mix(c,uTop,smoothstep(.08,.50,y));
        vec3 sd=normalize(uSunDir); float a=max(dot(d,sd),0.); 
        c+=uSun*uGlow*(pow(a,5.)*.22+pow(a,40.)*.35);
        float disc=smoothstep(.9962,.9972,a); c=mix(c,mix(vec3(1.,.99,.9),vec3(1.,.97,.86),uNight),disc);
        if(uNight>.02){vec2 g=vec2(atan(d.x,-d.z)*22.,d.y*30.);vec2 id=floor(g);float r=h(id);vec2 o=vec2(h(id+3.1),h(id+7.7))*.7+.15;float s=smoothstep(.10*r,.0,length(fract(g)-o))*step(.5,r)*(.6+.4*sin(uTime*2.+r*40.));c+=s*uNight*smoothstep(-.05,.12,y)*(1.-disc);}
        gl_FragColor=vec4(c,1.);}`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  /* ── 海（遠くへ行くほど丸く落ちて、小さな星のように見せる） ── */
  const seaGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  {
    const rings = 46, seg = 72, p = [], ix = [];
    for (let i = 0; i <= rings; i++) { const r = 8 + Math.pow(i / rings, 2.1) * 92; for (let j = 0; j <= seg; j++) { const t = (j / seg) * TAU; p.push(Math.cos(t) * r, 0, Math.sin(t) * r); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    seaGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    seaGeo.setIndex(ix);
    seaGeo.deleteAttribute('uv'); seaGeo.deleteAttribute('normal');
  }
  const DROP = 'float dq=max(length(w.xz)-19.,0.);w.y-=dq*dq*.0125;';
  const sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vP; varying float vD; uniform float uTime; void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vD=length(w.xz);w.y+=sin(w.x*.55+uTime*1.1)*.05+sin(w.z*.7-uTime*.9)*.05;${DROP}gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `precision highp float; varying vec3 vP; varying float vD; uniform float uTime,uNight,uGlow; uniform vec3 uDeep,uShal,uMid,uHor,uSun,uSunDir; uniform vec4 uRipple;
      float R(float t){return 11.3+.55*cos(2.*t+.4)+.35*cos(3.*t-1.1)+.22*cos(5.*t+.7);}
      vec2 g2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=1.,b=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 q=g2(i+o);q=.5+.4*sin(uTime*.7+6.28*q);float d=length(o+q-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
      void main(){
        float t=atan(-vP.z,vP.x), d=vD-R(t); 
        float w=cell(vP.xz*.62), w2=cell(vP.xz*1.5+7.);
        vec3 c=mix(uShal,uDeep,smoothstep(-.2,15.,d+w*.8)); 
        c=mix(c,vec3(.98,.92,.72),(1.-smoothstep(-1.1,.55,d))*.62*(1.-uNight*.6));
        float net=pow(smoothstep(.30,.0,w),2.)*.42+pow(smoothstep(.26,.0,w2),2.)*.16; c+=net*(1.-smoothstep(1.,13.,d))*mix(vec3(.5,.6,.55),vec3(.10,.18,.32),uNight)*.5;
        for(int i=0;i<3;i++){float k=fract(uTime*.085+float(i)/3.);float r=mix(3.1,-.25,k)+.22*sin(t*9.+uTime*.6+float(i)*2.);float f=smoothstep(.20,.0,abs(d-r)+w*.17)*smoothstep(0.,.25,k)*smoothstep(1.,.72,k);c=mix(c,mix(vec3(1.),vec3(.55,.66,.95),uNight),f*.85);}
        vec3 v=normalize(cameraPosition-vP); float fr=pow(1.-max(v.y,0.),3.2); c=mix(c,mix(uMid,uHor,.55),fr*.62);
        vec3 sd=normalize(uSunDir); vec2 dir=normalize(sd.xz); float al=dot(normalize(vP.xz-cameraPosition.xz),dir); float gl=smoothstep(.965,1.,al)*smoothstep(9.,34.,vD); 
        vec2 gi=floor(vP.xz*2.2);vec2 go=g2(gi);float tw=pow(max(sin(uTime*(1.5+go.x*2.5)+go.y*40.),0.),10.);float sp=smoothstep(.34,.0,length(fract(vP.xz*2.2)-.2-.6*go))*tw*gl*1.6+smoothstep(.05,.0,w)*(1.-smoothstep(16.,30.,vD))*pow(max(sin(vP.x*3.+uTime*1.7)*sin(vP.z*2.7-uTime*1.3),0.),6.)*.55; c+=uSun*sp*(.55+uGlow*.5);
        float rr=length(vP.xz-uRipple.xy),ra=uTime-uRipple.w; c+=smoothstep(.22,.0,abs(rr-ra*3.2))*exp(-ra*1.6)*step(0.,ra)*.55;
        c=mix(c,uHor,smoothstep(27.,52.,vD)*.62);
        gl_FragColor=vec4(c,1.);}`,
  }));
  sea.position.y = -0.18;
  sea.frustumCulled = false;
  scene.add(sea);

  /* ── 雲・鳥・光のつぶ ── */
  const clouds = [];
  const cloudTex = [c1, c2, c3];
  const cloudSpec = [[-19, 2.2, -40, 17, 2], [7, 4.6, -46, 20, 0], [25, 0.6, -36, 13, 1], [-37, 4.4, -44, 18, 0], [-6, 9.4, -50, 22, 2], [44, 5.4, -46, 20, 2], [-54, 6.4, -42, 18, 1], [16, 9.8, -48, 15, 1], [62, 2.4, -42, 17, 0]];
  for (const [x, y, z, s, i] of cloudSpec) {
    const im = cloudTex[i].image;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, (s * im.height) / im.width), new THREE.ShaderMaterial({
      uniforms: { ...U, t: { value: cloudTex[i] } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'precision highp float; varying vec2 q; uniform sampler2D t; uniform vec3 uCloud,uHor; void main(){vec4 c=texture2D(t,q);gl_FragColor=vec4(mix(c.rgb*uCloud,uHor,.12*(1.-q.y)),c.a*.96);}',
    }));
    m.position.set(x, y, z);
    m.renderOrder = -5;
    scene.add(m);
    clouds.push({ m, x, y, v: 0.16 + (s % 5) * 0.03 });
  }

  const N = 90;
  const mote = new THREE.BufferGeometry();
  { const p = new Float32Array(N * 3), s = new Float32Array(N); for (let i = 0; i < N; i++) { const a = Math.random() * TAU, r = 2 + Math.random() * 9.5; p.set([Math.cos(a) * r, 0.9 + Math.random() * 4, Math.sin(a) * r], i * 3); s[i] = Math.random(); } mote.setAttribute('position', new THREE.BufferAttribute(p, 3)); mote.setAttribute('s', new THREE.BufferAttribute(s, 1)); }
  const motes = new THREE.Points(mote, new THREE.ShaderMaterial({
    uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float s; varying float a; uniform float uTime,uPx,uNight; void main(){vec3 p=position;p.x+=sin(uTime*.35+s*40.)*.9;p.y+=sin(uTime*.5+s*70.)*.5;p.z+=cos(uTime*.3+s*50.)*.9;a=(.5+.5*sin(uTime*(1.2+s*2.)+s*90.))*mix(.35,1.,uNight);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*(5.+s*5.)*mix(.8,1.35,uNight)*22./-v.z;}',
    fragmentShader: 'precision highp float; varying float a; uniform float uNight; void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(1.,1.,.85),vec3(1.,.92,.45),uNight),smoothstep(.5,.0,d)*a*.9);}',
  }));
  scene.add(motes);

  /* はじける光（花火・お祝い・しぶき） */
  const BN = 260;
  const bGeo = new THREE.BufferGeometry();
  const bp = new Float32Array(BN * 3).fill(-999), bc = new Float32Array(BN * 3), bs = new Float32Array(BN);
  const bv = Array.from({ length: BN }, () => ({ v: new V3(), life: 0, max: 1, g: 0, s: 1 }));
  let bi = 0;
  bGeo.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bGeo.setAttribute('c', new THREE.BufferAttribute(bc, 3)); bGeo.setAttribute('s', new THREE.BufferAttribute(bs, 1));
  const burst = new THREE.Points(bGeo, new THREE.ShaderMaterial({
    uniforms: motes.material.uniforms, transparent: true, depthWrite: false,
    vertexShader: 'attribute float s; attribute vec3 c; varying vec4 k; uniform float uPx; void main(){k=vec4(c,min(s*2.,1.));vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=uPx*s*15.*22./-v.z;}',
    fragmentShader: 'precision highp float; varying vec4 k; void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.32,d);gl_FragColor=vec4(mix(k.rgb,vec3(1.),smoothstep(.28,.0,d)*.7),a*k.a);}',
  }));
  burst.frustumCulled = false;
  scene.add(burst);
  function spark(x, y, z, vx, vy, vz, col, life, size, g) {
    const i = bi; bi = (bi + 1) % BN;
    bp.set([x, y, z], i * 3); bc.set(col, i * 3);
    const b = bv[i]; b.v.set(vx, vy, vz); b.life = b.max = life; b.g = g; b.s = size;
  }
  const PAL = [[1, 0.36, 0.42], [1, 0.82, 0.25], [0.36, 0.78, 1], [0.48, 0.92, 0.5], [1, 0.55, 0.82], [0.72, 0.55, 1]];
  function firework(x, y, z) {
    const c = PAL[(Math.random() * PAL.length) | 0], c2 = PAL[(Math.random() * PAL.length) | 0], n = 38;
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, p = Math.acos(1 - 2 * u), t = 2.4 * i, s = 3.4 + Math.random() * 0.6; spark(x, y, z, Math.sin(p) * Math.cos(t) * s, Math.cos(p) * s, Math.sin(p) * Math.sin(t) * s, i % 3 ? c : c2, 1.15 + Math.random() * 0.4, 0.95, -2.2); }
  }

  /* ── かげ ── */
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  const shMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec2 q; void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float; varying vec2 q; uniform float uNight; void main(){gl_FragColor=vec4(.03,.10,.12,smoothstep(.5,.08,length(q))*mix(.42,.3,uNight));}' });
  const shadow = (s) => { const m = new THREE.Mesh(shGeo, shMat); m.scale.set(s, 1, s); m.renderOrder = 1; root.add(m); return m; };

  /* ── 動く仲間 ── */
  const mesh = (n, s = 1) => { const g = new THREE.Group(); const m = new THREE.Mesh(geos[n], matD); g.add(m); g.scale.setScalar(s); root.add(g); g.body = m; return g; };
  const karts = [['kart1', -1.95, 0.30], ['kart2', -2.6, 0.27], ['kart3', -1.2, 0.285], ['kart4', 0.2, 0.26]].map(([n, t, v], i) => ({ g: mesh(n, 0.66), sh: shadow(1.5), t, v, hop: 0, lane: i % 2 ? 0.27 : -0.27, k: 1 }));
  const wheel = mesh('ferris'); wheel.position.set(-6.6, GZ + 2.55, -4.3); wheel.rotation.y = 0.45;
  const gonds = ['gondA', 'gondB', 'gondC', 'gondD', 'gondA', 'gondB', 'gondC', 'gondD'].map((n) => mesh(n));
  const rocket = mesh('rocket'); const rocketState = { t: -1 };
  const balloon = mesh('hotair', 0.92);
  const boats = [mesh('boat', 0.9), mesh('boat', 0.7)];
  const whale = mesh('whale', 1.05); const whaleState = { t: 5 };
  const gift = mesh('gift', 0.95); const giftSh = shadow(1.5); gift.visible = giftSh.visible = !!opts.gift; gift.position.set(2.2, 0.27, 9.75);
  const flag = mesh('flag', 1); flag.position.set(0, 1.83 + 1.05 * (1.9 * 1.35 + 1.08 * 1.35 + 0.3), -0.75);
  const ball = mesh('soccer', 0.62); const ballSh = shadow(0.7); const ballState = { p: 0 };
  const coins = Array.from({ length: 7 }, (_, i) => { const c = mesh('coin', 0.9); c.t = -Math.PI / 2 + (i + 1) * 0.62; c.got = 0; return c; });

  const walkers = [
    { n: 'rabbit', path: [[-1.7, 4.6], [-0.3, 5.6], [-0.2, 7.2], [0.5, 6.4], [0.7, 4.7], [-0.6, 4.3]], v: 1.05 },
    { n: 'chick', path: [[2.2, 4.1], [3.6, 2.4], [4.8, 0.5], [3.7, 2.2], [1.4, 4.4]], v: 0.8, s: 0.52 },
    { n: 'elephant', path: [[-2.4, 3.9], [-3.6, 2.3], [-4.8, 0.4], [-5.7, -0.4], [-4.6, 0.6], [-3.4, 2.6]], v: 0.7, s: 0.72 },
    { n: 'dog', path: [[4.9, 0.2], [5.9, -0.1], [5.4, 0.9], [4.4, 1.1]], v: 0.9 },
    { n: 'fox', path: [[4.75, 4.6], [5.5, 4.3], [5.9, 3.6], [5.2, 4.1]], v: 0.6, s: 0.55 },
  ].map((w, i) => ({ ...w, g: mesh(w.n, w.s || 0.62), sh: shadow((w.s || 0.62) * 1.7), i: 0, p: new THREE.Vector2(...w.path[0]), yaw: 0, hop: 0, ph: i * 1.7, wait: i * 0.6 }));
  const panda = { g: mesh('panda', 0.66), sh: shadow(1.1), hop: 0 };

  /* ── タップできるもの ── */
  const W = new V3();
  const worldOf = (o, dy = 0.8) => { W.setFromMatrixPosition(o.matrixWorld); W.y += dy; return W; };
  const toys = [
    ...karts.map((k, i) => ({ id: `kart${i + 1}`, r: 30, at: () => worldOf(k.g, 0.6), hit: () => { k.hop = 1; k.k = 3.2; } })),
    ...walkers.map((w) => ({ id: w.n, r: 28, at: () => worldOf(w.g, 0.6), hit: () => { w.hop = 1; hearts(w.g); } })),
    { id: 'panda', r: 26, at: () => worldOf(panda.g, 0.6), hit: () => { panda.hop = 1; hearts(panda.g); } },
    { id: 'whale', r: 44, at: () => worldOf(whale, 0.4), hit: () => { whaleState.t = Math.max(whaleState.t, 7.2); } },
    { id: 'balloon', r: 44, at: () => worldOf(balloon, 0), hit: () => {} },
    { id: 'gift', r: 40, at: () => worldOf(gift, 0.4), hit: () => {}, on: () => gift.visible },
    { id: 'rocket', r: 34, at: () => worldOf(rocket, 1.2), hit: () => launch() },
    { id: 'castle', r: 56, at: () => W.set(0, 3.4, -0.3), hit: () => { for (let i = 0; i < 3; i++) setTimeout(() => alive && firework((Math.random() - 0.5) * 7, 7 + Math.random() * 1.6, -2), i * 260); } },
  ];
  function hearts(g) { worldOf(g, 1.1); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; spark(W.x, W.y, W.z, Math.cos(a) * 1.1, 1.7 + Math.random(), Math.sin(a) * 1.1, PAL[i % 6], 0.7, 0.62, -3); } }
  function launch() { if (rocketState.t < 0 && !reduce) rocketState.t = 0; }

  /* ── 時間帯 ── */
  let mood = { ...MOODS[opts.mood] || MOODS.day }, moodName = opts.mood || 'day';
  let from = null, moodT = 1;
  const mix = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k);
  function applyMood() {
    U.uNight.value = mood.night; U.uTint.value.fromArray(mood.tint); U.uAmb.value.fromArray(mood.amb); U.uSun.value.fromArray(mood.sun); U.uSunDir.value.fromArray(mood.sunDir).normalize();
    U.uTop.value.fromArray(mood.top); U.uMid.value.fromArray(mood.mid); U.uHor.value.fromArray(mood.hor); U.uDeep.value.fromArray(mood.deep); U.uShal.value.fromArray(mood.shal); U.uGlow.value = mood.glow; U.uCloud.value.fromArray(mood.cloud);
  }
  applyMood();
  async function setMood(name, instant) {
    if (!MOODS[name] || name === moodName) return;
    moodName = name;
    if (name !== 'day') await needNight();
    if (moodName !== name) return;
    if (instant) { mood = { ...MOODS[name] }; applyMood(); return; }
    from = { ...mood }; moodT = 0;
  }

  /* ── カメラ ── */
  let w = 1, h = 1, focus = null, drag = 0, dragV = 0;
  const cur = { x: 0, y: 1, z: 0, yaw: 0, pitch: 0.6, dist: 40, lift: 0 };
  const goal = { ...cur };
  let insets = { top: 0, bottom: 0 };
  function homePose() {
    const a = w / h, vis = Math.max(0.35, 1 - (insets.top + insets.bottom) / h), tan = Math.tan((camera.fov * Math.PI) / 360) * 2;
    // 見出しと棚の間に、島の幅と高さの両方がおさまる距離
    const dist = Math.max((a < 0.8 ? 19.5 : 25) / (tan * a), 16.2 / (tan * vis));
    return { x: 0, y: 0.9, z: 0.4, yaw: 0, pitch: a < 0.8 ? 0.58 : 0.46, dist };
  }
  function retarget() {
    const L = focus && LANDS[focus];
    if (L) { const k = w / h < 0.8 ? 1.12 : 1; Object.assign(goal, { x: L.at[0] * 0.92, y: L.at[1], z: L.at[2] * 0.92, yaw: L.yaw, pitch: L.pitch, dist: L.dist * k }); } else Object.assign(goal, homePose());
  }
  function resize() {
    w = Math.max(1, host.clientWidth); h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, true);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 44 : 38;
    // 棚と見出しを除いた枠の中心へ、画面の中心をずらす
    const off = (insets.bottom - insets.top) / 2;
    camera.setViewOffset(w, h, 0, off, w, h);
    camera.updateProjectionMatrix();
    motes.material.uniforms.uPx.value = dpr * Math.min(1.4, h / 700);
    retarget();
    dirty = true;
  }

  const P = new V3();
  function project(x, y, z) {
    P.set(x, y, z).project(camera);
    return { x: (P.x * 0.5 + 0.5) * w, y: (-P.y * 0.5 + 0.5) * h, z: P.z };
  }

  /* ── 毎フレーム ── */
  let raf = 0, last = 0, time = 0, alive = true, running = false, visible = true, dirty = true, intro = opts.intro && !reduce ? 0 : 1, frames = 0, acc = 0, cnt = 0, heavy = 0;
  const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const angle = (a, b, k, dt) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * (1 - Math.exp(-k * dt)); };
  if (intro === 0) Object.assign(cur, { x: 0, y: 6, z: -4, yaw: -0.9, pitch: 0.2, dist: 62 });

  function step(dt) {
    const mv = reduce ? 0 : 1;
    time += dt; U.uTime.value = time;
    if (moodT < 1) { moodT = Math.min(1, moodT + dt / 1.6); const k = moodT * moodT * (3 - 2 * moodT), to = MOODS[moodName]; for (const key of Object.keys(to)) mood[key] = mix(from[key], to[key], k); applyMood(); }

    for (const c of clouds) { c.x += c.v * dt * mv; if (c.x > 66) c.x = -66; c.m.position.set(c.x, c.y, c.m.position.z); c.m.quaternion.copy(camera.quaternion); }

    for (const k of karts) {
      k.k = ease(k.k, 1, 1.2, dt); k.t += (k.v * k.k * dt * mv * 9) / TR(k.t); k.hop = Math.max(0, k.hop - dt * 1.7);
      const r = TR(k.t) + k.lane, t2 = k.t + 0.03, r2 = TR(t2) + k.lane;
      const x = Math.cos(k.t) * r, z = -Math.sin(k.t) * r, x2 = Math.cos(t2) * r2, z2 = -Math.sin(t2) * r2;
      k.g.position.set(x, GZ + 0.08 + Math.sin(k.hop * Math.PI) * 0.9 + Math.abs(Math.sin(time * 9 + k.lane * 9)) * 0.025 * mv, z);
      k.g.rotation.y = Math.atan2(x2 - x, z2 - z); k.g.body.rotation.x = -Math.sin(k.hop * TAU) * 0.35;
      k.sh.position.set(x, GZ + 0.11, z);
      for (const c of coins) if (c.got <= 0) { let d = (k.t - c.t) % TAU; if (d < 0) d += TAU; if (d < 0.05) { c.got = 4.5; for (let i = 0; i < 7; i++) spark(c.position.x, c.position.y, c.position.z, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 2, PAL[1], 0.5, 0.5, -4); } }
    }
    coins.forEach((c, i) => { c.got -= dt; const r = TR(c.t) - 0; const s = c.got > 0 ? 0 : Math.min(1, -c.got * 2); c.position.set(Math.cos(c.t) * r, GZ + 0.85 + Math.sin(time * 2.4 + i) * 0.1, -Math.sin(c.t) * r); c.rotation.y = time * 2.6 + i; c.scale.setScalar(0.001 + 0.9 * s); });

    wheel.body.rotation.z = time * 0.24;
    gonds.forEach((g, i) => { const a = time * 0.24 + (i / 8) * TAU, cx = Math.cos(a) * 1.95, cy = Math.sin(a) * 1.95; g.position.set(wheel.position.x + cx * Math.cos(0.45), wheel.position.y + cy, wheel.position.z - cx * Math.sin(0.45)); g.rotation.set(0, 0.45, Math.sin(time * 1.3 + i) * 0.08 * mv); });
    flag.rotation.y = Math.sin(time * 2.3) * 0.35; flag.scale.set(1, 1, 1 + Math.sin(time * 5) * 0.1);

    balloon.position.set(3.4 + Math.sin(time * 0.17) * 1.6, 7.0 + Math.sin(time * 0.6) * 0.35, -0.6 + Math.cos(time * 0.21) * 1.2); balloon.rotation.y = time * 0.12;
    boats.forEach((b, i) => { const a = (i ? 2.6 : 0.5) + time * (i ? -0.035 : 0.045), r = 16.6 + i * 3.4; b.position.set(Math.cos(a) * r, -0.12 + Math.sin(time * 1.5 + i) * 0.07, Math.sin(a) * r); b.rotation.set(Math.sin(time * 1.2 + i) * 0.06, -a + (i ? Math.PI / 2 : -Math.PI / 2), Math.sin(time * 1.4 + i * 2) * 0.05); });

    whaleState.t += dt * mv; { const c = 13, q = whaleState.t % c, up = q > 7 ? Math.sin(((q - 7) / 6) * Math.PI) : 0; const side = Math.floor(whaleState.t / c) % 2 ? 1 : -1; whale.position.set(side * 8.6 + (q - 10) * 0.35 * side, -1.75 + up * 1.65, 12.8); whale.rotation.set(-0.25 + (q - 10) * 0.09, side * 0.75, 0); whale.visible = up > 0.02; if (up > 0.86 && Math.random() < 0.7) spark(whale.position.x, whale.position.y + 0.85, whale.position.z - 0.1, (Math.random() - 0.5) * 1.1, 3.6 + Math.random(), (Math.random() - 0.5) * 1.1, [0.85, 0.96, 1], 0.95, 0.55, -6); }

    if (rocketState.t >= 0) {
      rocketState.t += dt; const q = rocketState.t; let y = 0;
      if (q < 0.7) y = 0; else if (q < 3) y = Math.pow((q - 0.7) / 2.3, 2.2) * 26; else if (q < 4.2) y = 26; else if (q < 6.6) y = 26 * Math.pow(1 - (q - 4.2) / 2.4, 2); else rocketState.t = -1;
      rocket.position.set(-2.9 + (q < 0.7 ? Math.sin(q * 70) * 0.03 : 0), GZ + 0.12 + y, -6.1);
      if (q < 3 || (q > 4.6 && q < 6.5)) for (let i = 0; i < 2; i++) spark(rocket.position.x + (Math.random() - 0.5) * 0.4, rocket.position.y + 0.1, rocket.position.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1.6, -1.6 - Math.random() * 1.4, (Math.random() - 0.5) * 1.6, Math.random() < 0.5 ? [1, 0.7, 0.2] : [1, 0.95, 0.8], 0.6, 0.95, 1);
    } else rocket.position.set(-2.9, GZ + 0.12, -6.1);

    if (gift.visible) { const q = (time % 2.6) / 2.6, j = q < 0.3 ? Math.sin((q / 0.3) * Math.PI) : 0; gift.position.y = 0.27 + j * 0.75 * mv; gift.rotation.y = 0.5 + Math.sin(time * 1.1) * 0.25; gift.rotation.z = q < 0.45 ? Math.sin(q * 40) * 0.05 : 0; giftSh.position.set(gift.position.x, 0.27, gift.position.z); }

    for (const a of walkers) {
      a.hop = Math.max(0, a.hop - dt * 1.5);
      const t = a.path[a.i], dx = t[0] - a.p.x, dz = t[1] - a.p.y, d = Math.hypot(dx, dz);
      let walk = 0;
      if (a.wait > 0) { a.wait -= dt; a.yaw = angle(a.yaw, cur.yaw, 4, dt); } else if (d < 0.08) { a.i = (a.i + 1) % a.path.length; if (Math.random() < 0.5) a.wait = 1 + Math.random() * 2.5; } else { walk = 1; const s = Math.min(d, a.v * dt * mv); a.p.x += (dx / d) * s; a.p.y += (dz / d) * s; a.yaw = angle(a.yaw, Math.atan2(dx, dz), 7, dt); }
      const b = walk * Math.abs(Math.sin(time * 7 + a.ph)) * 0.16 * mv + Math.sin(a.hop * Math.PI) * 1.15;
      a.g.position.set(a.p.x, GZ + 0.04 + b, a.p.y); a.g.rotation.set(0, a.yaw + a.hop * TAU, walk * Math.sin(time * 7 + a.ph) * 0.07 * mv);
      const sq = 1 + (walk ? 0 : Math.sin(time * 2.6 + a.ph) * 0.018 * mv); a.g.scale.set((a.s || 0.62) / sq, (a.s || 0.62) * sq, (a.s || 0.62) / sq);
      a.sh.position.set(a.p.x, GZ + 0.09, a.p.y);
    }
    { // パンダのシュート
      ballState.p = (ballState.p + dt * mv * 0.32) % 1; const q = ballState.p; panda.hop = Math.max(0, panda.hop - dt * 1.5);
      const A = [-5.35, 4.1], B = [-3.25, 2.75], run = q < 0.16 ? q / 0.16 : 1, back = q > 0.62 ? (q - 0.62) / 0.38 : 0;
      const bq = q < 0.16 ? 0 : q < 0.5 ? (q - 0.16) / 0.34 : 1 - back; const e = bq * (2 - bq);
      ball.position.set(A[0] + (B[0] - A[0]) * e, GZ + 0.38 + (q < 0.5 ? Math.sin(bq * Math.PI) * 0.95 : Math.abs(Math.sin(back * 9)) * 0.1), A[1] + (B[1] - A[1]) * e); ball.rotation.x = time * 5; ballSh.position.set(ball.position.x, GZ + 0.1, ball.position.z);
      const px = A[0] - 0.75 + run * 0.3 - back * 0.3, pz = A[1] + 0.35 - run * 0.15 + back * 0.15, j = (q > 0.45 && q < 0.8 ? Math.abs(Math.sin((q - 0.45) * 27)) * 0.42 : 0) * mv + Math.sin(panda.hop * Math.PI) * 1.1;
      panda.g.position.set(px, GZ + 0.05 + j, pz); panda.g.rotation.y = 0.95 + panda.hop * TAU; panda.sh.position.set(px, GZ + 0.1, pz);
    }

    for (let i = 0; i < BN; i++) { const b = bv[i]; if (b.life > 0) { b.life -= dt; b.v.y += b.g * dt; const d = Math.exp(-1.1 * dt); b.v.x *= d; b.v.z *= d; bp[i * 3] += b.v.x * dt; bp[i * 3 + 1] += b.v.y * dt; bp[i * 3 + 2] += b.v.z * dt; bs[i] = b.s * Math.max(0, Math.min(1, (b.life / b.max) * 1.6)); } else bs[i] = 0; }
    bGeo.attributes.position.needsUpdate = bGeo.attributes.c.needsUpdate = bGeo.attributes.s.needsUpdate = true;

    // カメラ
    drag += dragV * dt; dragV *= Math.exp(-2.6 * dt); if (!down) drag = angle(drag, 0, focus ? 1.6 : 0.35, dt);
    if (intro < 1) { intro = Math.min(1, intro + dt / 2.4); }
    const k = intro < 1 ? 1.5 + intro * 2.2 : 3.4;
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'dist']) cur[key] = reduce ? goal[key] : ease(cur[key], goal[key], k, dt);
    cur.lift = ease(cur.lift, 0, 5, dt);
    const sway = focus ? 0.05 : 0.10, yaw = cur.yaw + drag + Math.sin(time * 0.16) * sway * mv, pitch = cur.pitch + Math.sin(time * 0.23) * 0.012 * mv, dist = cur.dist * (1 - cur.lift);
    const cp = Math.cos(pitch);
    camera.position.set(cur.x + Math.sin(yaw) * cp * dist, cur.y + Math.sin(pitch) * dist, cur.z + Math.cos(yaw) * cp * dist);
    camera.lookAt(cur.x, cur.y, cur.z);
    camera.updateMatrixWorld();
    sky.material.uniforms.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  }

  function frame(now) {
    raf = 0;
    if (!alive || !running) return;
    // 120Hz や 144Hz の画面でも、描くのは毎秒60〜75回まで（ノートPCの熱と電池を守る）
    if (frames > 1 && now - last < 12.5) { raf = requestAnimationFrame(frame); return; }
    const raw = (now - last) / 1000 || 0.016;
    last = now;
    const dt = Math.min(raw, 0.1);
    step(dt);
    renderer.render(scene, camera);
    opts.onFrame?.(api);
    if (dirty) { dirty = false; opts.onReady?.(); }
    // 重い端末では絵の細かさを下げ、それでも重ければ静止画の島に戻す
    frames++;
    if (frames > 8) { acc += Math.min(raw, 1); cnt++; }
    if (acc > 1.5 && cnt > 3) {
      const avg = acc / cnt;
      acc = cnt = 0;
      if (avg > 0.024 && dpr > floor) { dpr = Math.max(floor, avg > 0.05 ? floor : dpr - 0.35); renderer.setPixelRatio(dpr); resize(); heavy = 0; }
      else if (avg > 0.075) { if (++heavy >= 2 && !opts.keep) { running = false; opts.onHeavy?.(); return; } } else heavy = 0;
    }
    raf = requestAnimationFrame(frame);
  }
  function run() { const want = alive && visible && !document.hidden && !paused; if (want && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } else if (!want && running) { running = false; cancelAnimationFrame(raf); } }
  let paused = false;

  /* ── 指 ── */
  let down = null;
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onDown = (e) => { if (e.button) return; const [x, y] = local(e); down = { x, y, lx: x, t: performance.now(), moved: false, id: e.pointerId }; dragV = 0; };
  const onMove = (e) => { if (!down || e.pointerId !== down.id) return; const [x, y] = local(e); if (Math.hypot(x - down.x, y - down.y) > 9) { if (!down.moved && canvas.setPointerCapture) try { canvas.setPointerCapture(e.pointerId); } catch { /* 取れなくても回せる */ } down.moved = true; } if (down.moved) { const d = (x - down.lx) / w; drag -= d * 2.4; dragV = (-d * 2.4) / Math.max(0.008, (performance.now() - (down.lt || down.t)) / 1000) * 0.5; down.lt = performance.now(); } down.lx = x; };
  const onUp = (e) => {
    if (!down) return;
    const tap = !down.moved && performance.now() - down.t < 600; const [x, y] = local(e); down = null;
    if (Math.abs(dragV) > 5) dragV = Math.sign(dragV) * 5;
    if (!tap) return;
    opts.onTouch?.();
    let best = null, bd = 1e9;
    for (const t of toys) { if (t.on && !t.on()) continue; const p = t.at(); const q = project(p.x, p.y, p.z); const z = Math.max(0.8, Math.min(2.4, 40 / cur.dist)) * (w / h < 0.8 ? 0.85 : 1); const d = Math.hypot(q.x - x, q.y - y) / (t.r * z); if (q.z < 1 && d < 1 && d < bd) { bd = d; best = t; } }
    if (best) { best.hit(); opts.onPick?.(best.id, { x: e.clientX, y: e.clientY }); return; }
    // 太陽や月のある空をさわると、時間が変わる
    P.copy(U.uSunDir.value).multiplyScalar(200).add(camera.position); const s = project(P.x, P.y, P.z);
    if (s.z < 1 && Math.hypot(s.x - x, s.y - y) < 60) { opts.onPick?.('sun', { x: e.clientX, y: e.clientY }); return; }
    // 海なら波紋
    const ray = new V3((x / w) * 2 - 1, -(y / h) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    if (ray.y < 0) { const k = -(camera.position.y + 0.18) / ray.y, gx = camera.position.x + ray.x * k, gz = camera.position.z + ray.z * k, gr = Math.hypot(gx, gz); if (gr > 11) { U.uRipple.value.set(gx, gz, 0, time); for (let i = 0; i < 8; i++) spark(gx, 0, gz, (Math.random() - 0.5) * 1.6, 2 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6, [0.85, 0.96, 1], 0.6, 0.5, -7); opts.onPick?.('sea'); } else opts.onPick?.('ground'); } else opts.onPick?.('sky');
  };
  const onCancel = () => { down = null; };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onCancel);
  const onVis = () => run();
  document.addEventListener('visibilitychange', onVis);
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; run(); }, { threshold: 0.02 }); io.observe(host);
  const onLost = (e) => { e.preventDefault(); running = false; cancelAnimationFrame(raf); opts.onLost?.(); };
  canvas.addEventListener('webglcontextlost', onLost);

  const api = {
    project, LANDS,
    setFocus(key) { if (focus === key) return; focus = key; drag *= 0.3; dragV = 0; retarget(); if (key === 'nerau') setTimeout(() => alive && focus === 'nerau' && launch(), 700); if (key === 'race') karts.forEach((k) => { k.k = 2.4; }); },
    setInsets(top, bottom) { if (Math.abs(top - insets.top) + Math.abs(bottom - insets.bottom) < 2) return; insets = { top, bottom }; resize(); if (intro >= 1 && frames < 3) Object.assign(cur, goal); },
    setMood, get mood() { return moodName; },
    setGift(on) { gift.visible = giftSh.visible = on; },
    setPaused(p) { paused = p; run(); },
    dive() { cur.lift = 0; goal.dist *= 0.35; goal.pitch *= 0.8; },
    celebrate(n = 5) { if (reduce) return; for (let i = 0; i < n; i++) setTimeout(() => alive && firework((Math.random() - 0.5) * 13, 6.5 + Math.random() * 3, -2 + Math.random() * 3), i * 300); [panda, ...walkers].forEach((a, i) => setTimeout(() => { a.hop = 1; }, i * 120)); },
    snap() { Object.assign(cur, goal); intro = 1; },
    tick(dt, draw = true) { step(dt); if (draw) renderer.render(scene, camera); },
    canvas,
    destroy() { alive = false; running = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); ro.disconnect(); io.disconnect(); canvas.removeEventListener('webglcontextlost', onLost); scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); [tDay, tDyn, tNight, c1, c2, c3].forEach((t) => t?.dispose()); renderer.dispose(); renderer.forceContextLoss?.(); canvas.remove(); },
  };
  if (opts.insets) insets = opts.insets;
  host.appendChild(canvas);
  resize();
  if (intro >= 1) Object.assign(cur, goal);
  run();
  return api;
}
