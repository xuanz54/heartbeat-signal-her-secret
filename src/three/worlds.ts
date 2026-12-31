import * as THREE from 'three';
import type { WorldId } from '../engine/types';

export type ShotType = 'wide' | 'close' | 'medium' | 'drift' | 'low' | 'top';

export interface CameraConfig {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  camera: CameraConfig;
  update: (time: number, dt: number) => void;
}

type Vec3 = [number, number, number];

interface WorldCtx {
  group: THREE.Group;
  accent: THREE.Color;
  accentHex: string;
  rand: () => number;
  updaters: ((time: number, dt: number) => void)[];
  /** textures created for this world (disposed on teardown) */
  textures: THREE.Texture[];
}

// ── Shared cached textures ───────────────────────────────────────────────────
const CACHE: { glow?: THREE.Texture; dot?: THREE.Texture; petal?: THREE.Texture; confetti?: THREE.Texture; ring?: THREE.Texture } = {};

function makeCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowTexture(): THREE.Texture {
  if (!CACHE.glow) {
    CACHE.glow = makeCanvas(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.2)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
  }
  return CACHE.glow;
}

function dotTexture(): THREE.Texture {
  if (!CACHE.dot) {
    CACHE.dot = makeCanvas(64, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
  }
  return CACHE.dot;
}

function petalTexture(): THREE.Texture {
  if (!CACHE.petal) {
    CACHE.petal = makeCanvas(64, (ctx, s) => {
      ctx.translate(s / 2, s / 2);
      ctx.rotate(-0.5);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.32, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return CACHE.petal;
}

function confettiTexture(): THREE.Texture {
  if (!CACHE.confetti) {
    CACHE.confetti = makeCanvas(48, (ctx, s) => {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillRect(s * 0.18, s * 0.3, s * 0.64, s * 0.4);
    });
  }
  return CACHE.confetti;
}

function makeGradientTexture(stops: [number, string][], created?: THREE.Texture[]): THREE.Texture {
  const tex = makeCanvas(64, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  created?.push(tex);
  return tex;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexString(color: THREE.Color): string {
  return `#${color.getHexString()}`;
}

function mix(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  ca.lerp(new THREE.Color(b), t);
  return hexString(ca);
}

// ── Generic builders ─────────────────────────────────────────────────────────
function addBackdrop(ctx: WorldCtx, stops: [number, string][]): void {
  const tex = makeGradientTexture(stops, ctx.textures);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 100),
    new THREE.MeshBasicMaterial({ map: tex, depthWrite: false, fog: false }),
  );
  mesh.position.set(0, 0, -32);
  ctx.group.add(mesh);
}

function addGlowBlob(ctx: WorldCtx, color: string, pos: Vec3, size: number, opacity = 0.65): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.position.set(...pos);
  sprite.scale.set(size, size, 1);
  ctx.group.add(sprite);
  return sprite;
}

function addBokeh(
  ctx: WorldCtx,
  colors: string[],
  count: number,
  bounds: { x: [number, number]; y: [number, number]; z: [number, number] },
  size: [number, number],
  opacity = 0.5,
): void {
  for (let i = 0; i < count; i++) {
    const color = colors[Math.floor(ctx.rand() * colors.length)];
    const pos: Vec3 = [
      THREE.MathUtils.lerp(bounds.x[0], bounds.x[1], ctx.rand()),
      THREE.MathUtils.lerp(bounds.y[0], bounds.y[1], ctx.rand()),
      THREE.MathUtils.lerp(bounds.z[0], bounds.z[1], ctx.rand()),
    ];
    const s = THREE.MathUtils.lerp(size[0], size[1], ctx.rand());
    const sprite = addGlowBlob(ctx, color, pos, s, opacity * THREE.MathUtils.lerp(0.6, 1, ctx.rand()));
    const base = pos.slice() as Vec3;
    const phase = ctx.rand() * Math.PI * 2;
    const amp = 0.15 + ctx.rand() * 0.35;
    const speed = 0.25 + ctx.rand() * 0.5;
    ctx.updaters.push((t) => {
      sprite.position.x = base[0] + Math.sin(t * speed + phase) * amp;
      sprite.position.y = base[1] + Math.cos(t * speed * 0.8 + phase) * amp * 0.6;
    });
  }
}

interface ParticleOptions {
  count: number;
  colors: string[];
  size: number;
  x: [number, number];
  y: [number, number];
  z: [number, number];
  vx?: [number, number];
  vy?: [number, number];
  vz?: [number, number];
  gravity?: number;
  opacity?: number;
  texture?: THREE.Texture;
  additive?: boolean;
}

function addParticles(ctx: WorldCtx, opts: ParticleOptions): void {
  const { count, colors } = opts;
  const positions = new Float32Array(count * 3);
  const colorArr = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = THREE.MathUtils.lerp(opts.x[0], opts.x[1], ctx.rand());
    const y = THREE.MathUtils.lerp(opts.y[0], opts.y[1], ctx.rand());
    const z = THREE.MathUtils.lerp(opts.z[0], opts.z[1], ctx.rand());
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    velocities[i * 3] = opts.vx ? THREE.MathUtils.lerp(opts.vx[0], opts.vx[1], ctx.rand()) : 0;
    velocities[i * 3 + 1] = opts.vy ? THREE.MathUtils.lerp(opts.vy[0], opts.vy[1], ctx.rand()) : 0;
    velocities[i * 3 + 2] = opts.vz ? THREE.MathUtils.lerp(opts.vz[0], opts.vz[1], ctx.rand()) : 0;
    tmp.set(colors[Math.floor(ctx.rand() * colors.length)]);
    colorArr[i * 3] = tmp.r;
    colorArr[i * 3 + 1] = tmp.g;
    colorArr[i * 3 + 2] = tmp.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));
  const mat = new THREE.PointsMaterial({
    size: opts.size,
    map: opts.texture ?? dotTexture(),
    transparent: true,
    opacity: opts.opacity ?? 0.8,
    vertexColors: true,
    depthWrite: false,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  ctx.group.add(points);
  const width = opts.x[1] - opts.x[0];
  const height = opts.y[1] - opts.y[0];
  const depth = opts.z[1] - opts.z[0];
  const gravity = opts.gravity ?? 0;
  ctx.updaters.push((_t, dt) => {
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < count; i++) {
      velocities[i * 3 + 1] += gravity * d;
      let px = positions[i * 3] + velocities[i * 3] * d;
      let py = positions[i * 3 + 1] + velocities[i * 3 + 1] * d;
      let pz = positions[i * 3 + 2] + velocities[i * 3 + 2] * d;
      if (px < opts.x[0]) px += width;
      if (px > opts.x[1]) px -= width;
      if (py < opts.y[0]) py += height;
      if (py > opts.y[1]) py -= height;
      if (pz < opts.z[0]) pz += depth;
      if (pz > opts.z[1]) pz -= depth;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
    }
    geo.attributes.position.needsUpdate = true;
  });
}

function addRain(ctx: WorldCtx, count = 900, color = '#9fc4ff', opacity = 0.45): void {
  addParticles(ctx, {
    count,
    colors: [color, '#d7e6ff'],
    size: 0.09,
    x: [-22, 22],
    y: [-6, 16],
    z: [-14, 8],
    vx: [-2.2, -1],
    vy: [-19, -13],
    opacity,
  });
}

function addStars(ctx: WorldCtx, count = 160, y: [number, number] = [2, 18]): void {
  addParticles(ctx, {
    count,
    colors: ['#ffffff', '#ffe9c7', '#cfd8ff'],
    size: 0.16,
    x: [-36, 36],
    y,
    z: [-28, -12],
    opacity: 0.85,
  });
}

function box(
  ctx: WorldCtx,
  size: Vec3,
  pos: Vec3,
  color: string | THREE.Color,
  opts: { opacity?: number; additive?: boolean; rotation?: Vec3 } = {},
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: opts.opacity !== undefined,
    opacity: opts.opacity ?? 1,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: opts.opacity === undefined,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  mesh.position.set(...pos);
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  ctx.group.add(mesh);
  return mesh;
}

function plane(
  ctx: WorldCtx,
  size: [number, number],
  pos: Vec3,
  color: string | THREE.Color,
  opts: { opacity?: number; additive?: boolean; rotation?: Vec3; map?: THREE.Texture } = {},
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: opts.map ? '#ffffff' : color,
    map: opts.map,
    transparent: true,
    opacity: opts.opacity ?? 1,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
  mesh.position.set(...pos);
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  ctx.group.add(mesh);
  return mesh;
}

function sphere(
  ctx: WorldCtx,
  radius: number,
  pos: Vec3,
  color: string,
  opts: { opacity?: number; additive?: boolean; segments?: number } = {},
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: opts.opacity !== undefined,
    opacity: opts.opacity ?? 1,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, opts.segments ?? 20, opts.segments ?? 16), mat);
  mesh.position.set(...pos);
  ctx.group.add(mesh);
  return mesh;
}

