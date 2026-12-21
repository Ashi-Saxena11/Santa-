// Secret Santa hero scene (React Three Fiber + Rapier).
// A zero-gravity pile of glossy Christmas pieces and 3D product words is pulled toward a point behind Santa;
// the cursor is a physics ball that shoves them, leaving a light streak. Pages drive it through mountScene().
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, RoundedBox, useGLTF, useAnimations, Trail, Sparkles, useProgress } from '@react-three/drei';
import { Physics, RigidBody, BallCollider, CapsuleCollider } from '@react-three/rapier';
import { EffectComposer, N8AO, Bloom } from '@react-three/postprocessing';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fontJson from './helvetiker_bold.typeface.json';

const FONT = new FontLoader().parse(fontJson);
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const isReduced = () => reducedQuery.matches;
const rand = (a, b) => a + Math.random() * (b - a);
const BODY = { DYNAMIC: 0, KINEMATIC: 2 };

// ---------- tiny store so the imperative page API can re-render React parts ----------
function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set: (patch) => { state = { ...state, ...patch }; subs.forEach((f) => f()); },
    subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
  };
}
const useStore = (store, sel) => useSyncExternalStore(store.subscribe, () => sel(store.get()));

// ---------- materials (shared) ----------
function useMaterials() {
  return useMemo(() => {
    const stripes = document.createElement('canvas');
    stripes.width = 256; stripes.height = 32;
    const g = stripes.getContext('2d');
    g.fillStyle = '#f2efe9'; g.fillRect(0, 0, 256, 32);
    g.fillStyle = '#c8102e';
    for (let x = -32; x < 256; x += 40) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 18, 32); g.lineTo(x + 34, 0); g.lineTo(x + 16, 0); g.fill(); }
    const caneTex = new THREE.CanvasTexture(stripes);
    caneTex.colorSpace = THREE.SRGBColorSpace;
    caneTex.wrapS = caneTex.wrapT = THREE.RepeatWrapping;
    caneTex.repeat.set(6, 1);
    return {
      red: new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
      white: new THREE.MeshStandardMaterial({ color: '#ece8e2', roughness: 0.5 }),
      black: new THREE.MeshPhysicalMaterial({ color: '#0b0a0c', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
      gold: new THREE.MeshStandardMaterial({ color: '#e0aa45', metalness: 1, roughness: 0.22 }),
      glow: new THREE.MeshStandardMaterial({ color: '#ffd27a', metalness: 0.55, roughness: 0.25, emissive: '#e0a030', emissiveIntensity: 0.55 }),
      cane: new THREE.MeshPhysicalMaterial({ map: caneTex, roughness: 0.25, clearcoat: 1 }),
    };
  }, []);
}

// ---------- piece geometry ----------
const caneCurve = (() => {
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(0, -0.9 + i * 0.15, 0));
  for (let i = 1; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; pts.push(new THREE.Vector3(0.32 + Math.cos(a) * 0.32, 0.3 + Math.sin(a) * 0.32, 0)); }
  pts.push(new THREE.Vector3(0.64, 0.1, 0));
  return new THREE.CatmullRomCurve3(pts);
})();
const caneGeo = new THREE.TubeGeometry(caneCurve, 64, 0.11, 14, false);
const starGeo = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.26 : 0.62, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4 });
  g.center();
  return g;
})();
function wordGeometry(text, size) {
  const one = (t) => {
    const g = new TextGeometry(t, { font: FONT, size, depth: size * 0.5, curveSegments: 6, bevelEnabled: true, bevelThickness: size * 0.08, bevelSize: size * 0.05, bevelSegments: 5 });
    g.center();
    return g;
  };
  const lines = text.split('\n');
  if (lines.length === 1) return one(text);
  // several lines, each centred, stacked top to bottom
  const gap = size * 1.3;
  const merged = mergeGeometries(lines.map((t, i) => one(t).translate(0, ((lines.length - 1) / 2 - i) * gap, 0)));
  merged.center();
  return merged;
}

function GiftMesh({ m, body }) {
  return (
    <group>
      <RoundedBox args={[1, 1, 1]} radius={0.09} smoothness={4} material={body} castShadow receiveShadow />
      <mesh material={m.gold} castShadow><boxGeometry args={[1.03, 1.03, 0.2]} /></mesh>
      <mesh material={m.gold} castShadow><boxGeometry args={[0.2, 1.03, 1.03]} /></mesh>
      <mesh material={m.gold} position={[-0.16, 0.6, 0]} rotation={[0, 0, 0.6]} castShadow><torusGeometry args={[0.18, 0.06, 12, 32]} /></mesh>
      <mesh material={m.gold} position={[0.16, 0.6, 0]} rotation={[0, 0, -0.6]} castShadow><torusGeometry args={[0.18, 0.06, 12, 32]} /></mesh>
    </group>
  );
}
function BaubleMesh({ m, body }) {
  return (
    <group>
      <mesh material={body} castShadow receiveShadow><sphereGeometry args={[0.55, 48, 32]} /></mesh>
      <mesh material={m.gold} position={[0, 0.58, 0]} castShadow><cylinderGeometry args={[0.14, 0.16, 0.16, 24]} /></mesh>
      <mesh material={m.gold} position={[0, 0.7, 0]} rotation={[0, 0, 0]} castShadow><torusGeometry args={[0.07, 0.025, 8, 20]} /></mesh>
    </group>
  );
}

// ---------- a physics piece pulled toward the centre ----------
// a home spot for each piece: a wide, flat ring around Santa with a hole in the middle
// (the goodies sit well behind the logos, so the products read first)
function homeSpot(word) {
  const a = Math.random() * Math.PI * 2;
  const r = word ? rand(0.45, 0.62) : Math.sqrt(rand(0.3, 1.1));
  return { a, r, y: rand(-1, 1), z: word ? rand(-1.5, 0.5) : rand(-11, -4), w: rand(0.02, 0.06) * (Math.random() < 0.5 ? -1 : 1) };
}

// Product logos don't tumble in the pile: they float in two columns that frame Santa, bobbing gently
// and facing the camera, always inside the frame. Slot i of n, as a world position.
const LOGO_REST = 0.66;                                   // tile scale while floating
const LOGO_HALF = { w: 1.6 * LOGO_REST, h: 0.8 * LOGO_REST };
function logoSlot(ctl, i, n, t, out) {
  const z = 1.4 + (i % 2) * 0.5;
  const hh = (ctl.baseZ - z) * ctl.fovTan, hw = hh * ctl.aspect;
  const narrow = ctl.aspect < 0.8;
  const xc = ctl.center.x, reach = (narrow ? 0.44 : 0.28) * 2 * hw, edge = 0.46 * 2 * hw;
  const xl = Math.max(xc - reach, -edge) + LOGO_HALF.w, xr = Math.min(xc + reach, edge) - LOGO_HALF.w;
  const top = 0.4 * 2 * hh - LOGO_HALF.h;                 // under the letterbox bar
  const cols = n >= 4 ? 2 : 1, rows = Math.ceil(n / cols);
  const col = cols === 2 ? i % 2 : 0, row = cols === 2 ? Math.floor(i / 2) : i;
  // the column on the sack's side stops above the sack; the other may come down beside Santa
  const sackCol = ctl.sackSide > 0 ? 1 : 0;
  const floor = col === sackCol || cols === 1 ? ctl.sackMouth.y + LOGO_HALF.h + 0.4 : ctl.santaAt.y + 1.4;
  // even rows, never closer than a tile and a gap, never further apart than needed
  const step = rows > 1 ? Math.max(LOGO_HALF.h * 2 + 0.35, Math.min((top - floor) / (rows - 1), LOGO_HALF.h * 2 + 1.1)) : 0;
  const x = cols === 1 ? xc + (row - (rows - 1) / 2) * (LOGO_HALF.w * 2.3) : col ? xr : xl;
  const y = cols === 1 ? top - 0.6 : top - row * step;
  const ph = col * 2.1 + row * 0.6;
  return out.set(x + Math.cos(t * 0.6 + ph) * 0.18, y + Math.sin(t * 0.9 + ph) * 0.14, z);
}

