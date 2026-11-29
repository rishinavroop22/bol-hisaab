// Three.js voice orb. Loaded lazily (dynamic import) so three.js is never in the first bundle.
// createOrb(host, { lowEnd }) -> { setState(state), setLevel(numberOrGetter), dispose() }
import {
  WebGLRenderer, Scene, PerspectiveCamera, IcosahedronGeometry, ShaderMaterial, Mesh, BufferGeometry,
  BufferAttribute, Points, PointsMaterial, AdditiveBlending, CanvasTexture, Color, Group, Sprite, SpriteMaterial,
} from 'three';

const NOISE = /* glsl */ `
// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT)
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = /* glsl */ `
uniform float uTime; uniform float uDisp; uniform float uFreq; uniform float uRipple; uniform float uSpeed;
varying vec3 vN; varying vec3 vView; varying float vNoise;
${NOISE}
void main(){
  float n = snoise(normal * uFreq + vec3(uTime * uSpeed, uTime * uSpeed * 0.7, 0.0));
  float ripple = sin(position.y * 9.0 - uTime * 7.0) * uRipple;
  vec3 p = position + normal * (n * uDisp + ripple * 0.035);
  vNoise = n;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = -mv.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uA; uniform vec3 uB; uniform vec3 uTint; uniform float uTintAmt; uniform float uFlash;
varying vec3 vN; varying vec3 vView; varying float vNoise;
uniform float uOpacity;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(vView);
  float facing = max(dot(N, V), 0.0);
  float fres = pow(1.0 - facing, 2.2);
  // saffron (top-left) -> magenta (bottom-right), stirred by the noise
  float g = smoothstep(0.22, 0.78, dot(N, normalize(vec3(-0.65, 0.75, 0.2))) * 0.5 + 0.5 + vNoise * 0.15);
  vec3 base = mix(uB, uA, g);
  base = mix(base, uTint, uTintAmt);
  // white-gold rim; in thinking/success/error it takes on the tint
  vec3 rim = mix(vec3(1.0, 0.9, 0.62), mix(uTint, vec3(1.0), 0.45), uTintAmt * 0.8);
  float inner = 1.0 + 0.4 * (vNoise * 0.5 + 0.5) + facing * 0.25;            // light moving inside
  float spec = pow(max(dot(N, normalize(vec3(-0.45, 0.6, 1.0))), 0.0), 18.0);
  vec3 col = base * inner + rim * fres * 2.4 + vec3(1.0, 0.95, 0.85) * spec * 0.5 + uFlash * 0.5;
  // translucent body, bright opaque rim: reads as light rather than a solid ball
  float alpha = clamp(uOpacity + fres * 0.75 + spec * 0.3 + uFlash * 0.3, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}`;

const SAFFRON = new Color('#ff7a18');
const MAGENTA = new Color('#e0307a');
const TEAL = new Color('#14b8a6');
const GREEN = new Color('#22c55e');
const RED = new Color('#ef4444');
const WHITE = new Color('#ffe9d6');
const HALO = new Color('#ff8a3d');

// target look per state
const LOOK = {
  idle: { disp: 0.05, freq: 1.6, speed: 0.22, ripple: 0, swirl: 0.35, tint: null, tintAmt: 0 },
  listening: { disp: 0.12, freq: 1.7, speed: 0.5, ripple: 0.6, swirl: 0.8, tint: null, tintAmt: 0 },
  thinking: { disp: 0.1, freq: 2.2, speed: 0.7, ripple: 0, swirl: 3.2, tint: TEAL, tintAmt: 0.75 },
  speaking: { disp: 0.06, freq: 1.6, speed: 0.4, ripple: 0, swirl: 0.6, tint: null, tintAmt: 0 },
  success: { disp: 0.07, freq: 1.5, speed: 0.4, ripple: 0, swirl: 1.2, tint: GREEN, tintAmt: 0.8 },
  error: { disp: 0.06, freq: 1.5, speed: 0.4, ripple: 0, swirl: 0.5, tint: RED, tintAmt: 0.7 },
};

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.72, 'rgba(255,255,255,0.32)');
  grd.addColorStop(0.86, 'rgba(255,255,255,0.08)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return new CanvasTexture(c);
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export function createOrb(host, { lowEnd = false } = {}) {
  const renderer = new WebGLRenderer({ antialias: !lowEnd, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'orb-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.z = 4.7;
  const group = new Group();
  scene.add(group);

  const uniforms = {
    uTime: { value: 0 }, uDisp: { value: 0.07 }, uFreq: { value: 1.3 }, uRipple: { value: 0 }, uSpeed: { value: 0.22 },
    uA: { value: SAFFRON.clone() }, uB: { value: MAGENTA.clone() }, uTint: { value: TEAL.clone() }, uTintAmt: { value: 0 }, uFlash: { value: 0 }, uOpacity: { value: 0.55 },
  };
  const sphere = new Mesh(
    new IcosahedronGeometry(1, lowEnd ? 4 : 5),
    new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }),
  );
  sphere.renderOrder = 1;

  // soft additive halo behind the orb
  const haloTex = haloTexture();
  const haloMat = new SpriteMaterial({ map: haloTex, color: new Color('#ff8a3d'), transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, opacity: 0.8 });
  const halo = new Sprite(haloMat);
  halo.scale.setScalar(3.3); // fills the visible height: fades out before the canvas edge
  halo.position.z = -0.6;
  halo.renderOrder = 0;
  scene.add(halo);
  group.add(sphere);

  // orbiting particles
  const COUNT = lowEnd ? 120 : 300;
  const pos = new Float32Array(COUNT * 3);
  const P = Array.from({ length: COUNT }, () => ({
    r: 1.16 + Math.random() * 0.32,
    a: Math.random() * Math.PI * 2,
    tilt: (Math.random() - 0.5) * 1.6,
    spin: (Math.random() * 2 - 1) * Math.PI,
    speed: 0.4 + Math.random() * 0.9,
    bob: Math.random() * Math.PI * 2,
  }));
  const pgeo = new BufferGeometry();
  pgeo.setAttribute('position', new BufferAttribute(pos, 3));
  const tex = dotTexture();
  const pmat = new PointsMaterial({ size: 0.05, map: tex, transparent: true, depthWrite: false, blending: AdditiveBlending, color: WHITE.clone(), opacity: 0.85 });
  const points = new Points(pgeo, pmat);
  group.add(points);

  let state = 'idle';
  let levelSrc = 0;
  let swirl = LOOK.idle.swirl;
  let burst = 0; // particle burst (success)
  let shake = 0; // error shake
  let settleAt = 0; // success/error fall back to idle after a moment
  let t = 0;
  let raf = 0;
  let lastNow = 0;
  const tint = TEAL.clone();
  const tmp = new Color();

  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(host);
  resize();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016;
    lastNow = now;
    t += dt;
    const level = typeof levelSrc === 'function' ? levelSrc(now) : levelSrc;
    let st = state;
    if ((st === 'success' || st === 'error') && now > settleAt) st = 'idle';
    const L = LOOK[st] || LOOK.idle;
    const k = 1 - Math.exp(-dt * 4); // smooth, never snap

    let disp = L.disp;
    let ripple = L.ripple;
    let scale = 1 + Math.sin(t * 1.3) * 0.02; // breathing
    if (st === 'listening') {
      disp += level * 0.22;
      ripple += level * 0.9;
      scale += level * 0.06;
    } else if (st === 'speaking') {
      const pulse = (Math.sin(t * 7.5) * 0.5 + 0.5) * (Math.sin(t * 1.9) * 0.35 + 0.65);
      disp += pulse * 0.05;
      scale += pulse * 0.05;
    } else if (st === 'thinking') {
      scale += Math.sin(t * 3) * 0.015;
    }
    const u = uniforms;
    u.uTime.value = t;
    u.uDisp.value += (disp - u.uDisp.value) * k;
    u.uFreq.value += (L.freq - u.uFreq.value) * k;
    u.uRipple.value += (ripple - u.uRipple.value) * k;
    u.uSpeed.value += (L.speed - u.uSpeed.value) * k;
    if (L.tint) tint.copy(L.tint);
    u.uTint.value.lerp(tint, k);
    u.uTintAmt.value += (L.tintAmt - u.uTintAmt.value) * k;
    u.uFlash.value *= Math.exp(-dt * 3);
    swirl += (L.swirl - swirl) * k;
    burst *= Math.exp(-dt * 2.2);
    shake *= Math.exp(-dt * 6);

    const s = group.scale.x + (scale - group.scale.x) * Math.min(1, k * 2);
    group.scale.setScalar(s);
    // halo: warm saffron-gold, takes the state tint, swells with voice / speech / success
    tmp.copy(HALO).lerp(u.uTint.value, u.uTintAmt.value);
    haloMat.color.copy(tmp);
    const haloBoost = st === 'listening' ? level * 0.35 : st === 'speaking' ? (scale - 1) * 4 : 0;
    haloMat.opacity += (0.8 + haloBoost + u.uFlash.value * 0.4 + Math.sin(t * 1.3) * 0.05 - haloMat.opacity) * k;
    halo.scale.setScalar(Math.min(3.3 * s + u.uFlash.value * 0.3, 3.45));
    halo.position.x = group.position.x;
    group.position.x = shake ? Math.sin(t * 60) * 0.08 * shake : 0;
    group.rotation.y += dt * 0.15;

    tmp.copy(WHITE).lerp(u.uTint.value, u.uTintAmt.value * 0.8);
    pmat.color.copy(tmp);
    for (let i = 0; i < COUNT; i++) {
      const p = P[i];
      p.a += dt * p.speed * swirl;
      const r = p.r + burst * (0.6 + p.speed * 0.5) + Math.sin(t * 1.5 + p.bob) * 0.03;
      const x = Math.cos(p.a) * r;
      const z = Math.sin(p.a) * r;
      const y = Math.sin(p.a + p.spin) * p.tilt * 0.6;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y * Math.cos(p.tilt) + z * Math.sin(p.tilt) * 0.3;
      pos[i * 3 + 2] = z;
    }
    pgeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function play() {
    if (!raf && !document.hidden) {
      lastNow = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  let started = false;
  let disposed = false;
  const onVis = () => (document.hidden ? pause() : started && play());
  document.addEventListener('visibilitychange', onVis);
  // Compile shaders off the main thread where the browser supports it (KHR_parallel_shader_compile),
  // so the first frame never blocks input.
  const ready = (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve())
    .catch(() => {})
    .then(() => {
      if (disposed) return;
      started = true;
      play();
    });

  return {
    ready,
    setState(next) {
      if (next === state) return;
      state = next;
      if (next === 'success') {
        uniforms.uFlash.value = 1;
        burst = 1;
        settleAt = performance.now() + 1400;
      } else if (next === 'error') {
        shake = 1;
        settleAt = performance.now() + 1100;
      }
    },
    setLevel(src) {
      levelSrc = src;
    },
    dispose() {
      disposed = true;
      pause();
      document.removeEventListener('visibilitychange', onVis);
      if (ro) ro.disconnect();
      sphere.geometry.dispose();
      sphere.material.dispose();
      pgeo.dispose();
      pmat.dispose();
      tex.dispose();
      haloMat.dispose();
      haloTex.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
