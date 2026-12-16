// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GazeEngine } from '../../src/engine/engine';
import { MouseGazeSource } from '../../src/engine/sources/mouse';
import type { EyeFrame, GazeSample } from '../../src/engine/types';

describe('MouseGazeSource + GazeEngine', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const move = (x: number, y: number) =>
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }));

  it('sem ponteiro emite quadros sem rosto; com ponteiro, frações da janela', async () => {
    const src = new MouseGazeSource({ intervalMs: 10 });
    const frames: EyeFrame[] = [];
    src.onFrame((f) => frames.push(f));
    await src.start();
    vi.advanceTimersByTime(25);
    expect(frames.length).toBeGreaterThan(0);
    expect(frames.every((f) => !f.faceFound)).toBe(true);
    move(window.innerWidth / 2, window.innerHeight / 4);
    vi.advanceTimersByTime(10);
    const last = frames.at(-1)!;
    expect(last.faceFound).toBe(true);
    expect(last.features[0]).toBeCloseTo(0.5);
    expect(last.features[1]).toBeCloseTo(0.25);
    src.stop();
    const n = frames.length;
    vi.advanceTimersByTime(50);
    expect(frames.length).toBe(n);
  });

  it('depois de calibrado, o motor devolve o ponto do ponteiro', async () => {
    const engine = new GazeEngine(new MouseGazeSource({ intervalMs: 10 }));
    const W = window.innerWidth, H = window.innerHeight;
    const targets = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]].map(([fx, fy]) => ({ x: fx * W, y: fy * H }));
    const report = engine.calibrate(
      targets.flatMap((t) => Array.from({ length: 10 }, () => ({ target: t, features: [t.x / W, t.y / H] }))),
    );
    expect(report.meanErrorPx).toBeLessThan(5);
    expect(engine.calibrated).toBe(true);

    const got: GazeSample[] = [];
    engine.onGaze((s) => got.push(s));
    await engine.start();
    move(W * 0.3, H * 0.7);
    vi.advanceTimersByTime(500);
    const p = got.at(-1)!.point!;
    expect(Math.abs(p.x - W * 0.3)).toBeLessThan(5);
    expect(Math.abs(p.y - H * 0.7)).toBeLessThan(5);
    engine.stop();
  });
});