function Piece({ ctl, kind, scale = 1, focusKey, children, collider = 'hull', startAt }) {
  const api = useRef();
  const home = useMemo(() => homeSpot(focusKey != null), []);
  const goal = useMemo(() => new THREE.Vector3(), []);
  const seen = useRef(ctl.burstId);
  const v = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const start = useMemo(() => {
    if (startAt) return startAt;
    const a = Math.random() * Math.PI * 2, r = rand(9, 16);
    return [Math.cos(a) * r, Math.sin(a) * r * 0.7, rand(-6, 2)];
  }, []);
  const focused = useRef(false);
  const floating = focusKey != null && focusKey.startsWith('p');
  const slotIndex = floating ? Number(focusKey.slice(1)) : 0;
  const dodge = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, dt) => {
    const b = api.current;
    if (!b) return;
    const k = Math.min(dt * 60, 3);
    const t = b.translation();
    const job = focusKey != null ? ctl.collect[focusKey] : null;
    if (focusKey != null) (ctl.wordPos[focusKey] ||= new THREE.Vector3()).set(t.x, t.y, t.z);
    const wantFocus = floating || (focusKey != null && ctl.focus === focusKey) || (job && job.phase !== 'release' && job.phase !== 'chase');

    if (floating && job?.phase === 'release') {
      // spat back out of the sack: pop out of the mouth, then float home to its slot
      delete ctl.collect[focusKey];
      b.setTranslation({ x: ctl.sackMouth.x, y: ctl.sackMouth.y + 0.4, z: ctl.sackMouth.z }, true);
      return;
    }
    if (job?.phase === 'release') {
      // spat back out of the sack: pop up from the mouth and rejoin the pile
      delete ctl.collect[focusKey];
      focused.current = false;
      b.setBodyType(BODY.DYNAMIC, true);
      b.setTranslation({ x: ctl.sackMouth.x, y: ctl.sackMouth.y + 0.4, z: ctl.sackMouth.z }, true);
      const m = b.mass();
      b.applyImpulse({ x: rand(-0.6, 0.6) * 6 * m, y: rand(5, 8) * m, z: rand(0, 3) * m }, true);
      b.applyTorqueImpulse({ x: rand(-1, 1) * m, y: rand(-1, 1) * m, z: rand(-1, 1) * m }, true);
      return;
    }
    if (wantFocus !== focused.current) {
      focused.current = wantFocus;
      b.setBodyType(wantFocus ? BODY.KINEMATIC : BODY.DYNAMIC, true);
      if (!wantFocus) b.applyImpulse({ x: rand(-1, 1), y: rand(-1, 1), z: -2 }, true);
    }
    if (job && job.phase !== 'present' && job.phase !== 'chase') {
      const now = state.clock.elapsedTime;
      if (job.seen !== job.phase) { job.seen = job.phase; job.t0 = now; job.from = new THREE.Vector3(t.x, t.y, t.z); }
      const u = Math.min(1, (now - job.t0) / 0.8);
      const e = u * u * (3 - 2 * u);
      let x, y, z;
      if (job.phase === 'grab' || job.phase === 'carry') {
        // stuck to Santa's raised hand, held up over his head
        const h = ctl.handWorld, a = 1 - Math.exp(-dt * (job.phase === 'grab' ? 9 : 16));
        x = t.x + (h.x - t.x) * a; y = t.y + (h.y + 0.9 - t.y) * a; z = t.z + (h.z + 0.4 - t.z) * a;
      } else if (job.phase === 'drop') {
        // lob it over in an arc and into the sack
        const mo = ctl.sackMouth;
        x = job.from.x + (mo.x - job.from.x) * e; z = job.from.z + (mo.z - job.from.z) * e;
        y = job.from.y + (mo.y - job.from.y) * e + Math.sin(Math.PI * u) * 1.8;
      } else if (job.phase === 'pull') {
        // drawn up out of the sack by Santa's hand, rising over his head
        const mo = ctl.sackMouth, h = ctl.handWorld, w = Math.min(1, (now - job.t0) / 1.3);
        const ew = 1 - Math.pow(1 - w, 3);
        x = mo.x + (h.x - mo.x) * ew; z = mo.z + (h.z + 0.4 - mo.z) * ew;
        y = mo.y - 0.6 + (h.y + 1.1 - (mo.y - 0.6)) * ew;
      } else {
        x = ctl.sackMouth.x; y = ctl.sackMouth.y - 1.2; z = ctl.sackMouth.z;
      }
      b.setNextKinematicTranslation({ x, y, z });
      const spin = job.phase === 'drop' ? now * 7 : Math.sin(now * 2) * 0.2;
      b.setNextKinematicRotation(q.setFromEuler(new THREE.Euler(job.phase === 'drop' ? spin * 0.4 : 0, spin, 0)));
      return;
    }
    if (floating && ctl.focus !== focusKey) {
      // float in its slot; shy away from the cursor, get knocked by a burst, shiver in a rattle
      const now = state.clock.elapsedTime;
      logoSlot(ctl, slotIndex, ctl.productCount || 1, ctl.reduced ? 0 : now, goal);
      if (ctl.burstId !== seen.current) {
        seen.current = ctl.burstId;
        dodge.add(v.set(rand(-1, 1), rand(-1, 1), rand(0, 1)).normalize().multiplyScalar(ctl.burstPower * 0.35));
      }
      // pushed by the cursor until it is clear of it (measured from where the logo is now), at most 2.6 away
      const pt = ctl.pointerAt;
      const dx = goal.x + dodge.x - pt.x, dy = goal.y + dodge.y - pt.y, d = Math.hypot(dx, dy);
      if (d < 2.8 && d > 1e-3) dodge.add(v.set(dx / d, dy / d, 0).multiplyScalar((2.8 - d) * 5 * dt));
      else dodge.multiplyScalar(Math.exp(-dt * 1.2));
      if (dodge.length() > 2.6) dodge.setLength(2.6);
      const crush = Math.min(1, Math.max(0, (ctl.pull - 1) / 2.5));
      goal.lerp(ctl.center, crush * 0.7).add(dodge);
      if (ctl.rattle > 0) goal.add(v.set(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(ctl.rattle * 0.6));
      const a = 1 - Math.exp(-dt * 2.6);
      b.setNextKinematicTranslation({ x: t.x + (goal.x - t.x) * a, y: t.y + (goal.y - t.y) * a, z: t.z + (goal.z - t.z) * a });
      const r = b.rotation(), ph = slotIndex * 1.9, calm = ctl.reduced ? 0 : 1;
      q.set(r.x, r.y, r.z, r.w).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(
        Math.sin(now * 0.7 + ph) * 0.14 * calm, Math.sin(now * 0.5 + ph) * 0.38 * calm, Math.sin(now * 0.9 + ph) * 0.09 * calm)), a);
      b.setNextKinematicRotation(q);
      return;
    }
    if (wantFocus) {
      // glide to the front and face the camera
      const target = ctl.focusAt;
      const a = 1 - Math.exp(-dt * 5);
      b.setNextKinematicTranslation({ x: t.x + (target.x - t.x) * a, y: t.y + (target.y - t.y) * a, z: t.z + (target.z - t.z) * a });
      const r = b.rotation();
      q.set(r.x, r.y, r.z, r.w).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.sin(state.clock.elapsedTime * 0.8) * 0.12, 0)), a);
      b.setNextKinematicRotation(q);
      return;
    }

    const m = b.mass();
    // drift toward this piece's own home, which slowly orbits; squeezing pulls homes into the centre
    const ang = home.a + state.clock.elapsedTime * home.w;
    const crush = Math.min(1, Math.max(0, (ctl.pull - 1) / 2.5));
    const spread = (1 - crush);
    goal.set(
      ctl.center.x + Math.cos(ang) * home.r * ctl.spreadX * spread,
      ctl.center.y + 0.6 + (Math.sin(ang) * 0.55 + home.y * 0.45) * home.r * ctl.spreadY * spread,
      ctl.center.z + home.z * spread,
    );
    v.set(goal.x - t.x, goal.y - t.y, goal.z - t.z).multiplyScalar(0.12 * Math.max(1, ctl.pull) * m * k);
    b.applyImpulse(v, true);
    if (ctl.burstId !== seen.current) {
      seen.current = ctl.burstId;
      v.set(t.x - ctl.center.x, t.y - ctl.center.y, t.z - ctl.center.z).normalize().multiplyScalar(ctl.burstPower * m * rand(0.6, 1.4));
      v.z += rand(0, ctl.burstPower * 0.4) * m;
      b.applyImpulse(v, true);
      b.applyTorqueImpulse({ x: rand(-1, 1) * m, y: rand(-1, 1) * m, z: rand(-1, 1) * m }, true);
    }
    if (ctl.rattle > 0) b.applyImpulse({ x: rand(-1, 1) * ctl.rattle * m, y: rand(-1, 1) * ctl.rattle * m, z: rand(-1, 1) * ctl.rattle * m * 0.5 }, true);
  });

  return (
    // a piece spawned inside the sack starts kinematic, so the sack's collider can't fling it on its first step
    <RigidBody ref={api} colliders={collider} position={start} type={startAt ? 'kinematicPosition' : 'dynamic'}
      rotation={startAt ? [0, 0, 0] : [Math.random() * 6, Math.random() * 6, Math.random() * 6]}
      linearDamping={4} angularDamping={1} friction={0.1} restitution={0.2} scale={scale}>
      {children}
    </RigidBody>
  );
}