function ring(
  ctx: WorldCtx,
  radius: number,
  tube: number,
  pos: Vec3,
  color: string,
  opts: { opacity?: number; rotation?: Vec3; additive?: boolean } = {},
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: opts.opacity ?? 0.8,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 64), mat);
  mesh.position.set(...pos);
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  ctx.group.add(mesh);
  return mesh;
}

function addSpotBeam(ctx: WorldCtx, color: string, from: Vec3, to: Vec3, topRadius = 0.2, bottomRadius = 2.4, opacity = 0.1): void {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const dir = end.clone().sub(start);
  const len = dir.length();
  const geo = new THREE.ConeGeometry(bottomRadius, len, 24, 1, true);
  geo.translate(0, -len / 2, 0);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: opacity + topRadius * 0.05,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(start);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  ctx.group.add(mesh);
}

function addSkyline(
  ctx: WorldCtx,
  opts: { z: number; yBase: number; color: string; count: number; xRange: [number, number]; height: [number, number]; width: [number, number]; windowColors: string[]; windowChance?: number },
): void {
  const positions: number[] = [];
  const colors: number[] = [];
  const tmp = new THREE.Color();
  for (let i = 0; i < opts.count; i++) {
    const w = THREE.MathUtils.lerp(opts.width[0], opts.width[1], ctx.rand());
    const h = THREE.MathUtils.lerp(opts.height[0], opts.height[1], ctx.rand());
    const x = THREE.MathUtils.lerp(opts.xRange[0], opts.xRange[1], (i + ctx.rand() * 0.8) / opts.count);
    box(ctx, [w, h, 1], [x, opts.yBase + h / 2, opts.z + ctx.rand() * 1.5], opts.color);
    const cols = Math.max(1, Math.floor(w / 0.55));
    const rows = Math.max(1, Math.floor(h / 0.7));
    const chance = opts.windowChance ?? 0.35;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (ctx.rand() > chance) continue;
        positions.push(x - w / 2 + 0.3 + c * 0.55, opts.yBase + 0.45 + r * 0.7, opts.z + 1.4);
        tmp.set(opts.windowColors[Math.floor(ctx.rand() * opts.windowColors.length)]);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }
  }
  if (positions.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.28, vertexColors: true, map: dotTexture(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    ctx.group.add(points);
  }
}

// ── World builders ───────────────────────────────────────────────────────────
export const WORLD_CAMERAS: Record<WorldId, CameraConfig> = {
  menu: { pos: [0, 0.6, 13], target: [0, 0.2, 0], fov: 48 },
  ending: { pos: [0, 0.4, 12], target: [0, 0.3, 0], fov: 46 },
  cityRain: { pos: [0, 0.8, 12.5], target: [0, 0.6, -6], fov: 54 },
  theater: { pos: [0, 0.4, 12.5], target: [0, 0.2, -3], fov: 52 },
  cafe: { pos: [-1.2, 0.4, 10.5], target: [0.6, 0.3, -2], fov: 50 },
  office: { pos: [0.6, 0.4, 11], target: [0, 0.6, -4], fov: 52 },
  rooftop: { pos: [0, 1.1, 12.5], target: [0, 1.4, -8], fov: 56 },
  island: { pos: [0, 1.0, 12.5], target: [0, 0.8, -8], fov: 56 },
  techLab: { pos: [0, 0.4, 11.5], target: [0, 0.3, -3], fov: 52 },
  musicRoom: { pos: [-0.8, 0.5, 11], target: [0.7, 0.6, -2], fov: 50 },
  neonRoom: { pos: [0, 0.3, 11], target: [0, 0.2, -2], fov: 52 },
  convenience: { pos: [0, 0.4, 12], target: [0, 0.2, -3], fov: 52 },
  gala: { pos: [0, 0.9, 13], target: [0, 0.8, -3], fov: 56 },
  dawn: { pos: [0, 0.8, 12.5], target: [0, 1.0, -10], fov: 56 },
  gallery: { pos: [0, 0.4, 12.5], target: [0, 0.3, -3], fov: 52 },
};

function buildMenu(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#05060f'],
    [0.45, mix('#1a1033', accent, 0.25)],
    [1, '#07070d'],
  ]);
  addGlowBlob(ctx, '#ff7aa8', [-9, 4, -14], 24, 0.32);
  addGlowBlob(ctx, '#6f8cff', [10, -2, -16], 26, 0.3);
  addGlowBlob(ctx, accent, [2, 5, -18], 22, 0.25);
  addBokeh(ctx, ['#ffd9a8', '#ff9ec0', accent, '#b9adff', '#9fd8ff'], 34, { x: [-16, 16], y: [-7, 8], z: [-16, 2] }, [0.35, 1.8], 0.42);
  addStars(ctx, 140, [-2, 18]);
  // Heartbeat / ECG line made of glowing points
  const pts: THREE.Vector3[] = [];
  const segs = 160;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = (u - 0.5) * 30;
    const base = u * Math.PI * 8;
    let y = Math.sin(base) * 0.12;
    const pulsePhase = (u * 5) % 1;
    if (pulsePhase > 0.42 && pulsePhase < 0.5) y += Math.sin(((pulsePhase - 0.42) / 0.08) * Math.PI) * 0.5;
    else if (pulsePhase >= 0.5 && pulsePhase < 0.56) y -= Math.sin(((pulsePhase - 0.5) / 0.06) * Math.PI) * 1.1;
    else if (pulsePhase >= 0.56 && pulsePhase < 0.64) y += Math.sin(((pulsePhase - 0.56) / 0.08) * Math.PI) * 0.9;
    else if (pulsePhase >= 0.64 && pulsePhase < 0.72) y -= Math.sin(((pulsePhase - 0.64) / 0.08) * Math.PI) * 0.35;
    pts.push(new THREE.Vector3(x, y + 0.2, -1.5));
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const lineMat = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending });
  const line = new THREE.Line(lineGeo, lineMat);
  ctx.group.add(line);
  const orb = addGlowBlob(ctx, '#ffffff', [-15, 0.2, -1.3], 1.5, 0.95);
  const orb2 = addGlowBlob(ctx, accent, [-15, 0.2, -1.5], 3.2, 0.6);
  ctx.updaters.push((t) => {
    const u = (t * 0.045) % 1;
    const idx = Math.floor(u * segs);
    const p = pts[idx];
    orb.position.set(p.x, p.y, -1.3);
    orb2.position.set(p.x, p.y, -1.5);
    lineMat.opacity = 0.45 + Math.sin(t * 1.6) * 0.12;
  });
  // Rotating rings
  const r1 = ring(ctx, 6.4, 0.035, [7.5, 2.2, -8], accent, { opacity: 0.35, rotation: [0.4, 0.3, 0] });
  const r2 = ring(ctx, 4.6, 0.03, [-8.5, -1.5, -7], '#ff9ec0', { opacity: 0.3, rotation: [0.2, -0.5, 0.3] });
  ctx.updaters.push((t) => {
    r1.rotation.z = t * 0.08;
    r2.rotation.z = -t * 0.1;
  });
  addParticles(ctx, { count: 70, colors: ['#ffffff', accent, '#ffc6d9'], size: 0.22, x: [-18, 18], y: [-8, 9], z: [-12, 3], vy: [0.15, 0.5], vx: [-0.2, 0.2], opacity: 0.65, additive: true });
}

