import { useEffect, useRef, useState } from 'react';

// state: 'idle' | 'listening' | 'thinking' | 'speaking' | 'success' | 'error'
// level: number 0..1, or a getter called every frame (avoids re-rendering React 60 times a second)
//
// A CSS gradient circle shows at once; three.js is fetched afterwards (dynamic import) and fades in.
// No WebGL, or prefers-reduced-motion: the CSS circle stays.

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowEndDevice = () => (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

// Creating a WebGL context is slow (can be hundreds of ms), so this only runs in the deferred load.
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'));
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export default function VoiceOrb({ state = 'idle', level = 0, className = '' }) {
  const host = useRef(null);
  const orb = useRef(null);
  const latest = useRef({ state, level });
  latest.current = { state, level };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (reducedMotion() || !window.WebGLRenderingContext) return undefined;
    let dead = false;
    const load = () =>
      !dead &&
      hasWebGL() &&
      import('./orbScene.js')
        .then(({ createOrb }) => {
          if (dead || !host.current) return;
          orb.current = createOrb(host.current, { lowEnd: lowEndDevice() });
          orb.current.setLevel(latest.current.level);
          orb.current.setState(latest.current.state);
          return orb.current.ready.then(() => !dead && setReady(true));
        })
        .catch(() => {
          /* keep the CSS orb */
        });
    // WebGL is an upgrade: wait until the page has loaded and settled, then use idle time
    let idle = 0;
    const later = () => {
      idle = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 3000 }) : load()), 3000);
    };
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => {
      dead = true;
      window.removeEventListener('load', later);
      clearTimeout(idle);
      if (orb.current) orb.current.dispose();
      orb.current = null;
    };
  }, []);

  useEffect(() => {
    if (orb.current) orb.current.setState(state);
  }, [state]);
  useEffect(() => {
    if (orb.current) orb.current.setLevel(level);
  }, [level]);

  return (
    <div ref={host} className={`orb orb-${state} ${ready ? 'gl' : ''} ${className}`} aria-hidden="true">
      <div className="orb-fallback" />
    </div>
  );
}