// when held, bagged or presented, grow or shrink a piece so it always fits inside the frame
function useShowScale(ctl, focusKey, width, maxShow = 1.8, rest = 1) {
  const g = useRef();
  useFrame((_, dt) => {
    if (!g.current) return;
    const job = focusKey != null ? ctl.collect[focusKey] : null;
    const hand = Math.min(0.6, 2.6 / width);
    let target = rest, speed = 6;
    if (job?.phase === 'grab' || job?.phase === 'carry') target = hand;
    else if (job?.phase === 'pull') { target = hand; speed = 3; }
    else if (job?.phase === 'drop') { target = hand * 0.25; speed = 4; }
    else if (job?.phase === 'bagged') { target = 0.001; speed = 14; }
    else if (job?.phase === 'present' || (focusKey != null && ctl.focus === focusKey)) target = Math.min(maxShow, ctl.focusFitW / width);
    const k = g.current.scale.x + (target - g.current.scale.x) * (1 - Math.exp(-dt * speed));
    g.current.scale.setScalar(k);
  });
  return g;
}

function Word({ ctl, text, material, size = 0.9, focusKey, fromSack }) {
  const geo = useMemo(() => wordGeometry(text, size), [text, size]);
  const width = useMemo(() => { geo.computeBoundingBox(); return geo.boundingBox.max.x - geo.boundingBox.min.x; }, [geo]);
  const g = useShowScale(ctl, focusKey, width);
  return (
    // pulled out of the sack, it never joins the pile, so it needs no collider (a 0.001-scale one has no mass)
    <Piece ctl={ctl} focusKey={focusKey} collider={fromSack ? false : 'cuboid'} startAt={fromSack ? [ctl.sackMouth.x, ctl.sackMouth.y - 0.6, ctl.sackMouth.z] : null}>
      <group ref={g} scale={fromSack ? 0.001 : 1}><mesh geometry={geo} material={material} castShadow receiveShadow /></group>
    </Piece>
  );
}

// ---------- product logo tiles ----------
// The logo is drawn onto a rounded card filled with the image's own background colour,
// so a white logo stays on black and a dark one on white. The tile's body is the brand colour.
const TILE = { w: 3.2, h: 1.6, d: 0.34 };
function logoTexture(src) {
  const W = 1024, H = 512, R = 70;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const img = new Image();
  img.onload = () => {
    const probe = document.createElement('canvas');
    probe.width = img.width; probe.height = img.height;
    const pg = probe.getContext('2d');
    pg.drawImage(img, 0, 0);
    const [r, gr, b, a] = pg.getImageData(1, 1, 1, 1).data;
    const g = c.getContext('2d');
    g.beginPath(); g.roundRect(0, 0, W, H, R); g.closePath();
    g.fillStyle = a < 20 ? '#ffffff' : `rgb(${r},${gr},${b})`;
    g.fill();
    g.save(); g.clip();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const pad = 64, s = Math.min((W - pad * 2) / img.width, (H - pad * 2) / img.height);
    g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
    g.restore();
    tex.needsUpdate = true;
  };
  img.src = src;
  return tex;
}

function Logo({ ctl, product, focusKey }) {
  const mats = useMemo(() => ({
    body: new THREE.MeshPhysicalMaterial({ color: product.color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 }),
    face: new THREE.MeshStandardMaterial({ map: logoTexture(product.logo), roughness: 0.42, transparent: true, alphaTest: 0.5 }),
  }), [product.logo, product.color]);
  const g = useShowScale(ctl, focusKey, TILE.w, 1.6, LOGO_REST);
  const fw = TILE.w - 0.22, fh = TILE.h - 0.22;
  return (
    <Piece ctl={ctl} focusKey={focusKey} collider="cuboid">
      <group ref={g}>
        <RoundedBox args={[TILE.w, TILE.h, TILE.d]} radius={0.16} smoothness={4} material={mats.body} castShadow receiveShadow />
        <mesh material={mats.face} position={[0, 0, TILE.d / 2 + 0.006]}><planeGeometry args={[fw, fh]} /></mesh>
        <mesh material={mats.face} position={[0, 0, -TILE.d / 2 - 0.006]} rotation-y={Math.PI}><planeGeometry args={[fw, fh]} /></mesh>
      </group>
    </Piece>
  );
}

// ---------- the cursor: a kinematic ball + a light streak ----------
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function Pointer({ ctl }) {
  const ball = useRef();
  const tip = useRef();
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ pointer, viewport, camera }) => {
    const vp = viewport.getCurrentViewport(camera, [0, 0, 0]);
    p.set((pointer.x * vp.width) / 2, (pointer.y * vp.height) / 2, 0);
    if (ctl.reduced) p.set(999, 999, 0);
    // the pointer sits at 0,0 until it first moves (and on touch screens): no dodging until then
    if (pointer.x === 0 && pointer.y === 0) ctl.pointerAt.set(999, 999, 0); else ctl.pointerAt.copy(p);
    ball.current?.setNextKinematicTranslation(p);
    tip.current?.position.set(p.x, p.y, 2);
  });
  return (
    <>
      <RigidBody ref={ball} type="kinematicPosition" colliders={false} position={[999, 999, 0]}>
        <BallCollider args={[1.5]} />
      </RigidBody>
      {/* the light streak follows a mouse; on touch screens it would jump between taps */}
      {!COARSE && (
        <Trail width={0.9} length={5} color="#ff8fa3" attenuation={(t) => t * t} decay={1.2}>
          <mesh ref={tip}><sphereGeometry args={[0.001]} /><meshBasicMaterial transparent opacity={0} /></mesh>
        </Trail>
      )}
    </>
  );
}

// ---------- Santa ----------
const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u) => 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2);
const damp = THREE.MathUtils.damp;