function buildEnding(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#06060e'],
    [0.5, mix('#170f26', accent, 0.3)],
    [1, mix('#08070c', accent, 0.12)],
  ]);
  addGlowBlob(ctx, accent, [0, 1.2, -10], 34, 0.38);
  addGlowBlob(ctx, '#ffd9a8', [-11, 5, -15], 20, 0.28);
  addGlowBlob(ctx, '#b9adff', [12, -3, -15], 22, 0.25);
  addStars(ctx, 180, [-3, 20]);
  addBokeh(ctx, [accent, '#ffe3c2', '#ffd1e0', '#ffffff'], 26, { x: [-16, 16], y: [-7, 9], z: [-12, 3] }, [0.4, 2.0], 0.4);
  // expanding pulse rings
  const rings: { mesh: THREE.Mesh; phase: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const mesh = ring(ctx, 2.2, 0.03, [0, 0.2, -6], accent, { opacity: 0.4, additive: true, rotation: [0.0, 0.0, 0] });
    rings.push({ mesh, phase: i / 4 });
  }
  ctx.updaters.push((t) => {
    for (const r of rings) {
      const p = (t * 0.16 + r.phase) % 1;
      const s = 0.6 + p * 4.2;
      r.mesh.scale.set(s, s, 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.42;
    }
  });
  addParticles(ctx, {
    count: 90,
    colors: [accent, '#ffe6c8', '#ffc2d6', '#ffffff'],
    size: 0.55,
    x: [-18, 18],
    y: [-8, 11],
    z: [-8, 4],
    vx: [-0.35, 0.35],
    vy: [0.35, 0.95],
    opacity: 0.85,
    texture: petalTexture(),
  });
}

function buildCityRain(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#060b1c'],
    [0.55, '#13223f'],
    [0.8, mix('#243453', accent, 0.22)],
    [1, '#0a0f1c'],
  ]);
  addGlowBlob(ctx, '#ffd08a', [-10, 3.5, -18], 22, 0.25);
  addGlowBlob(ctx, accent, [9, 0, -20], 26, 0.2);
  addSkyline(ctx, { z: -15, yBase: -4.6, color: '#0c1426', count: 16, xRange: [-26, 26], height: [5, 14], width: [1.6, 3.2], windowColors: ['#ffd58a', '#ffe9c4', '#9fd0ff', accent], windowChance: 0.3 });
  addSkyline(ctx, { z: -9.5, yBase: -4.6, color: '#070c18', count: 12, xRange: [-22, 22], height: [2.4, 7], width: [1.6, 2.8], windowColors: ['#ffcf8a', '#ffd9b0', '#7fb2ff'], windowChance: 0.22 });
  // wet street
  const street = plane(ctx, [120, 26], [0, -4.5, 0], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#0b1426'], [1, '#1a2a48']], ctx.textures),
    opacity: 0.95,
  });
  street.position.z = 4;
  // reflected light streaks on the wet ground
  const streaks: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const c = ['#ffd08a', accent, '#7fb2ff', '#ff8fa8'][i % 4];
    const s = plane(ctx, [0.5 + ctx.rand() * 0.9, 5 + ctx.rand() * 4], [-14 + i * 3.4 + ctx.rand(), -4.4, 3 + ctx.rand() * 5], c, {
      rotation: [-Math.PI / 2, 0, 0],
      opacity: 0.2,
      additive: true,
    });
    streaks.push(s);
  }
  ctx.updaters.push((t) => {
    streaks.forEach((s, i) => {
      (s.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.abs(Math.sin(t * 0.9 + i * 1.3)) * 0.16;
    });
  });
  addBokeh(ctx, ['#ffd08a', '#ffb46b', accent, '#8fc0ff'], 24, { x: [-18, 18], y: [-3.6, 4.5], z: [-12, -4] }, [0.3, 1.3], 0.4);
  addRain(ctx, 1000);
}

function buildTheater(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#0b0508'],
    [0.5, '#1d0a12'],
    [1, '#080407'],
  ]);
  // stage floor
  plane(ctx, [30, 14], [0, -3.4, -1], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#3a1a1c'], [1, '#150a0e']], ctx.textures),
    opacity: 1,
  });
  plane(ctx, [26, 0.18], [0, -3.3, 4.2], accent, { rotation: [-Math.PI / 2, 0, 0], opacity: 0.45, additive: true });
  // proscenium
  box(ctx, [34, 2.2, 1.2], [0, 6.4, -4], '#12070c');
  box(ctx, [2.8, 16, 1.2], [-15.5, 1, -4], '#15080e');
  box(ctx, [2.8, 16, 1.2], [15.5, 1, -4], '#15080e');
  box(ctx, [30, 0.35, 0.6], [0, 5.2, -3.8], accent, { opacity: 0.55, additive: true });
  // curtains (folds as slim boxes)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side * (12.6 + i * 0.72);
      const shade = i % 2 === 0 ? '#5a1226' : '#75182f';
      box(ctx, [0.7, 15, 0.9 + (i % 2) * 0.25], [x, 0.6, -3.2 + (i % 3) * 0.1], shade);
    }
  }
  // valance
  for (let i = 0; i < 14; i++) {
    box(ctx, [2.2, 1.7 + (i % 2) * 0.4, 0.7], [-13.2 + i * 2.03, 5.6, -3.1], i % 2 === 0 ? '#58101f' : '#6c1628');
  }
  // beams
  addSpotBeam(ctx, '#ffe2b8', [-4.5, 7.5, -2], [0.2, -3.4, 1], 0.2, 3.0, 0.11);
  addSpotBeam(ctx, accent, [4.8, 7.5, -2], [-0.4, -3.4, 1], 0.2, 2.8, 0.12);
  addSpotBeam(ctx, '#ffd0dc', [0, 8, -3], [0, -3.4, 0.6], 0.25, 3.6, 0.07);
  addGlowBlob(ctx, '#ffe2b8', [0, 2.4, 0.6], 12, 0.16);
  // stage light pools
  plane(ctx, [8, 4.4], [0, -3.28, 0.8], '#ffe2b8', { rotation: [-Math.PI / 2, 0, 0], opacity: 0.18, additive: true });
  // seat silhouettes
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 11; i++) {
      box(ctx, [1.25, 1.5, 0.5], [-11 + i * 2.2 + (row % 2) * 0.7, -4.6 + row * 0.25, 7.6 + row * 1.6], '#050307');
    }
  }
  addParticles(ctx, { count: 70, colors: ['#ffe6c0', accent, '#ffffff'], size: 0.16, x: [-6, 6], y: [-3, 6], z: [-2, 3], vx: [-0.12, 0.12], vy: [-0.05, 0.22], opacity: 0.5, additive: true });
}

