import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { WorldId } from '../engine/types';
import type { ShotType } from '../three/worlds';
import { ThreeStage } from '../three/ThreeStage';

interface ThreeBackdropProps {
  world: WorldId;
  accent: string;
  shot?: ShotType;
  reduceMotion?: boolean;
  className?: string;
}

/**
 * Mounts a persistent WebGL canvas behind the UI and switches procedural worlds as props change.
 * When WebGL is missing the component degrades to a layered CSS gradient using the world accent.
 */
export function ThreeBackdrop({ world, accent, shot = 'wide', reduceMotion = false, className = '' }: ThreeBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<ThreeStage | null>(null);
  const initial = useRef({ world, accent, shot, reduceMotion });
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stage: ThreeStage | null = null;
    try {
      stage = new ThreeStage({
        canvas,
        world: initial.current.world,
        accent: initial.current.accent,
        shot: initial.current.shot,
        reduceMotion: initial.current.reduceMotion,
        onUnavailable: () => setFallback(true),
      });
    } catch (err) {
      console.warn('[ThreeBackdrop] stage creation failed', err);
      setFallback(true);
    }
    stageRef.current = stage;
    if (stage && !stage.available) setFallback(true);
    return () => {
      stageRef.current = null;
      stage?.dispose();
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !stage.available) return;
    stage.setWorld(world, accent, shot);
  }, [world, accent, shot]);

  useEffect(() => {
    stageRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  return (
    <div
      className={`three-backdrop ${fallback ? 'is-fallback' : ''} ${className}`.trim()}
      style={{ '--world-accent': accent } as CSSProperties}
      aria-hidden="true"
      data-world={world}
    >
      <canvas ref={canvasRef} className="three-canvas" />
      <div className="three-fallback" />
      <div className="three-vignette" />
      <div className="three-grain" />
    </div>
  );
}