function Santa({ ctl, onReady }) {
  const { scene, animations } = useGLTF('/models/santa.glb');
  const root = useRef(), hop = useRef(), pivot = useRef(), body = useRef();
  const { actions, names } = useAnimations(animations, root);
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const s = 3.8 / size.y;
    const c = box.getCenter(new THREE.Vector3());
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        if (o.material) { o.material.roughness = 0.62; o.material.envMapIntensity = 1.2; }
      }
    });
    return { s, offset: [-c.x * s, -box.min.y * s, -c.z * s] };
  }, [scene]);
  const bones = useMemo(() => ({
    head: scene.getObjectByName('Head'),
    handL: scene.getObjectByName('HandL') || scene.getObjectByName('Hand.L'), // the loader strips dots from names
    handR: scene.getObjectByName('HandR') || scene.getObjectByName('Hand.R'),
    core: scene.getObjectByName('CORE'),
  }), [scene]);
  const tmp = useMemo(() => ({ w: new THREE.Vector3(), rest: new THREE.Vector3() }), []);
  const st = useRef({ yaw: Math.PI / 2, x: 0, y: 0, reach: 0, headY: 0, headX: 0, land: -9, lean: 0, clip: 'idle', started: false,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), want: new THREE.Vector3() });
  const tail = useRef();
  const play = (name) => {
    const n = names.find((x) => new RegExp(name, 'i').test(x));
    const a = n && actions[n];
    if (!a || (a.isRunning() && a.getEffectiveWeight() > 0.99)) return;
    Object.values(actions).forEach((x) => x !== a && x?.isRunning() && x.fadeOut(0.4));
    a.reset().setEffectiveTimeScale(name === 'sprint' ? 1.25 : 1).fadeIn(0.4).play();
  };

  useEffect(() => {
    const idle = names.find((n) => /idle/i.test(n)) || names[0];
    actions[idle]?.reset().fadeIn(0.4).play();
    ctl.santa = { actions, names };
    onReady?.();
  }, [actions, names]);

  useFrame(({ pointer, clock }, dt) => {
    if (!root.current) return;
    const t = clock.elapsedTime, S = st.current;
    const calm = ctl.reduced;
    if (!S.started) { S.pos.copy(ctl.santaAt); S.started = true; }

    // fly toward the goal (or home) with a smooth arrive: speed up, cruise, ease in
    S.want.copy(ctl.santaGoal && !calm ? ctl.santaGoal : ctl.santaAt);
    const dx = S.want.x - S.pos.x, dy = S.want.y - S.pos.y, dz = S.want.z - S.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    const top = ctl.santaSpeed * Math.min(1, dist / 2.2);
    const kk = dist > 1e-4 ? top / dist : 0;
    S.vel.x = damp(S.vel.x, dx * kk, 3.2, dt); S.vel.y = damp(S.vel.y, dy * kk, 3.2, dt); S.vel.z = damp(S.vel.z, dz * kk, 3.2, dt);
    S.pos.addScaledVector(S.vel, dt);
    ctl.santaPos.copy(S.pos);
    const speed = S.vel.length(), flat = Math.hypot(S.vel.x, S.vel.z);

    // animation: run in the air when moving fast, walk when drifting, idle when parked
    const clip = ctl.sackShake || speed > 3.2 ? 'sprint' : speed > 0.9 ? 'walk' : 'idle';
    if (clip !== S.clip && !calm) { S.clip = clip; play(clip); }

    // facing: where he's flying; when parked, follow the cursor or turn to the sack
    ctl.turn = damp(ctl.turn, ctl.grabbing ? 1 : 0, 5, dt);
    const look = calm ? 0 : pointer.x * 0.5;
    const FRONT = Math.PI / 2; // facing the camera
    let yaw = FRONT + look * (1 - ctl.turn) + ctl.turn * 0.8 * ctl.sackSide + (calm ? 0 : Math.sin(t * 0.6) * 0.08);
    if (flat > 0.8) {
      // lean toward where he's flying, but keep his face to the camera: never more than ~40° away
      let travel = Math.atan2(S.vel.z, -S.vel.x) - FRONT;
      travel = Math.atan2(Math.sin(travel), Math.cos(travel));
      yaw = FRONT + Math.max(-0.7, Math.min(0.7, travel));
    }
    let dYaw = yaw - S.yaw; dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    S.yaw += dYaw * (1 - Math.exp(-dt * 7));
    root.current.rotation.y = S.yaw;
    S.lean = damp(S.lean, Math.min(0.45, speed * 0.06), 5, dt);

    // a constant little groove: bounce on the beat and sway
    const beat = calm ? 0 : Math.abs(Math.sin(t * 3.2));
    let lift = beat * 0.12, spinY = 0, flipX = 0, squash = 0;
    root.current.rotation.z = calm ? 0 : Math.sin(t * 1.6) * 0.05;

    // tricks: a twirl with a hop, or a full backflip
    const tr = ctl.trick;
    if (tr && !calm) {
      const dur = tr.type === 'flip' ? 1.15 : 0.85;
      const u = (t - tr.t0) / dur;
      if (u < 1) {
        const e = easeInOut(Math.max(0, u));
        lift += Math.sin(Math.PI * Math.max(0, u)) * (tr.type === 'flip' ? 2.8 : 1.1);
        if (tr.type === 'flip') flipX = -e * Math.PI * 2; else spinY = easeOutBack(Math.max(0, u)) * Math.PI * 2;
        squash = u < 0.12 ? Math.sin((u / 0.12) * Math.PI) * 0.18 : -0.08 * Math.sin(Math.PI * u);
      } else { S.land = tr.t0 + dur; ctl.trick = null; }
    }
    const sinceLand = t - S.land;
    if (sinceLand < 0.6) squash += Math.exp(-sinceLand * 7) * Math.cos(sinceLand * 26) * 0.2;
    if (ctl.sackShake && !calm) { lift += Math.abs(Math.sin(t * 14)) * 0.25; root.current.rotation.z = Math.sin(t * 28) * 0.08; }

    S.y = damp(S.y, lift, 18, dt);
    const bob = speed > 0.9 ? Math.sin(t * 7) * 0.18 : 0;
    root.current.position.set(S.pos.x, S.pos.y + S.y + bob, S.pos.z);
    if (hop.current) hop.current.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    // the model faces -X inside the pivot, so +Z tips him forward and a full -Z turn is a backflip
    if (pivot.current) { pivot.current.rotation.z = S.lean + flipX; pivot.current.rotation.y = spinY; }
    body.current?.setNextKinematicTranslation({ x: S.pos.x, y: S.pos.y + 1.9 + S.y, z: S.pos.z });
    tail.current?.position.set(S.pos.x, S.pos.y + 1.4 + S.y, S.pos.z - 0.3);
    // where the free hand reaches: overhead while carrying, toward the sack when dropping
    ctl.handAt.set(S.pos.x + ctl.turn * ctl.sackSide * 1.2, S.pos.y + 3.8 + S.y, S.pos.z + 0.8);

    // head tracks the cursor (after the clip has posed it)
    if (bones.head && !calm) {
      S.headY = damp(S.headY, pointer.x * 0.45, 8, dt);
      S.headX = damp(S.headX, -pointer.y * 0.25, 8, dt);
      bones.head.rotation.y += S.headY; bones.head.rotation.x += S.headX;
    }

    // the hand on the sack side really reaches up for the logo
    const hand = ctl.sackSide > 0 ? bones.handL : bones.handR;
    S.reach = damp(S.reach, ctl.grabbing ? 1 : 0, ctl.grabbing ? 7 : 4, dt);
    if (hand?.parent) {
      hand.getWorldPosition(tmp.rest);
      const k = S.reach;
      tmp.w.copy(tmp.rest).lerp(ctl.handAt, k * 0.85);
      if (k > 0.01) {
        hand.parent.updateWorldMatrix(true, false);
        hand.position.copy(hand.parent.worldToLocal(tmp.w.clone()));
      }
      hand.getWorldPosition(ctl.handWorld);
    } else ctl.handWorld.copy(ctl.handAt);
  });
  return (
    <>
      <group ref={root}>
        <group ref={hop}>
          <group ref={pivot} position={[0, 1.9, 0]}>
            <group position={[0, -1.9, 0]}>
              <group scale={fit.s} position={fit.offset}><primitive object={scene} /></group>
            </group>
          </group>
        </group>
      </group>
      <RigidBody ref={body} type="kinematicPosition" colliders={false}>
        <CapsuleCollider args={[1.0, 1.25]} />
      </RigidBody>
    </>
  );
}

// ---------- Santa's sack ----------
const sackGeo = (() => {
  // a fat, slightly lumpy bag, cinched at the neck with a frilled opening
  const pts = [];
  const prof = [[0, 0], [0.55, 0.02], [0.95, 0.2], [1.12, 0.55], [1.15, 0.95], [1.02, 1.35], [0.72, 1.68], [0.4, 1.86], [0.33, 1.92], [0.48, 2.05], [0.62, 2.22], [0.58, 2.28], [0.5, 2.2]];
  prof.forEach(([r, y]) => pts.push(new THREE.Vector2(r, y)));
  const g = new THREE.LatheGeometry(pts, 48);
  const pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.z, v.x);
    const bump = 1 + 0.06 * Math.sin(a * 5 + v.y * 3) * Math.sin(v.y * 2.2) + (v.y < 1.8 ? 0.05 * Math.sin(a * 2 + 1) : 0);
    pos.setXYZ(i, v.x * bump, v.y, v.z * bump);
  }
  g.computeVertexNormals();
  return g;
})();