function buildCafe(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#120b09'],
    [0.5, '#2a1a12'],
    [1, '#1a100c'],
  ]);
  // big rainy window at the back
  plane(ctx, [18, 9], [1.5, 1.4, -6], '#ffffff', {
    map: makeGradientTexture([[0, '#13233c'], [0.6, '#27364f'], [1, '#1d2536']], ctx.textures),
  });
  for (let i = 0; i <= 4; i++) box(ctx, [0.22, 9, 0.2], [-7.5 + i * 4.5, 1.4, -5.9], '#160d0a');
  box(ctx, [18.4, 0.25, 0.25], [1.5, 1.4, -5.9], '#160d0a');
  addGlowBlob(ctx, '#ffb86b', [-3.5, 3.2, -4.5], 7, 0.35);
  addGlowBlob(ctx, accent, [5.5, 2.2, -4.5], 6, 0.25);
  addBokeh(ctx, ['#ffcf8f', '#ffb46b', '#ffe9c9', accent], 18, { x: [-8, 9], y: [-1, 5], z: [-5, -1] }, [0.25, 0.9], 0.5);
  // wooden counter + shelves
  box(ctx, [11, 3.4, 1.2], [5.2, -1.9, -4.6], '#2b1810');
  box(ctx, [11.2, 0.22, 1.5], [5.2, -0.1, -4.4], '#5a3620');
  for (let i = 0; i < 4; i++) {
    box(ctx, [9.5, 0.14, 0.4], [5.2, 0.7 + i * 0.85, -5.1], '#3a2418');
    for (let j = 0; j < 7; j++) {
      const c = ['#d9a066', '#b86b4b', '#e8d3b0', '#8f5a3c', '#c98a6a'][(i + j) % 5];
      box(ctx, [0.32, 0.42, 0.25], [1.2 + j * 1.2 + (i % 2) * 0.3, 1.0 + i * 0.85, -5.0], c, { opacity: 0.9 });
    }
  }
  // tables + cups
  const tables: Vec3[] = [
    [-5.5, -2.9, 1.5],
    [4.8, -3.0, 2.2],
  ];
  for (const [x, y, z] of tables) {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 28), new THREE.MeshBasicMaterial({ color: '#4b2c1b' }));
    top.position.set(x, y, z);
    top.rotation.x = 0;
    ctx.group.add(top);
    box(ctx, [0.22, 2.4, 0.22], [x, y - 1.2, z], '#2a1810');
    // cup + steam
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 18), new THREE.MeshBasicMaterial({ color: '#f1e1c9' }));
    cup.position.set(x + 0.5, y + 0.36, z + 0.2);
    ctx.group.add(cup);
    const steam = addGlowBlob(ctx, '#ffe9cf', [x + 0.5, y + 0.95, z + 0.2], 0.8, 0.25);
    const baseY = y + 0.95;
    ctx.updaters.push((t) => {
      steam.position.y = baseY + Math.sin(t * 1.4 + x) * 0.12;
      (steam.material as THREE.SpriteMaterial).opacity = 0.16 + Math.sin(t * 1.1 + x) * 0.08;
    });
  }
  // hanging lamps
  for (let i = 0; i < 5; i++) {
    const x = -9 + i * 4.4;
    box(ctx, [0.05, 3.4, 0.05], [x, 4.5, -0.6 + (i % 2) * 1.2], '#22140d');
    const lamp = sphere(ctx, 0.34, [x, 2.7, -0.6 + (i % 2) * 1.2], '#ffd9a0');
    (lamp.material as THREE.MeshBasicMaterial).color.set('#ffe1ae');
    addGlowBlob(ctx, '#ffc57d', [x, 2.6, -0.5 + (i % 2) * 1.2], 3.2, 0.35);
  }
  addParticles(ctx, { count: 26, colors: ['#ffd9a0', '#ffe9cf', accent], size: 0.14, x: [-10, 10], y: [-2, 5], z: [-4, 3], vx: [-0.1, 0.1], vy: [0.05, 0.25], opacity: 0.5, additive: true });
}

function buildOffice(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#050a16'],
    [0.5, '#0d1a33'],
    [1, '#081121'],
  ]);
  // glass wall mullions + city
  addSkyline(ctx, { z: -16, yBase: -4.5, color: '#081120', count: 18, xRange: [-28, 28], height: [4, 13], width: [1.4, 2.8], windowColors: ['#8fd0ff', '#cfe6ff', accent, '#ffd9a0'], windowChance: 0.32 });
  for (let i = 0; i <= 6; i++) box(ctx, [0.16, 16, 0.16], [-13.5 + i * 4.5, 1, -7.5], '#0a1426');
  box(ctx, [27.4, 0.16, 0.2], [0, 2.6, -7.4], '#0a1426');
  box(ctx, [27.4, 0.16, 0.2], [0, -3.2, -7.4], '#0a1426');
  // desk foreground
  plane(ctx, [26, 8], [0, -3.6, 3.5], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#0e1b31'], [1, '#1c2f4f']], ctx.textures),
  });
  box(ctx, [11, 0.5, 3.2], [0.5, -3.4, 1.6], '#0b1528');
  box(ctx, [11.2, 0.1, 3.4], [0.5, -3.1, 1.5], '#20365a');
  // monitors
  const m1 = box(ctx, [3.4, 2.0, 0.12], [-2.3, -1.95, 0.4], '#0a1a2e', { rotation: [0, 0.25, 0] });
  plane(ctx, [3.1, 1.7], [-2.25, -1.95, 0.5], accent, { opacity: 0.5, additive: true, rotation: [0, 0.25, 0] });
  addGlowBlob(ctx, accent, [-2.2, -1.9, 0.8], 3.8, 0.35);
  const m2 = box(ctx, [3.0, 1.8, 0.12], [2.2, -2.05, 0.1], '#0a1a2e', { rotation: [0, -0.2, 0] });
  void m1;
  void m2;
  plane(ctx, [2.7, 1.5], [2.16, -2.05, 0.2], '#6fb8ff', { opacity: 0.35, additive: true, rotation: [0, -0.2, 0] });
  addGlowBlob(ctx, '#6fb8ff', [2.2, -2.0, 0.6], 3.2, 0.28);
  // desk lamp
  box(ctx, [0.1, 1.5, 0.1], [6.3, -2.35, 1.2], '#0b1528');
  box(ctx, [1.5, 0.1, 0.1], [5.7, -1.65, 1.2], '#0b1528', { rotation: [0, 0, 0.5] });
  sphere(ctx, 0.24, [5.1, -1.8, 1.2], '#ffd9a0');
  addGlowBlob(ctx, '#ffcf8f', [5.1, -1.8, 1.3], 3.4, 0.4);
  addBokeh(ctx, ['#8fd0ff', accent, '#ffffff', '#ffd9a0'], 16, { x: [-14, 14], y: [-2, 7], z: [-13, -8] }, [0.3, 1.2], 0.38);
  addParticles(ctx, { count: 30, colors: ['#cfe6ff', '#ffffff', accent], size: 0.12, x: [-10, 10], y: [-2, 6], z: [-4, 3], vx: [-0.08, 0.08], vy: [-0.05, 0.15], opacity: 0.4, additive: true });
}

