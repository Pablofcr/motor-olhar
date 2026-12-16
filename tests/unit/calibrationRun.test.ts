import { describe, expect, it } from 'vitest';
import { CalibrationRun, type RunEvent } from '../../src/engine/calibrationRun';
import type { EyeFrame } from '../../src/engine/types';

const frame = (t: number, ok = true): EyeFrame => ({
  t,
  faceFound: ok,
  features: ok ? [t, t] : [],
  head: null,
  eyes: ok ? { left: 1, right: 1 } : null,
});

/** Alimenta quadros a cada 33 ms até `until` e devolve os eventos. */
function drive(run: CalibrationRun, from: number, until: number, ok: (t: number) => boolean = () => true) {
  const events: RunEvent[] = [];
  for (let t = from; t <= until; t += 33) {
    const e = run.feed(frame(t, ok(t)));
    if (e) events.push(e);
  }
  return events;
}

const targets = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }];
const opts = { settleMs: 300, collectMs: 600, minFrames: 5, maxRetries: 1 };

describe('CalibrationRun', () => {
  it('percorre todos os pontos e devolve amostras só da fase de coleta', () => {
    const run = new CalibrationRun(targets, opts);
    const events = drive(run, 0, 5000);
    const done = events.find((e) => e.type === 'done');
    expect(done).toBeDefined();
    expect(events.filter((e) => e.type === 'next').map((e) => (e as { index: number }).index)).toEqual([1, 2]);
    if (done?.type !== 'done') throw new Error();
    for (const tgt of targets) {
      const n = done.samples.filter((s) => s.target === tgt).length;
      expect(n).toBeGreaterThanOrEqual(opts.minFrames);
      expect(n).toBeLessThanOrEqual(Math.ceil(opts.collectMs / 33) + 1);
    }
    // nenhuma amostra do período de acomodação do primeiro ponto
    expect(Math.min(...done.samples.map((s) => s.features[0]))).toBeGreaterThanOrEqual(opts.settleMs);
  });

  it('repete o ponto quando o rosto some e depois falha', () => {
    const run = new CalibrationRun(targets, opts);
    const events = drive(run, 0, 5000, () => false);
    expect(events.some((e) => e.type === 'retry')).toBe(true);
    expect(events.at(-1)?.type).toBe('failed');
    expect(run.phase).toBe('failed');
  });

  it('recupera após uma repetição', () => {
    const run = new CalibrationRun(targets, opts);
    const events = drive(run, 0, 6000, (t) => t > 1000);
    expect(events.some((e) => e.type === 'retry')).toBe(true);
    expect(events.at(-1)?.type).toBe('done');
  });

  it('informa o progresso da fase', () => {
    const run = new CalibrationRun(targets, opts);
    run.feed(frame(0));
    expect(run.progress(150)).toBeCloseTo(0.5);
  });
});