function Sack({ ctl }) {
  const m = useMaterials();
  const cloth = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#b3142e', roughness: 0.78, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff8fa3'), side: THREE.DoubleSide }), []);
  const inside = useMemo(() => new THREE.MeshBasicMaterial({ color: '#12070b' }), []);
  const g = useRef(), puff = useRef(), body = useRef();
  const puffMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false }), []);
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    const s = ctl.sackAt, t = clock.elapsedTime;
    ctl.now = t;
    // squash and stretch each time something lands in it
    const since = t - ctl.sackPulseAt;
    const wob = since < 1.2 ? Math.exp(-since * 4) * Math.sin(since * 22) * 0.14 : 0;
    g.current.position.set(s.x, s.y + Math.sin(t * 1.3 + 1) * 0.04, s.z);
    g.current.scale.set(ctl.sackScale * (1 + wob * 0.6), ctl.sackScale * (1 - wob), ctl.sackScale * (1 + wob * 0.6));
    g.current.rotation.z = Math.sin(t * 0.9) * 0.04 + (ctl.sackShake ? Math.sin(t * 40) * 0.05 : 0);
    g.current.rotation.y = -0.4 * ctl.sackSide;
    body.current?.setNextKinematicTranslation({ x: s.x, y: s.y + 1.1 * ctl.sackScale, z: s.z });
    // golden puff out of the mouth
    if (puff.current) {
      const u = Math.min(1, since / 0.7);
      puff.current.scale.setScalar(0.3 + u * 2.4);
      puffMat.opacity = since < 0.7 ? (1 - u) * 0.9 : 0;
    }
  });
  return (
    <>
      <group ref={g}>
        <mesh geometry={sackGeo} material={cloth} castShadow receiveShadow />
        <mesh material={inside} position={[0, 2.2, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.5, 32]} /></mesh>
        <mesh material={m.gold} position={[0, 1.9, 0]} rotation-x={Math.PI / 2} castShadow><torusGeometry args={[0.36, 0.07, 12, 40]} /></mesh>
        <mesh material={m.gold} position={[0.3, 1.62, 0.28]} rotation={[0.4, 0, 0.5]} castShadow><cylinderGeometry args={[0.05, 0.05, 0.6, 10]} /></mesh>
        <mesh material={m.gold} position={[0.44, 1.32, 0.4]} castShadow><sphereGeometry args={[0.1, 16, 12]} /></mesh>
        <mesh ref={puff} material={puffMat} position={[0, 2.35, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.35, 0.55, 40]} /></mesh>
      </group>
      <RigidBody ref={body} type="kinematicPosition" colliders={false}>
        <BallCollider args={[1.3]} />
      </RigidBody>
    </>
  );
}

// ---------- layout + camera ----------
function Rig({ ctl, layout }) {
  const { size, camera } = useThree();
  useLayoutEffect(() => {
    const l = layout?.(size.width, size.height) || {};
    ctl.baseZ = 19 * (l.zoom || 1);
    const vh = 2 * ctl.baseZ * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const vw = vh * (size.width / size.height);
    ctl.center.set((l.x || 0) * vw, (l.y || 0) * vh, -2);
    ctl.santaAt.set(ctl.center.x, ctl.center.y - 2.4, 3.2);
    // sack sits on Santa's side that faces the middle of the frame
    ctl.sackSide = ctl.center.x > 0.5 ? -1 : 1;
    const narrow = size.width / size.height < 0.8;
    ctl.sackScale = narrow ? 0.72 : l.zoom > 1.2 ? 0.78 : 0.82;
    // on a phone the sack sits just behind Santa so it never hides him
    ctl.sackAt.set(ctl.santaAt.x + ctl.sackSide * (narrow ? 1.9 : 2.6), ctl.santaAt.y - 0.2, ctl.santaAt.z + (narrow ? -0.6 : 0.4));
    ctl.sackMouth.set(ctl.sackAt.x, ctl.sackAt.y + 2.3 * ctl.sackScale, ctl.sackAt.z);
    ctl.fovTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    ctl.aspect = size.width / size.height;
    ctl.roam = l.roam || [-0.42, 0.42, -0.34, 0.3];
    ctl.santaSpeed = narrow ? 9 : 14;
    // how wide the pile may spread: most of the visible frame around the centre
    ctl.spreadX = Math.min(vw * 0.48, 15);
    // ...and never up under the header: the layout can reserve a top margin in px
    const topW = ((l.top || 0) / size.height) * vh;
    ctl.spreadY = Math.max(2, Math.min(vh * 0.42, 9, vh / 2 - topW - ctl.center.y - 1.7));
    // presenting spot: in front of the pile, above Santa's head, kept inside the frame
    const fz = 6.6, d = ctl.baseZ - fz;
    const fh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), fw = fh * (size.width / size.height);
    ctl.focusFitW = Math.max(2, 2 * (fw / 2 - Math.abs(ctl.center.x)) * (narrow ? 0.66 : 0.7));
    // the two-line word on a phone is taller: keep it clear of the top edge
    ctl.focusAt.set(ctl.center.x, Math.min(ctl.center.y + 1.3, fh / 2 - (narrow ? 2.6 : 1.6) - ((l.top || 0) / size.height) * fh), fz);
  }, [size.width, size.height]);
  useFrame(({ pointer }, dt) => {
    const a = 1 - Math.exp(-dt * 3);
    const px = ctl.reduced ? 0 : pointer.x * 0.6, py = ctl.reduced ? 0 : pointer.y * 0.35;
    camera.position.x += (px + ctl.dolly.x - camera.position.x) * a;
    camera.position.y += (py + ctl.dolly.y - camera.position.y) * a;
    camera.position.z += (ctl.baseZ + ctl.dolly.z - camera.position.z) * a;
    camera.lookAt(ctl.dolly.x * 0.5, ctl.dolly.y * 0.5, 0);
  });
  return null;
}

function Pile({ ctl, store }) {
  const m = useMaterials();
  const small = Math.min(innerWidth, innerHeight) < 700;
  const products = useStore(store, (s) => s.products);
  const extra = useStore(store, (s) => s.extraWords);
  ctl.productCount = products.length;
  const pieces = useMemo(() => {
    const bodies = [m.red, m.white, m.black];
    const list = [];
    // phones get a quiet backdrop: a handful of pieces, so the logos and Santa stay the story
    const phone = innerWidth < 600;
    const n = phone ? { gift: 2, bauble: 2, cane: 1, star: 1 } : small ? { gift: 3, bauble: 4, cane: 2, star: 2 } : { gift: 6, bauble: 7, cane: 3, star: 4 };
    for (let i = 0; i < n.gift; i++) list.push({ id: 'g' + i, kind: 'gift', body: bodies[i % 3], scale: rand(0.6, 0.95) });
    for (let i = 0; i < n.bauble; i++) list.push({ id: 'b' + i, kind: 'bauble', body: [m.red, m.white, m.black, m.gold][i % 4], scale: rand(0.55, 0.9) });
    for (let i = 0; i < n.cane; i++) list.push({ id: 'c' + i, kind: 'cane', scale: rand(0.7, 1.0) });
    for (let i = 0; i < n.star; i++) list.push({ id: 's' + i, kind: 'star', scale: rand(0.6, 0.95) });
    return list;
  }, [m]);
  const wordMats = [m.red, m.gold, m.white];
  return (
    <>
      {pieces.map((p) => {
        if (p.kind === 'gift') return <Piece key={p.id} ctl={ctl} scale={p.scale} collider="cuboid"><GiftMesh m={m} body={p.body} /></Piece>;
        if (p.kind === 'bauble') return <Piece key={p.id} ctl={ctl} scale={p.scale} collider="ball"><BaubleMesh m={m} body={p.body} /></Piece>;
        if (p.kind === 'cane') return <Piece key={p.id} ctl={ctl} scale={p.scale}><mesh geometry={caneGeo} material={m.cane} castShadow receiveShadow /></Piece>;
        return <Piece key={p.id} ctl={ctl} scale={p.scale}><mesh geometry={starGeo} material={m.gold} castShadow receiveShadow /></Piece>;
      })}
      {products.map((w, i) => (typeof w === 'string'
        ? <Word key={'p' + w} ctl={ctl} text={w} material={wordMats[i % 3]} size={small ? 1.05 : 1.35} focusKey={'p' + i} />
        : <Logo key={'p' + w.name} ctl={ctl} product={w} focusKey={'p' + i} />))}
      {extra.map((w) => <Word key={w.id} ctl={ctl} text={w.text} material={w.fromSack ? m.glow : m.gold} size={w.size} focusKey={w.id} fromSack={w.fromSack} />)}
    </>
  );
}

function ReadySignal({ onReady }) {
  useEffect(() => { onReady(); }, []);
  return null;
}