function buildRooftop(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#0a0c24'],
    [0.42, '#38224f'],
    [0.68, '#b0506a'],
    [0.82, '#f0a06a'],
    [1, '#2a1728'],
  ]);
  addStars(ctx, 150, [2, 18]);
  // moon
  addGlowBlob(ctx, '#fff3d6', [9, 6.5, -18], 16, 0.35);
  sphere(ctx, 1.5, [9, 6.5, -18], '#fff4dc');
  // distant skyline + horizon
  addSkyline(ctx, { z: -16, yBase: -4.6, color: '#140e24', count: 20, xRange: [-28, 28], height: [1.6, 6.5], width: [1.2, 2.4], windowColors: ['#ffd58a', '#ffbf7a', '#ffe9c4', accent], windowChance: 0.3 });
  box(ctx, [80, 0.3, 0.4], [0, -4.6, -15], '#1c1229');
  // rooftop floor
  plane(ctx, [40, 26], [0, -4.4, 4], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#1b1626'], [1, '#2c2338']], ctx.textures),
  });
  // railing
  for (let i = 0; i <= 12; i++) {
    box(ctx, [0.08, 2.2, 0.08], [-13 + i * 2.17, -3.3, -4.4], '#0b0812');
  }
  box(ctx, [26.2, 0.1, 0.1], [0, -2.2, -4.4], '#0b0812');
  box(ctx, [26.2, 0.06, 0.06], [0, -3.0, -4.4], '#0b0812');
  // water tank silhouette
  box(ctx, [4.6, 3.4, 4.2], [-11.6, 0.3, -8.4], '#0d0916');
  box(ctx, [5.0, 0.3, 4.6], [-11.6, 2.1, -8.4], '#110c1c');
  box(ctx, [0.2, 3, 0.2], [-13.6, -3.0, -8.4], '#0b0812');
  box(ctx, [0.2, 3, 0.2], [-9.6, -3.0, -8.4], '#0b0812');
  addBokeh(ctx, ['#ffd58a', accent, '#ffb27a', '#ffd6e0'], 20, { x: [-20, 20], y: [-3.8, 0.6], z: [-14, -8] }, [0.3, 1.2], 0.4);
  addParticles(ctx, { count: 40, colors: ['#ffd9b0', accent, '#ffffff'], size: 0.14, x: [-18, 18], y: [-4, 8], z: [-8, 5], vx: [0.25, 0.8], vy: [0.05, 0.3], opacity: 0.55, additive: true });
}

function buildIsland(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#071226'],
    [0.35, '#1f335e'],
    [0.58, '#b4647c'],
    [0.7, '#f4a56c'],
    [0.78, '#1a3048'],
    [1, '#071522'],
  ]);
  addStars(ctx, 110, [4, 18]);
  addGlowBlob(ctx, '#ffd9a0', [-1, 1.6, -19], 28, 0.45);
  sphere(ctx, 2.0, [-1, 1.3, -19], '#ffe3b8');
  // sea
  plane(ctx, [120, 34], [0, -4.2, -6], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#f0a070'], [0.2, '#7a5f82'], [0.5, '#1e3a5c'], [1, '#0a1c30']], ctx.textures),
    opacity: 1,
  });
  // glimmer strips
  for (let i = 0; i < 12; i++) {
    const w = 1.4 + ctx.rand() * 3.4;
    const strip = plane(ctx, [w, 0.16], [(ctx.rand() - 0.5) * 10, -4.15 + i * 0.02, 2.5 - i * 1.4], '#ffd9a8', { rotation: [-Math.PI / 2, 0, 0], opacity: 0.4, additive: true });
    const phase = ctx.rand() * 6;
    ctx.updaters.push((t) => {
      (strip.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.abs(Math.sin(t * 0.9 + phase)) * 0.34;
      strip.position.x = Math.sin(t * 0.3 + phase) * 0.8 + (ctx.rand() - 0.5) * 0.05;
    });
  }
  // cliff foreground left
  box(ctx, [10, 7, 6], [-12, -3.2, 1], '#0b1520', { rotation: [0, 0.35, 0.08] });
  box(ctx, [7, 4.5, 4], [-9.4, -4.6, 2.6], '#0e1c29', { rotation: [0, 0.2, -0.05] });
  // right rocks
  box(ctx, [4, 2.6, 3], [11.5, -4.6, -2], '#0c1824', { rotation: [0, -0.3, 0] });
  // birds
  const gulls = addParticles(ctx, { count: 10, colors: ['#1b2233', '#2a3147'], size: 0.5, x: [-10, 12], y: [1, 8], z: [-10, -4], vx: [-1.4, -0.6], vy: [-0.05, 0.2], opacity: 0.8, texture: petalTexture() });
  void gulls;
  addBokeh(ctx, ['#ffd9a8', accent, '#ffc0a0'], 16, { x: [-14, 14], y: [-3.5, 3], z: [-12, -5] }, [0.3, 1.2], 0.32);
}

function buildTechLab(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#06040d'],
    [0.5, '#140a20'],
    [1, '#090512'],
  ]);
  // neon grid floor
  const grid = new THREE.GridHelper(60, 34, accent, '#3a2145');
  grid.position.set(0, -4.2, -6);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.5;
  ctx.group.add(grid);
  // server racks
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * (8.2 + (i % 2) * 2.4);
      const z = -7 + i * 2.2;
      box(ctx, [2.0, 6.4, 1.7], [x, -0.9, z], '#0e0a18');
      for (let r = 0; r < 7; r++) {
        const on = ctx.rand() > 0.35;
        box(ctx, [1.55, 0.09, 0.05], [x, -3.4 + r * 0.82, z + 0.9], on ? accent : '#2b2038', { opacity: 0.85 });
        if (on) {
          const dot = addGlowBlob(ctx, accent, [x + 0.55, -3.4 + r * 0.82, z + 0.95], 0.5, 0.6);
          dot.userData.phase = ctx.rand() * 6;
        }
      }
    }
  }
  // holographic core
  addGlowBlob(ctx, accent, [0, 0.4, -3], 10, 0.4);
  const core = sphere(ctx, 1.0, [0, 0.4, -3], accent, { opacity: 0.35, additive: true, segments: 24 });
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    rings.push(ring(ctx, 2.2 + i * 0.75, 0.045, [0, 0.4, -3], i === 1 ? '#8f7bff' : accent, { opacity: 0.7, additive: true, rotation: [i * 0.9, i * 0.6, 0] }));
  }
  ctx.updaters.push((t) => {
    rings[0].rotation.z = t * 0.5;
    rings[1].rotation.x = t * 0.4 + 1;
    rings[2].rotation.y = t * 0.35;
    core.scale.setScalar(1 + Math.sin(t * 2.2) * 0.06);
  });
  addSpotBeam(ctx, accent, [0, 9, -6], [0, 0.4, -3], 0.2, 2.8, 0.09);
  addParticles(ctx, { count: 60, colors: [accent, '#9fd8ff', '#ffffff'], size: 0.12, x: [-9, 9], y: [-4, 6], z: [-6, 2], vy: [0.3, 1.1], opacity: 0.6, additive: true });
  // code rain columns
  addParticles(ctx, { count: 80, colors: [accent, '#ff8fb3', '#8fb7ff'], size: 0.1, x: [-16, 16], y: [-4, 8], z: [-11, -8], vy: [-1.6, -0.6], opacity: 0.4, additive: true });
}

