import * as THREE from 'three';
import type { WorldId } from '../engine/types';
import {
  WORLD_CAMERAS,
  buildWorld,
  disposeWorldGroup,
  type BuiltWorld,
  type CameraConfig,
  type ShotType,
} from './worlds';

export interface ThreeStageOptions {
  canvas: HTMLCanvasElement;
  world: WorldId;
  accent: string;
  shot?: ShotType;
  reduceMotion?: boolean;
  /** Called once if WebGL is unavailable so the UI can show its CSS fallback. */
  onUnavailable?: () => void;
}

interface ShotGoal {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/**
 * Computes a camera pose for a shot relative to the base framing of a world.
 * Distances are scaled in proportion to the base distance so every world keeps its scale.
 */
export function cameraForShot(base: CameraConfig, shot: ShotType): ShotGoal {
  const target = new THREE.Vector3(base.target[0], base.target[1], base.target[2]);
  const pos = new THREE.Vector3(base.pos[0], base.pos[1], base.pos[2]);
  const offset = pos.clone().sub(target);
  const dist = offset.length() || 10;
  const dir = offset.clone().normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();

  let d = dist;
  let yOff = 0;
  let sideOff = 0;
  let targetY = 0;
  let fov = base.fov;

  switch (shot) {
    case 'wide':
      d = dist * 1.16;
      yOff = dist * 0.04;
      fov = base.fov * 0.97;
      break;
    case 'medium':
      d = dist * 0.9;
      yOff = dist * 0.02;
      sideOff = dist * 0.05;
      fov = base.fov * 1.02;
      break;
    case 'close':
      d = dist * 0.66;
      yOff = dist * 0.03;
      sideOff = dist * 0.07;
      targetY = dist * 0.025;
      fov = base.fov * 1.07;
      break;
    case 'low':
      d = dist * 0.96;
      yOff = -dist * 0.14;
      targetY = dist * 0.04;
      fov = base.fov * 1.03;
      break;
    case 'top':
      d = dist * 1.0;
      yOff = dist * 0.22;
      targetY = -dist * 0.035;
      fov = base.fov * 0.98;
      break;
    case 'drift':
    default:
      d = dist * 1.03;
      sideOff = dist * 0.12;
      break;
  }

  const outPos = target.clone().add(dir.multiplyScalar(d)).add(side.multiplyScalar(sideOff));
  outPos.y += yOff;
  target.y += targetY;
  return { pos: outPos, target, fov };
}

/**
 * Imperative wrapper around the procedural Three.js worlds. Owns the renderer, the camera glide,
 * resize handling and the requestAnimationFrame loop. React only calls its setters.
 */
export class ThreeStage {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: BuiltWorld | null = null;
  private currentWorldId: WorldId | null = null;
  private currentAccent = '';
  private currentShot: ShotType = 'wide';
  private baseCamera: CameraConfig | null = null;
  private goal: ShotGoal | null = null;
  private curPos = new THREE.Vector3();
  private curTarget = new THREE.Vector3();
  private curFov = 50;
  private reduceMotion = false;
  private paused = false;
  private disposed = false;
  private contextLost = false;
  private rafId = 0;
  private lastFrame = 0;
  private elapsed = 0;
  private frameAccum = 0;
  private resizeObserver: ResizeObserver | null = null;
  private onUnavailable?: () => void;
  private onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) this.lastFrame = 0;
  };
  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };
  private onContextRestored = () => {
    this.contextLost = false;
    this.lastFrame = 0;
  };

  readonly available: boolean;

  constructor(options: ThreeStageOptions) {
    this.canvas = options.canvas;
    this.onUnavailable = options.onUnavailable;
    this.reduceMotion = options.reduceMotion ?? false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#07060d');
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
    this.scene.add(this.camera);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setClearColor('#07060d', 1);
    } catch {
      renderer = null;
    }

    if (!renderer) {
      this.available = false;
      this.renderer = null;
      // Defer so React state updates are not triggered while the parent is still mounting.
      queueMicrotask(() => this.onUnavailable?.());
      return;
    }

    this.available = true;
    this.renderer = renderer;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));

    this.setWorld(options.world, options.accent, options.shot ?? 'wide', true);
    this.resize();

    this.canvas.addEventListener('webglcontextlost', this.onContextLost as EventListener);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibility);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }
    if (typeof window !== 'undefined') window.addEventListener('resize', this.resizeListener);

    this.rafId = requestAnimationFrame(this.frame);
  }

  private resizeListener = () => this.resize();

  resize(): void {
    if (!this.renderer || this.disposed) return;
    const host = this.canvas.parentElement;
    const width = Math.max(1, Math.floor(host?.clientWidth || this.canvas.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.floor(host?.clientHeight || this.canvas.clientHeight || window.innerHeight));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setWorld(world: WorldId, accent: string, shot: ShotType = 'wide', immediate = false): void {
    if (this.disposed || !this.renderer) return;
    if (this.currentWorldId === world && this.currentAccent === accent) {
      this.setShot(shot);
      return;
    }
    if (this.world) {
      this.scene.remove(this.world.group);
      disposeWorldGroup(this.world.group);
      this.world = null;
    }
    try {
      this.world = buildWorld(world, accent || '#f3d6a2');
      this.scene.add(this.world.group);
    } catch (err) {
      console.warn('[ThreeStage] world build failed', err);
      this.world = null;
    }
    this.currentWorldId = world;
    this.currentAccent = accent;
    this.baseCamera = WORLD_CAMERAS[world] ?? WORLD_CAMERAS.menu;
    this.currentShot = shot;
    const goal = cameraForShot(this.baseCamera, shot);
    this.goal = goal;
    if (immediate || !this.renderer) {
      // Begin slightly pushed-in so the first second of a new world settles with a gentle dolly.
      const dir = goal.pos.clone().sub(goal.target);
      this.curPos.copy(goal.target).add(dir.multiplyScalar(1.06));
      this.curTarget.copy(goal.target);
      this.curFov = goal.fov;
    }
  }

  setAccent(accent: string): void {
    if (this.disposed || !this.renderer || !this.currentWorldId) return;
    if (accent === this.currentAccent) return;
    this.setWorld(this.currentWorldId, accent, this.currentShot);
  }

  setShot(shot: ShotType): void {
    if (this.disposed) return;
    if (this.currentShot === shot && this.goal) return;
    this.currentShot = shot;
    if (!this.baseCamera) return;
    this.goal = cameraForShot(this.baseCamera, shot);
  }

  setReduceMotion(value: boolean): void {
    this.reduceMotion = value;
  }

  setPaused(value: boolean): void {
    this.paused = value;
    if (!value) this.lastFrame = 0;
  }

  private frame = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.frame);
    const renderer = this.renderer;
    if (!renderer || !this.goal) return;
    if (this.paused || this.contextLost) {
      this.lastFrame = now;
      return;
    }

    let dt = this.lastFrame > 0 ? (now - this.lastFrame) / 1000 : 1 / 60;
    this.lastFrame = now;
    dt = Math.min(Math.max(dt, 0), 0.05);

    // Reduce motion also lowers the frame pacing to save battery and calm the scene.
    if (this.reduceMotion) {
      this.frameAccum += dt;
      if (this.frameAccum < 1 / 24) return;
      const step = this.frameAccum;
      this.frameAccum = 0;
      this.advance(step, now / 1000);
    } else {
      this.advance(dt, now / 1000);
    }
    renderer.render(this.scene, this.camera);
  };

  private advance(dt: number, time: number): void {
    const goal = this.goal!;
    this.elapsed += dt;

    // Subtle handheld drift around the goal pose.
    const swayAmp = this.reduceMotion ? 0 : this.currentShot === 'close' ? 0.014 : 0.03;
    const angle = Math.sin(time * 0.11) * swayAmp + Math.sin(time * 0.037 + 1.3) * swayAmp * 0.6;
    const driftX = Math.sin(time * 0.045) * swayAmp * 1.6;
    const bob = this.reduceMotion ? 0 : Math.sin(time * 0.17) * 0.06 + Math.sin(time * 0.07) * 0.04;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const ox = goal.pos.x - goal.target.x;
    const oz = goal.pos.z - goal.target.z;
    const swayPos = new THREE.Vector3(
      goal.target.x + ox * cos - oz * sin + driftX,
      goal.pos.y + bob,
      goal.target.z + ox * sin + oz * cos,
    );

    const k = this.reduceMotion ? 1 : 1 - Math.exp(-dt * 1.7);
    this.curPos.lerp(swayPos, k);
    this.curTarget.lerp(goal.target, k);
    this.curFov += (goal.fov - this.curFov) * k;

    this.camera.position.copy(this.curPos);
    this.camera.fov = this.curFov;
    this.camera.lookAt(this.curTarget);
    this.camera.updateProjectionMatrix();

    if (this.world) {
      try {
        this.world.update(this.elapsed, dt);
      } catch {
        // A failing updater should never take down the whole stage.
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (typeof window !== 'undefined') window.removeEventListener('resize', this.resizeListener);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost as EventListener);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    if (this.world) {
      this.scene.remove(this.world.group);
      disposeWorldGroup(this.world.group);
      this.world = null;
    }
    if (this.renderer) {
      try {
        this.renderer.dispose();
      } catch {
        // ignore
      }
      this.renderer = null;
    }
  }
}