function Scene({ ctl, store, layout, onReady }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  return (
    <>
      <color attach="background" args={['#17111a']} />
      <ambientLight intensity={0.9} />
      <spotLight position={[10, 12, 14]} angle={0.3} penumbra={1} intensity={5} decay={0} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <directionalLight position={[-8, -4, 6]} intensity={0.6} color="#ff6b85" />
      <Rig ctl={ctl} layout={layout} />
      <Physics gravity={[0, 0, 0]} timeStep="vary">
        <Pointer ctl={ctl} />
        <Suspense fallback={null}>
          <Santa ctl={ctl} />
          <Sack ctl={ctl} />
          <Pile ctl={ctl} store={store} />
          <ReadySignal onReady={onReady} />
        </Suspense>
      </Physics>
      <Sparkles count={small ? 60 : 140} scale={[26, 16, 10]} size={2.2} speed={0.35} opacity={0.7} color="#fff3f5" />
      <Environment resolution={256}>
        <group rotation={[-Math.PI / 3, 0, 1]}>
          <Lightformer form="circle" intensity={4} rotation-x={Math.PI / 2} position={[0, 5, -9]} scale={2} />
          <Lightformer form="circle" intensity={2} rotation-y={Math.PI / 2} position={[-5, 1, -1]} scale={2} />
          <Lightformer form="circle" intensity={2} rotation-y={Math.PI / 2} position={[-5, -1, -1]} scale={2} />
          <Lightformer form="circle" intensity={2} rotation-y={-Math.PI / 2} position={[10, 1, 0]} scale={8} />
          <Lightformer form="ring" color="#ff2d55" intensity={6} position={[10, 10, 0]} scale={10} />
        </group>
      </Environment>
      <EffectComposer multisampling={small ? 0 : 4}>
        <N8AO aoRadius={1.4} intensity={small ? 1.8 : 2.4} distanceFalloff={1} />
        <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.35} />
      </EffectComposer>
    </>
  );
}

// ---------- intro counter (0 → 100 while assets load) ----------
function Loader({ done }) {
  const { progress } = useProgress();
  const shown = useRef(0);
  const ref = useRef();
  const wrap = useRef();
  useEffect(() => {
    // never hold the page hostage: give up waiting after 4.5 s (slow GPU, no WebGL)
    const giveUp = setTimeout(() => { done.current = true; }, 4500);
    return () => clearTimeout(giveUp);
  }, []);
  useEffect(() => {
    let raf, last = performance.now();
    const tick = (now = performance.now()) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const target = done.current ? 100 : Math.min(progress, 96);
      // count at a steady pace (fast once everything is ready), never past what has loaded
      const speed = done.current ? 160 : 70;
      shown.current = Math.min(target, shown.current + speed * dt);
      if (ref.current) ref.current.textContent = String(Math.round(shown.current)).padStart(3, '0');
      if (done.current && shown.current > 99.4) { if (ref.current) ref.current.textContent = '100'; wrap.current?.classList.add('ss-loader-out'); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress]);
  // portalled to <body> so the intro covers the page UI too
  return createPortal(
    <div ref={wrap} className="ss-loader" aria-hidden="true">
      <span className="ss-loader-word">Secret&nbsp;Santa&nbsp;’26</span>
      <span ref={ref} className="ss-loader-count">000</span>
    </div>,
    document.body,
  );
}

// ---------- the finale: confetti and a title under the word Santa pulled out ----------
// Inside the canvas: where the sack mouth and the presented word sit on screen, for the DOM layer.
function Projector({ ctl }) {
  const { camera, size, gl } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const r = gl.domElement.getBoundingClientRect();
    const to = (out) => { out.x = r.left + (v.x * 0.5 + 0.5) * size.width; out.y = r.top + (-v.y * 0.5 + 0.5) * size.height; };
    v.copy(ctl.sackMouth).project(camera); to(ctl.screen.mouth);
    v.set(ctl.focusAt.x, ctl.focusAt.y, ctl.focusAt.z).project(camera); to(ctl.screen.word);
    v.set(ctl.focusAt.x, ctl.focusAt.y - 1.25, ctl.focusAt.z).project(camera); to(ctl.screen.under);
    // the word's box on screen (its widest fitted size), so the confetti can keep clear of it
    const hw = ctl.focusFitW / 2;
    v.set(ctl.focusAt.x - hw, ctl.focusAt.y + 0.9, ctl.focusAt.z).project(camera); to(ctl.screen.wordTL);
    v.set(ctl.focusAt.x + hw, ctl.focusAt.y - 0.9, ctl.focusAt.z).project(camera); to(ctl.screen.wordBR);
  });
  return null;
}