function buildMusicRoom(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#0b0a1c'],
    [0.5, '#1b1838'],
    [1, '#0e0c1e'],
  ]);
  // wall + wainscot
  plane(ctx, [36, 22], [0, 0, -6.4], '#ffffff', {
    map: makeGradientTexture([[0, '#221f45'], [0.65, '#3a3263'], [1, '#181531']], ctx.textures),
  });
  box(ctx, [36, 0.35, 0.4], [0, -2.2, -6.2], '#151230');
  // arched window with night sky + moon
  plane(ctx, [7.6, 9], [-5.6, 1.4, -6.1], '#ffffff', {
    map: makeGradientTexture([[0, '#0c1236'], [0.55, '#27356e'], [1, '#5b5a9c']], ctx.textures),
  });
  const arch = new THREE.Mesh(new THREE.CircleGeometry(3.8, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#1c2657' }));
  arch.position.set(-5.6, 5.9, -6.05);
  ctx.group.add(arch);
  addGlowBlob(ctx, '#e8e4ff', [-4.2, 4.4, -5.5], 5.5, 0.45);
  sphere(ctx, 0.75, [-4.2, 4.4, -5.5], '#f3f0ff');
  for (let i = 0; i <= 2; i++) box(ctx, [0.16, 9.2, 0.2], [-9.4 + i * 3.8, 1.4, -6], '#100d26');
  box(ctx, [7.8, 0.16, 0.2], [-5.6, 1.4, -6], '#100d26');
  box(ctx, [0.16, 9.4, 0.2], [-5.6, 1.4, -5.95], '#100d26');
  // moon beam
  addSpotBeam(ctx, '#c9c2ff', [-5.6, 5.6, -5.6], [-1.6, -3.4, 1.6], 0.3, 3.2, 0.08);
  plane(ctx, [8, 5], [-2.2, -3.7, 2.2], accent, { rotation: [-Math.PI / 2, 0, 0.35], opacity: 0.12, additive: true });
  // piano silhouette
  const piano = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: '#090814' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.9, 2.6), dark);
  body.position.set(0, 0.2, 0);
  piano.add(body);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 3.6), new THREE.MeshBasicMaterial({ color: '#100e22' }));
  lid.position.set(0.4, 2.1, -0.8);
  lid.rotation.x = -0.5;
  lid.rotation.z = 0.08;
  piano.add(lid);
  const lidProp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), dark);
  lidProp.position.set(1.6, 1.3, -1.3);
  piano.add(lidProp);
  const keys = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 0.7), new THREE.MeshBasicMaterial({ color: '#efeaff' }));
  keys.position.set(0, 0.75, 1.55);
  piano.add(keys);
  for (const [lx, lz] of [[-2.6, 0.9], [2.6, 0.9], [-1.8, -0.9]] as [number, number][]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), dark);
    leg.position.set(lx, -1.2, lz);
    piano.add(leg);
  }
  piano.position.set(3.4, -2.0, -3.2);
  piano.rotation.y = -0.28;
  ctx.group.add(piano);
  addGlowBlob(ctx, accent, [3.4, 0.4, -3], 9, 0.2);
  // candles / fairy lights
  for (let i = 0; i < 7; i++) {
    const x = -7.5 + i * 2.6;
    const y = 0.2 + Math.sin(i * 1.3) * 0.9 + 1.4;
    const z = -5.2 + (i % 3) * 0.4;
    addGlowBlob(ctx, i % 2 === 0 ? '#ffe4b8' : accent, [x, y, z], 1.0, 0.5);
  }
  // drifting petals & notes
  addParticles(ctx, {
    count: 46,
    colors: [accent, '#e8e4ff', '#c9b8ff', '#ffffff'],
    size: 0.42,
    x: [-10, 10],
    y: [-4, 7],
    z: [-5, 3],
    vx: [-0.2, 0.25],
    vy: [-0.25, -0.05],
    opacity: 0.75,
    texture: petalTexture(),
  });
  addBokeh(ctx, [accent, '#ffe4c4', '#ffffff'], 16, { x: [-10, 10], y: [-2, 5], z: [-4, 1] }, [0.25, 0.9], 0.34);
}

function buildNeonRoom(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#0d0618'],
    [0.5, '#1d0d2e'],
    [1, '#0b0614'],
  ]);
  // wall neon frames
  const frames: { color: string; pos: Vec3; w: number; h: number }[] = [
    { color: accent, pos: [-7.5, 3.2, -5.6], w: 4.2, h: 2.4 },
    { color: '#6fe0ff', pos: [7.4, 3.8, -5.8], w: 3.6, h: 4.2 },
    { color: '#b98cff', pos: [6.8, -1.2, -5.2], w: 2.6, h: 1.4 },
  ];
  for (const f of frames) {
    box(ctx, [f.w, 0.12, 0.12], [f.pos[0], f.pos[1] + f.h / 2, f.pos[2]], f.color, { additive: true });
    box(ctx, [f.w, 0.12, 0.12], [f.pos[0], f.pos[1] - f.h / 2, f.pos[2]], f.color, { additive: true });
    box(ctx, [0.12, f.h, 0.12], [f.pos[0] - f.w / 2, f.pos[1], f.pos[2]], f.color, { additive: true });
    box(ctx, [0.12, f.h, 0.12], [f.pos[0] + f.w / 2, f.pos[1], f.pos[2]], f.color, { additive: true });
    addGlowBlob(ctx, f.color, [f.pos[0], f.pos[1], f.pos[2] + 0.3], f.w * 1.6, 0.22);
  }
  // ring light
  const ringLight = ring(ctx, 2.3, 0.16, [-3.6, 0.6, -2], '#ffd9e6', { opacity: 0.95 });
  addGlowBlob(ctx, accent, [-3.6, 0.6, -2], 10, 0.35);
  ctx.updaters.push((t) => {
    (ringLight.material as THREE.MeshBasicMaterial).opacity = 0.8 + Math.sin(t * 2) * 0.12;
  });
  // monitor + desk
  box(ctx, [4.8, 2.7, 0.16], [3.4, 0.8, -3.4], '#0a0612');
  plane(ctx, [4.4, 2.3], [3.4, 0.8, -3.3], '#ffffff', {
    map: makeGradientTexture([[0, '#ff7aa8'], [0.45, '#7a4bff'], [1, '#20b6d8']], ctx.textures),
    opacity: 0.55,
  });
  addGlowBlob(ctx, accent, [3.4, 0.8, -3], 8, 0.3);
  box(ctx, [16, 0.5, 3.4], [0, -3.3, -0.6], '#120a1f');
  box(ctx, [16.3, 0.08, 3.6], [0, -3.03, -0.6], '#2a1740');
  // keyboard glows
  for (let i = 0; i < 10; i++) box(ctx, [0.42, 0.08, 0.3], [-2.8 + i * 0.55, -2.96, 0.2], i % 3 === 0 ? accent : '#5b3f8a', { opacity: 0.9 });
  // floating chat bubbles (rounded glow blobs)
  addBokeh(ctx, [accent, '#6fe0ff', '#ffe08a', '#ffffff'], 18, { x: [-11, 11], y: [-2, 6], z: [-4, 2] }, [0.3, 1.1], 0.42);
  // chat messages drifting upward
  addParticles(ctx, { count: 46, colors: [accent, '#6fe0ff', '#ffffff', '#ffe08a'], size: 0.34, x: [-12, 12], y: [-3, 7], z: [-3.5, 1.5], vy: [0.4, 1.2], vx: [-0.15, 0.15], opacity: 0.75, texture: confettiTexture() });
  // cat-ear style pylons on desk
  for (const side of [-1, 1]) {
    addGlowBlob(ctx, accent, [-3.6 + side * 1.5, 3.4, -2], 1.6, 0.55);
  }
}

function buildConvenience(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#060b17'],
    [0.45, '#101d33'],
    [1, '#070b13'],
  ]);
  // store box interior glow
  plane(ctx, [22, 11], [0, 0.2, -4.4], '#ffffff', {
    map: makeGradientTexture([[0, '#fff4e0'], [0.55, '#f0dcc0'], [1, '#c9b295']], ctx.textures),
    opacity: 0.92,
  });
  // ceiling lights
  for (let i = 0; i < 4; i++) {
    box(ctx, [4.2, 0.14, 0.4], [-7.2 + i * 4.8, 5.2, -3.6], '#ffffff', { opacity: 0.95, additive: true });
    addGlowBlob(ctx, '#fff6e6', [-7.2 + i * 4.8, 4.9, -3.4], 6.5, 0.28);
  }
  // shelves with products
  const palette = ['#ff8fa8', '#ffd27a', '#8fd6ff', '#b7a2ff', '#9fe6b5', '#ff9b6a', '#f4f0ff'];
  for (let row = 0; row < 4; row++) {
    const y = -2.6 + row * 1.5;
    box(ctx, [17, 0.16, 0.7], [0, y, -3.6], '#b99e7f');
    for (let i = 0; i < 24; i++) {
      const h = 0.5 + ctx.rand() * 0.45;
      const w = 0.3 + ctx.rand() * 0.3;
      box(ctx, [w, h, 0.3], [-8.2 + i * 0.71, y + 0.08 + h / 2, -3.6 + (ctx.rand() - 0.5) * 0.3], palette[Math.floor(ctx.rand() * palette.length)], { opacity: 0.92 });
    }
  }
  // counter
  box(ctx, [9, 2.3, 1.4], [5.6, -2.6, 0.2], '#8f6f52');
  box(ctx, [9.3, 0.18, 1.6], [5.6, -1.4, 0.2], '#d9c2a3');
  box(ctx, [1.8, 1.2, 0.9], [8.6, -0.7, 0.0], '#5a4634');
  // window glass + mullions
  for (let i = 0; i <= 4; i++) box(ctx, [0.2, 11, 0.25], [-11 + i * 5.5, 0.2, -1.2], '#1a2333');
  box(ctx, [22.4, 0.22, 0.25], [0, 5.4, -1.2], '#1a2333');
  box(ctx, [22.4, 0.22, 0.25], [0, -5.2, -1.2], '#1a2333');
  plane(ctx, [22, 10.5], [0, 0.1, -1.15], '#a9c8ff', { opacity: 0.07, additive: true });
  // floor reflection
  plane(ctx, [36, 20], [0, -5.05, 3], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#c9b295'], [0.4, '#4a5878'], [1, '#141c2c']], ctx.textures),
    opacity: 0.9,
  });
  // outside night street + streetlight
  addGlowBlob(ctx, '#ffd9a0', [-11, 2.6, 6], 8, 0.36);
  sphere(ctx, 0.5, [4, -1.6, 7.5], '#e8e4ff');
  addSkyline(ctx, { z: -14, yBase: -5, color: '#060a14', count: 14, xRange: [-26, 26], height: [2, 8], width: [1.6, 3], windowColors: ['#ffd58a', '#9fd0ff', accent], windowChance: 0.25 });
  addBokeh(ctx, [accent, '#ffd58a', '#ffffff', '#8fd6ff'], 18, { x: [-11, 11], y: [-3.5, 4.5], z: [-2, 2] }, [0.25, 1.0], 0.36);
  addParticles(ctx, { count: 22, colors: ['#ffffff', '#ffe9c9', accent], size: 0.12, x: [-9, 9], y: [-3, 5], z: [-2, 2], vx: [-0.06, 0.06], vy: [-0.08, 0.16], opacity: 0.4, additive: true });
}

function buildGala(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#060818'],
    [0.45, '#111b3d'],
    [0.8, mix('#2a1f3d', accent, 0.25)],
    [1, '#0b0b16'],
  ]);
  // chandelier
  addGlowBlob(ctx, '#ffe6b8', [0, 5.8, -4.2], 16, 0.5);
  for (let i = 0; i < 3; i++) {
    const r = [3.6, 2.4, 1.2][i];
    const torus = ring(ctx, r, 0.05, [0, 5.6 - i * 0.55, -4.6], i === 1 ? accent : '#ffe6b8', { opacity: 0.75, additive: true, rotation: [Math.PI / 2, 0, 0] });
    torus.scale.set(1, 1, 0.55);
  }
  addBokeh(ctx, ['#ffe6b8', '#fff3d6', accent], 26, { x: [-5.5, 5.5], y: [3.4, 7], z: [-5.2, -4] }, [0.22, 0.7], 0.8);
  // stage
  plane(ctx, [30, 12], [0, -3.2, -2], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#3b2e3f'], [1, '#14101c']], ctx.textures),
  });
  plane(ctx, [26, 0.16], [0, -3.1, 3.6], accent, { rotation: [-Math.PI / 2, 0, 0], opacity: 0.4, additive: true });
  // 5 beams for 5 heroines
  const beamColors = ['#F2B66F', '#73D5D1', '#F07187', '#B9ADFF', '#FF95B9'];
  beamColors.forEach((c, i) => {
    const x = -8.4 + i * 4.2;
    addSpotBeam(ctx, c, [x * 0.5, 8.4, -3], [x * 0.72, -3.2, 1.4], 0.2, 2.3, 0.085);
    addGlowBlob(ctx, c, [x * 0.72, -2.6, 1.5], 5.5, 0.2);
  });
  addGlowBlob(ctx, '#fff1d6', [0, 1.2, -1], 22, 0.16);
  // audience silhouettes
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 13; i++) {
      const x = -12.6 + i * 2.1 + (row % 2) * 0.8;
      const head = sphere(ctx, 0.42, [x, -4.1 + row * 0.28, 7 + row * 1.45], '#05060c');
      void head;
      box(ctx, [1.3, 1.2, 0.6], [x, -4.95 + row * 0.28, 7.05 + row * 1.45], '#05060c');
    }
  }
  addParticles(ctx, { count: 110, colors: [accent, '#ffe6b8', '#ffd0dc', '#b9adff', '#8fd6ff', '#ffffff'], size: 0.32, x: [-18, 18], y: [-3.5, 9], z: [-4, 5], vx: [-0.5, 0.5], vy: [-1.7, -0.7], opacity: 0.85, texture: confettiTexture() });
  addBokeh(ctx, ['#ffe6b8', accent, '#ffffff'], 20, { x: [-14, 14], y: [-2, 5], z: [-3, 3] }, [0.3, 1.2], 0.34);
}

function buildDawn(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#0b1430'],
    [0.34, '#2b3a6b'],
    [0.55, '#a0577a'],
    [0.7, '#f09a6c'],
    [0.82, '#ffd39a'],
    [1, '#ffe9c4'],
  ]);
  addStars(ctx, 70, [5, 19]);
  // sun
  addGlowBlob(ctx, '#fff0cf', [1.5, 0.2, -20], 34, 0.6);
  sphere(ctx, 2.6, [1.5, -0.2, -20], '#fff2d8');
  // rays
  for (let i = 0; i < 7; i++) {
    const ang = -0.55 + i * 0.18;
    addSpotBeam(ctx, '#ffe2b0', [1.5, -0.2, -19], [1.5 + Math.sin(ang) * 26, -0.2 + Math.cos(ang) * 10, -12], 0.2, 2.0, 0.045);
  }
  // cloud layers
  for (let i = 0; i < 7; i++) {
    const y = 1.8 + i * 1.15 + (i % 2) * 0.4;
    const cloud = addGlowBlob(ctx, i % 2 === 0 ? '#ffd0b0' : '#ffb3c4', [-14 + (i * 6.5) % 28, y, -17 + i * 0.6], 16 + (i % 3) * 5, 0.2);
    const speed = 0.25 + (i % 3) * 0.1;
    const baseX = cloud.position.x;
    ctx.updaters.push((t) => {
      cloud.position.x = baseX + Math.sin(t * 0.1 * speed + i) * 2.4;
    });
  }
  // mountains / skyline
  addSkyline(ctx, { z: -14, yBase: -4.2, color: '#1e1830', count: 22, xRange: [-30, 30], height: [2, 8.5], width: [1.8, 3.4], windowColors: ['#ffd58a', '#ffe9c4', accent], windowChance: 0.16 });
  addSkyline(ctx, { z: -10, yBase: -4.4, color: '#120e20', count: 16, xRange: [-26, 26], height: [1.2, 4.6], width: [1.8, 3.2], windowColors: ['#ffd58a', accent], windowChance: 0.12 });
  // water reflection strip
  plane(ctx, [120, 20], [0, -4.6, 2], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#ffd9a8'], [0.35, '#b98a96'], [1, '#262a4a']], ctx.textures),
    opacity: 0.85,
  });
  for (let i = 0; i < 8; i++) {
    const strip = plane(ctx, [2 + i * 0.4, 0.14], [1.5 + (i % 2 === 0 ? 0.3 : -0.3), -4.55, -2 + i * 0.7], '#fff1d0', { rotation: [-Math.PI / 2, 0, 0], opacity: 0.3, additive: true });
    const ph = i * 1.4;
    ctx.updaters.push((t) => {
      (strip.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.abs(Math.sin(t * 0.8 + ph)) * 0.3;
    });
  }
  addBokeh(ctx, ['#fff0cf', '#ffd0a8', accent], 18, { x: [-16, 16], y: [-2.5, 3], z: [-10, -4] }, [0.3, 1.3], 0.3);
  addParticles(ctx, { count: 36, colors: ['#fff3da', '#ffe0c0', accent], size: 0.32, x: [-18, 18], y: [-2, 9], z: [-8, 3], vx: [-0.25, 0.25], vy: [0.15, 0.5], opacity: 0.6, texture: petalTexture() });
}