// A restrained gold-foil palette: mostly golds and ivory, a little cranberry.
const FOIL = ['#e9c46a', '#e9c46a', '#f3dca2', '#f3dca2', '#fff8ec', '#c9a24a', '#d9a48c', '#9e1b32'];
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(Math.min(255, c * k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
function Celebration({ ctl }) {
  const cvs = useRef(), cap = useRef();
  useEffect(() => {
    const c = cvs.current, g = c.getContext('2d');
    let parts = [], raf = 0, last = performance.now(), dpr = 1, timers = [];
    const fit = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    };
    fit();
    addEventListener('resize', fit);

    // Places the confetti must stay clear of: page text marked data-confetti-avoid, the word, its caption.
    const zones = () => {
      const out = [];
      const add = (l, t, r, b, pad, page = false) => { if (r - l > 2 && b - t > 2) out.push({ l: l - pad, t: t - pad, r: r + pad, b: b + pad, page }); };
      for (const el of document.querySelectorAll('[data-confetti-avoid]')) {
        if (el.hidden || el.closest('[hidden]')) continue;
        const r = el.getBoundingClientRect();
        add(r.left, r.top, r.right, r.bottom, 18, true);
      }
      const a = ctl.screen.wordTL, z = ctl.screen.wordBR;
      add(Math.min(a.x, z.x), Math.min(a.y, z.y), Math.max(a.x, z.x), Math.max(a.y, z.y), 26);
      if (cap.current?.classList.contains('on')) {
        const r = cap.current.getBoundingClientRect();
        add(r.left, r.top, r.right, r.bottom, 14);
      }
      return out;
    };
    const inside = (zs, x, y) => zs.some((q) => x > q.l && x < q.r && y > q.t && y < q.b);

    // Free vertical lanes: the stretches of screen width that no zone covers.
    const lanes = (zs) => {
      const cut = zs.filter((q) => q.page).map((q) => [Math.max(0, q.l), Math.min(innerWidth, q.r)]).sort((p, q) => p[0] - q[0]);
      const free = []; let x = 12;
      for (const [l, r] of cut) { if (l - x >= 90) free.push([x, l]); x = Math.max(x, r); }
      if (innerWidth - 12 - x >= 90) free.push([x, innerWidth - 12]);
      return free;
    };

    const add = (kind, x, y, extra = {}) => {
      const color = FOIL[(Math.random() * FOIL.length) | 0];
      parts.push({
        kind, x, y, vx: rand(-14, 14), vy: rand(30, 70), rot: rand(0, 6.3), vr: rand(-2.2, 2.2), flip: rand(0, 6.3), vf: rand(2.5, 5.5),
        sway: rand(14, 34), phase: rand(0, 6.3), size: kind === 'spark' ? rand(3, 6) : kind === 'ribbon' ? rand(16, 26) : rand(4.5, 7.5),
        color, life: 0, max: rand(7, 9.5), vis: 0, delay: 0, ...extra,
      });
    };

    const draw = (p, alpha) => {
      g.save();
      g.translate(p.x, p.y);
      if (p.kind === 'spark') {
        // a four-point glint that twinkles
        const tw = 0.55 + 0.45 * Math.sin(p.life * 5 + p.phase);
        g.globalAlpha = alpha * tw;
        g.fillStyle = '#fff4d6';
        g.shadowColor = 'rgba(255, 214, 140, 0.9)'; g.shadowBlur = 10;
        const s = p.size * (0.8 + 0.4 * tw);
        g.beginPath();
        g.moveTo(0, -s * 2); g.quadraticCurveTo(0, 0, s * 2, 0); g.quadraticCurveTo(0, 0, 0, s * 2); g.quadraticCurveTo(0, 0, -s * 2, 0); g.quadraticCurveTo(0, 0, 0, -s * 2);
        g.fill();
      } else {
        g.rotate(p.rot);
        const turn = Math.cos(p.flip); // a foil flake turning over catches the light
        g.globalAlpha = alpha;
        g.fillStyle = shade(p.color, 0.62 + 0.55 * Math.abs(turn));
        if (p.kind === 'ribbon') {
          // a thin curled streamer
          g.strokeStyle = g.fillStyle; g.lineWidth = 1.6; g.lineCap = 'round';
          g.beginPath();
          for (let i = 0; i <= 8; i++) {
            const t = i / 8, yy = (t - 0.5) * p.size, xx = Math.sin(t * 6.3 + p.flip) * 3.2;
            i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
          }
          g.stroke();
        } else {
          g.scale(1, Math.max(0.12, Math.abs(turn)));
          g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        }
      }
      g.restore();
    };

    let zs = [], zAge = 1;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, innerWidth, innerHeight);
      if (parts.length) {
        if ((zAge += dt) > 0.2) { zs = zones(); zAge = 0; }
        parts = parts.filter((p) => p.life < p.max && p.y < innerHeight + 40);
        for (const p of parts) {
          if (p.delay > 0) { p.delay -= dt; continue; }
          p.life += dt;
          if (p.kind !== 'spark') {
            p.vy = Math.min(p.vy + 70 * dt, 95); // a slow, even fall
            p.x += (p.vx + Math.sin(p.life * 1.6 + p.phase) * p.sway) * dt;
            p.y += p.vy * dt;
            p.rot += p.vr * dt; p.flip += p.vf * dt;
          } else {
            p.y += 6 * dt; // glints hang in the air
          }
          // fade in, fade out at the end, and melt away inside anything they must not cover
          const want = inside(zs, p.x, p.y) ? 0 : 1;
          p.vis += (want - p.vis) * Math.min(1, dt * (want ? 4 : 12));
          const alpha = p.vis * Math.min(1, p.life * 3) * Math.min(1, (p.max - p.life) / 1.4);
          if (alpha > 0.01) draw(p, alpha);
        }
      }
      if (cap.current) {
        const u = ctl.screen.under;
        cap.current.style.transform = `translate3d(${u.x.toFixed(1)}px, ${u.y.toFixed(1)}px, 0) translateX(-50%)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    ctl.celebrate = (on) => {
      cap.current?.classList.toggle('on', on);
      timers.forEach(clearTimeout); timers = [];
      if (!on || ctl.reduced) return;
      // wait a beat so the word has reached its spot before measuring where it sits
      timers.push(setTimeout(() => {
        zs = zones(); zAge = 0;
        // 1. a gold curtain, only down the free lanes
        // on a narrow screen the text spans the full width: rain across it and let it melt away above the text
        const free = lanes(zs);
        for (const [l, r] of free.length ? free : [[12, innerWidth - 12]]) {
          const n = Math.min(70, Math.round((r - l) / 9));
          for (let i = 0; i < n; i++) {
            add(Math.random() < 0.22 ? 'ribbon' : 'foil', rand(l + 10, r - 10), rand(-60, -10), { delay: rand(0, 2.6) });
          }
        }
        // 2. a ring of glints just outside the word
        const a = ctl.screen.wordTL, z = ctl.screen.wordBR;
        const cx = (a.x + z.x) / 2, cy = (a.y + z.y) / 2, rx = Math.abs(z.x - a.x) / 2 + 46, ry = Math.abs(z.y - a.y) / 2 + 40;
        for (let i = 0; i < 16; i++) {
          const t = (i / 16) * Math.PI * 2 + rand(-0.12, 0.12);
          const sx = cx + Math.cos(t) * rx * rand(0.98, 1.1), sy = cy + Math.sin(t) * ry * rand(0.98, 1.15);
          if (sx < 24 || sx > innerWidth - 24 || sy < 24 || sy > innerHeight - 24 || inside(zs, sx, sy)) continue;
          add('spark', sx, sy, { delay: 0.15 + i * 0.07, max: rand(4.5, 6) });
        }
      }, 350));
    };
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); removeEventListener('resize', fit); ctl.celebrate = () => {}; };
  }, []);
  return createPortal(
    <canvas ref={cvs} className="ss-confetti" aria-hidden="true" />,
    document.body,
  );
}

function App({ ctl, store, layout, onReady, intro }) {
  const done = useRef(false);
  return (
    <>
      <Canvas flat shadows="percentage" dpr={[1, 1.5]} gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 19], fov: 32, near: 1, far: 80 }} eventSource={document.documentElement} eventPrefix="client">
        <Scene ctl={ctl} store={store} layout={layout} onReady={() => { done.current = true; onReady(); }} />
        <Projector ctl={ctl} />
      </Canvas>
      <Celebration ctl={ctl} />
      {intro && <Loader done={done} />}
    </>
  );
}

// ---------- public API ----------
// intro: false skips the 0-100 loading curtain, so the page under it is usable at once
export function mountScene(el, { products = [], layout, intro = true } = {}) {
  const ctl = {
    center: new THREE.Vector3(), santaAt: new THREE.Vector3(), focusAt: new THREE.Vector3(), focusFitW: 8,
    baseZ: 19, dolly: new THREE.Vector3(), pull: 1, rattle: 0, burstId: 0, burstPower: 0, focus: null,
    collect: {}, sackAt: new THREE.Vector3(), sackMouth: new THREE.Vector3(), handAt: new THREE.Vector3(),
    sackSide: 1, sackScale: 1, sackPulseAt: -9, sackShake: false, turn: 0, grabbing: false,
    handWorld: new THREE.Vector3(), pointerAt: new THREE.Vector3(999, 999, 0), productCount: products.length, spreadX: 12, spreadY: 7, trick: null,
    santaPos: new THREE.Vector3(), santaGoal: null, santaSpeed: 9, wordPos: {}, fovTan: 0.47, aspect: 1.6, roam: [-0.42, 0.42, -0.34, 0.3],
    reduced: isReduced(),
    screen: { mouth: { x: 0, y: 0 }, word: { x: 0, y: 0 }, under: { x: 0, y: 0 }, wordTL: { x: 0, y: 0 }, wordBR: { x: 0, y: 0 } }, celebrate: () => {},
  };
  reducedQuery.addEventListener('change', () => { ctl.reduced = isReduced(); });
  const store = createStore({ products, extraWords: [] });
  let resolveReady;
  const ready = new Promise((r) => { resolveReady = r; });
  createRoot(el).render(<App ctl={ctl} store={store} layout={layout} intro={intro} onReady={() => resolveReady()} />);

  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const clock = () => ctl.now || 0; // the render clock, shared with the sack's wobble
  let showcase = 0;
  let wordSeq = 0;
  // events for the page: 'bagged' (how many logos are in the sack), 'finale' (MERRY CHRISTMAS is out)
  const listeners = {};
  const emit = (ev, ...args) => listeners[ev]?.forEach((f) => f(...args));
  const baggedCount = () => Object.entries(ctl.collect).filter(([k, j]) => k.startsWith('p') && j.phase === 'bagged').length;

  /** Santa's errands, all cancelled the moment live() turns false */
  const makeMoves = (live) => {
    const step = async (sec) => { await wait(sec); return live(); };
    // a random spot inside the roam box, at depth z, with Santa's whole body in frame
    const spot = (z) => {
      const hh = (ctl.baseZ - z) * ctl.fovTan, hw = hh * ctl.aspect, r = ctl.roam;
      return new THREE.Vector3(rand(r[0], r[1]) * 2 * hw, rand(r[2], r[3]) * 2 * hh - 1.9, z);
    };
    const clampIn = (v) => {
      const hh = (ctl.baseZ - v.z) * ctl.fovTan, hw = hh * ctl.aspect;
      v.x = Math.max(-0.45 * 2 * hw, Math.min(0.45 * 2 * hw, v.x));
      v.y = Math.max(-0.42 * 2 * hh - 1.9, Math.min(0.36 * 2 * hh - 1.9, v.y));
      return v;
    };
    // fly somewhere and wait until there (or give up after `max` seconds)
    const flyTo = async (goal, max = 3, near = 0.8) => {
      const t0 = performance.now();
      ctl.santaGoal = goal;
      while (live() && performance.now() - t0 < max * 1000) {
        const g = ctl.santaGoal || ctl.santaAt;
        if (ctl.santaPos.distanceTo(g) < near) return true;
        await wait(0.05);
      }
      return live();
    };
    const goHome = async (max = 3.5) => { ctl.santaGoal = null; return flyTo(null, max, 0.5); };
    // chase one logo, snatch it and lob it into the sack from wherever he is;
    // he's already off to the next one while it flies
    const collectOne = async (key) => {
      ctl.collect[key] = { phase: 'chase' };
      const t0 = performance.now();
      const target = new THREE.Vector3();
      ctl.santaGoal = target;
      while (live() && performance.now() - t0 < 3600) {
        const w = ctl.wordPos[key];
        if (w) clampIn(target.set(w.x, w.y - 3.3, w.z + 1.2));
        if (w && ctl.santaPos.distanceTo(target) < 1.1) break;
        await wait(0.05);
      }
      if (!live()) return false;
      ctl.santaGoal = ctl.santaPos.clone();
      ctl.grabbing = true;
      ctl.collect[key].phase = 'grab';
      if (!(await step(0.3))) return false;
      api.trick('twirl');
      const job = ctl.collect[key];
      job.phase = 'drop';
      ctl.grabbing = false;
      setTimeout(() => {
        if (ctl.collect[key] !== job || job.phase !== 'drop') return;
        job.phase = 'bagged';
        ctl.sackPulseAt = clock();
        emit('bagged', baggedCount());
      }, 800);
      return step(0.25);
    };
    // the bag is full: Santa reaches in and pulls out MERRY CHRISTMAS, to confetti
    const pullOut = async () => {
      const id = 'w' + ++wordSeq;
      xmasId = id;
      const small = Math.min(innerWidth, innerHeight) < 700;
      // a tall phone screen gets it on two lines, so it stays big and inside the frame
      const text = ctl.aspect < 0.8 ? 'MERRY\nCHRISTMAS' : 'MERRY CHRISTMAS';
      store.set({ extraWords: [...store.get().extraWords, { id, text, size: small ? 0.9 : 1.1, fromSack: !ctl.reduced }] });
      if (ctl.reduced) { ctl.focus = id; ctl.celebrate(true); emit('finale'); return true; }
      if (!(await goHome(2.5))) return false;
      ctl.sackShake = true;
      if (!(await step(0.9))) return false;
      ctl.sackShake = false;
      ctl.grabbing = true;                    // turn to the sack and reach in
      ctl.collect[id] = { phase: 'pull' };
      ctl.sackPulseAt = clock();
      if (!(await step(1.4))) return false;
      delete ctl.collect[id];                 // let go: it glides to the front and grows
      ctl.focus = id;
      ctl.grabbing = false;
      api.trick('flip');
      if (!(await step(0.35))) return false;
      ctl.celebrate(true);
      emit('finale');
      return true;
    };
    return { step, spot, clampIn, flyTo, goHome, collectOne, pullOut };
  };
  let xmasId = null;
  // put MERRY CHRISTMAS back in the sack and take it out of the scene
  const putBack = () => {
    const id = xmasId;
    if (!id) return;
    xmasId = null;
    ctl.celebrate(false);
    if (ctl.focus === id) ctl.focus = null;
    ctl.collect[id] = { phase: 'drop' };
    setTimeout(() => { if (ctl.collect[id]) ctl.collect[id].phase = 'bagged'; ctl.sackPulseAt = clock(); }, 750);
    setTimeout(() => { delete ctl.collect[id]; store.set({ extraWords: store.get().extraWords.filter((w) => w.id !== id) }); }, 1500);
  };

  // scroll-driven bagging: the page says how many logos should be in the sack
  let bagTarget = 0, bagLoop = null;
  const bagged = [];

  const api = {
    ready,
    /** listen for 'bagged' (count) or 'finale'; returns an unsubscribe */
    on(ev, fn) { (listeners[ev] ||= new Set()).add(fn); return () => listeners[ev].delete(fn); },
    /** blast the pile outward */
    burst(power = 14) {
      if (ctl.reduced) return;
      ctl.burstPower = power; ctl.burstId++;
      api.trick('flip');
    },
    /** Santa does a move: 'twirl' or 'flip' */
    trick(type = 'twirl') { if (!ctl.reduced) ctl.trick = { type, t0: clock() }; },
    /** 1 = normal pull, >1 squeezes the pile tight */
    squeeze(pull = 1) { ctl.pull = pull; },
    /** random shaking, 0 = off */
    rattle(level = 0) { ctl.rattle = ctl.reduced ? 0 : level; },
    /** the idle loop: show each product logo big, Santa grabs it and drops it in his sack;
        once all are in, the sack shakes and spits them back into the pile */
    async startShowcase(every = 0.6) {
      const token = ++showcase;
      await ready;
      const live = () => token === showcase;
      const { step, spot, flyTo, goHome, collectOne, pullOut } = makeMoves(live);

      while (live()) {
        if (!(await step(every))) break;
        const n = store.get().products.length;
        if (ctl.reduced || !n) { emit('finale'); continue; }
        for (let i = 0; i < n && live(); i++) {
          if (!(await collectOne('p' + i))) break;
        }
        if (!live()) break;
        // everything is bagged: out comes MERRY CHRISTMAS, then it goes back in,
        // the sack spills the logos back out, and a victory lap
        if (!(await step(0.4))) break;
        if (!(await pullOut())) break;
        if (!(await step(4.2))) break;
        putBack();
        if (!(await step(1.3))) break;
        ctl.sackShake = true;
        if (!(await step(0.8))) break;
        ctl.sackShake = false;
        api.trick('flip');
        ctl.sackPulseAt = clock();
        for (const k of Object.keys(ctl.collect)) { ctl.collect[k].phase = 'release'; await wait(0.12); }
        if (!(await step(1.4))) break;
        for (let j = 0; j < 1 && live(); j++) if (!(await flyTo(spot(rand(-2, 3)), 2.2))) break;
        if (!(await goHome())) break;
      }
      if (token === showcase) ctl.santaGoal = null;
      else putBack();
    },
    /** The scroll's version of the showcase: make the sack hold the first n logos.
        Rising n sends Santa after the next logo; falling n spits the last one back out. */
    bagTo(n) {
      bagTarget = Math.max(0, n);
      if (bagLoop) return bagLoop;
      const token = ++showcase;
      const live = () => token === showcase;
      const { collectOne, goHome, pullOut } = makeMoves(live);
      bagLoop = (async () => {
        await ready;
        while (live()) {
          const total = store.get().products.length;
          const want = Math.min(bagTarget, total);
          // a full sack (and the page asking for more than every logo) pulls out MERRY CHRISTMAS
          const party = bagTarget > total && bagged.length === total && total > 0;
          if (party && !xmasId) { if (!(await pullOut())) break; continue; }
          if (!party && xmasId) { putBack(); await wait(1.2); continue; }
          if (bagged.length < want) {
            const key = 'p' + bagged.length;
            if (ctl.reduced) { ctl.collect[key] = { phase: 'bagged' }; bagged.push(key); continue; }
            bagged.push(key);
            if (!(await collectOne(key))) break;
          } else if (bagged.length > want) {
            const key = bagged.pop();
            if (ctl.collect[key]) ctl.collect[key].phase = 'release';
            ctl.grabbing = false;
            ctl.sackPulseAt = clock();
            if (!ctl.reduced) api.trick('flip');
            await wait(0.35);
          } else {
            ctl.santaGoal = null;
            await wait(0.1);
          }
        }
        // the loop was cancelled (sign-in, showcase): spit everything back into the pile
        putBack();
        for (const k of bagged) if (ctl.collect[k]) ctl.collect[k].phase = 'release';
        bagged.length = 0;
        bagLoop = null;
      })();
      return bagLoop;
    },
    stopShowcase() {
      showcase++;
      ctl.grabbing = false; ctl.sackShake = false; ctl.santaGoal = null;
      if (ctl.focus?.startsWith('p')) ctl.focus = null;
      const xmas = xmasId;
      putBack();
      for (const k of Object.keys(ctl.collect)) if (k !== xmas) ctl.collect[k].phase = 'release';
    },
    /** spawn a gold 3D word and bring it to the front */
    say(text, { size } = {}) {
      const id = 'w' + ++wordSeq;
      const s = size || 1;
      store.set({ extraWords: [...store.get().extraWords.filter((w) => w.id !== ctl.focus), { id, text, size: s }] });
      ctl.focus = id;
      return id;
    },
    unsay() { if (ctl.focus?.startsWith('w')) ctl.focus = null; },
    /** move the camera relative to its resting spot */
    dolly(x = 0, y = 0, z = 0) { ctl.dolly.set(x, y, z); },
    santa(name, { once = false } = {}) {
      const s = ctl.santa;
      if (!s || ctl.reduced) return;
      const clip = s.names.find((n) => new RegExp(name, 'i').test(n));
      const idle = s.names.find((n) => /idle/i.test(n));
      if (!clip) return;
      const a = s.actions[clip];
      if (a?.isRunning() && !once) return;
      Object.values(s.actions).forEach((x) => x !== a && x?.isRunning() && x.fadeOut(0.35));
      a?.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity).fadeIn(0.35).play();
      if (once && a && idle && clip !== idle) {
        setTimeout(() => { a.fadeOut(0.3); s.actions[idle]?.reset().fadeIn(0.3).play(); }, a.getClip().duration * 1000 - 150);
      }
    },
    wait,
    get reduced() { return ctl.reduced; },
  };
  return api;
}