function buildGallery(ctx: WorldCtx): void {
  const accent = hexString(ctx.accent);
  addBackdrop(ctx, [
    [0, '#070a12'],
    [0.5, '#131b2b'],
    [1, '#0a0e18'],
  ]);
  // back wall with lit panels
  plane(ctx, [34, 18], [0, 0.8, -7], '#ffffff', {
    map: makeGradientTexture([[0, '#1a2437'], [0.6, '#2a364d'], [1, '#121a29']], ctx.textures),
  });
  // floor with perspective reflection
  plane(ctx, [40, 26], [0, -4.6, 4], '#ffffff', {
    rotation: [-Math.PI / 2, 0, 0],
    map: makeGradientTexture([[0, '#2c3952'], [0.4, '#1a2438'], [1, '#0a0f19']], ctx.textures),
    opacity: 0.95,
  });
  // frames
  const artworks: { pos: Vec3; w: number; h: number; colors: [string, string]; rotY: number }[] = [
    { pos: [-8.8, 0.9, -6.7], w: 4.6, h: 5.8, colors: ['#ffb36b', '#7a3452'], rotY: 0.32 },
    { pos: [-3.4, 1.5, -6.85], w: 5.2, h: 4.2, colors: ['#73d5d1', '#1f3a6b'], rotY: 0.16 },
    { pos: [2.9, 1.2, -6.85], w: 4.6, h: 5.0, colors: [accent, '#3a2a5a'], rotY: -0.14 },
    { pos: [8.6, 0.9, -6.6], w: 4.4, h: 5.8, colors: ['#ff95b9', '#3b2050'], rotY: -0.34 },
  ];
  for (const art of artworks) {
    const g = new THREE.Group();
    g.position.set(...art.pos);
    g.rotation.y = art.rotY;
    const frameMat = new THREE.MeshBasicMaterial({ color: '#0b0e16' });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(art.w + 0.4, art.h + 0.4, 0.22), frameMat);
    g.add(frame);
    const tex = makeGradientTexture([[0, art.colors[0]], [1, art.colors[1]]], ctx.textures);
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(art.w, art.h), new THREE.MeshBasicMaterial({ map: tex }));
    canvas.position.z = 0.13;
    g.add(canvas);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(art.w * 0.55, art.h * 0.42), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending }));
    inner.position.set(-art.w * 0.1, art.h * 0.12, 0.14);
    g.add(inner);
    ctx.group.add(g);
    // spotlight above each frame
    addSpotBeam(ctx, art.colors[0], [art.pos[0], 8, -5.2], [art.pos[0], art.pos[1] + 0.6, -6.6], 0.2, 1.4, 0.08);
    addGlowBlob(ctx, art.colors[0], [art.pos[0], art.pos[1], -6.2], art.w * 1.5, 0.22);
  }
  // center pedestal
  box(ctx, [1.6, 1.4, 1.6], [0, -3.9, 0.6], '#0d1320');
  box(ctx, [1.8, 0.12, 1.8], [0, -3.2, 0.6], '#33415c');
  addGlowBlob(ctx, accent, [0, -1.9, 0.6], 4.5, 0.45);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending }));
  gem.position.set(0, -2.2, 0.6);
  ctx.group.add(gem);
  ctx.updaters.push((t) => {
    gem.rotation.y = t * 0.5;
    gem.position.y = -2.2 + Math.sin(t * 1.4) * 0.12;
  });
  // ceiling strips
  for (let i = 0; i < 3; i++) box(ctx, [22, 0.08, 0.25], [0, 7.2, -2 + i * 2.4], '#cfe0ff', { opacity: 0.35, additive: true });
  // dust
  addParticles(ctx, { count: 54, colors: ['#dfe9ff', '#ffffff', accent], size: 0.12, x: [-10, 10], y: [-4, 7], z: [-5, 3], vx: [-0.06, 0.06], vy: [-0.06, 0.14], opacity: 0.5, additive: true });
  // floor reflections of artworks
  for (const art of artworks) {
    plane(ctx, [art.w * 0.7, 3.2], [art.pos[0], -4.55, -2.4], art.colors[0], { rotation: [-Math.PI / 2, 0, 0], opacity: 0.1, additive: true });
  }
  addBokeh(ctx, [accent, '#9fd8ff', '#ffd9a8'], 14, { x: [-12, 12], y: [-2, 5], z: [-5, 0] }, [0.3, 1.1], 0.3);
}

const BUILDERS: Record<WorldId, (ctx: WorldCtx) => void> = {
  menu: buildMenu,
  ending: buildEnding,
  cityRain: buildCityRain,
  theater: buildTheater,
  cafe: buildCafe,
  office: buildOffice,
  rooftop: buildRooftop,
  island: buildIsland,
  techLab: buildTechLab,
  musicRoom: buildMusicRoom,
  neonRoom: buildNeonRoom,
  convenience: buildConvenience,
  gala: buildGala,
  dawn: buildDawn,
  gallery: buildGallery,
};

export function buildWorld(world: WorldId, accentHex: string): BuiltWorld {
  const group = new THREE.Group();
  const ctx: WorldCtx = {
    group,
    accent: new THREE.Color(accentHex || '#f3d6a2'),
    accentHex: accentHex || '#f3d6a2',
    rand: mulberry(world.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)),
    updaters: [],
    textures: [],
  };
  BUILDERS[world](ctx);
  return {
    group,
    camera: WORLD_CAMERAS[world],
    update: (time: number, dt: number) => {
      for (const fn of ctx.updaters) fn(time, dt);
    },
  };
}

export function disposeWorldGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = (mesh as unknown as { material?: THREE.Material | THREE.Material[] }).material;
    const disposeMaterial = (m: THREE.Material) => {
      const anyMat = m as THREE.MeshBasicMaterial;
      // only dispose textures that belong to this world (cached shared textures have no marker)
      if (anyMat.map && (anyMat.map as unknown as { __shared?: boolean }).__shared === undefined && !isSharedTexture(anyMat.map)) {
        anyMat.map.dispose();
      }
      m.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else if (mat) disposeMaterial(mat);
  });
}

function isSharedTexture(tex: THREE.Texture): boolean {
  return tex === CACHE.glow || tex === CACHE.dot || tex === CACHE.petal || tex === CACHE.confetti;
}
