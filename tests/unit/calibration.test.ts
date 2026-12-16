import { describe, expect, it } from 'vitest';
import {
  FIVE_POINTS,
  QUADRATIC_MIN_TARGETS,
  buildReport,
  countDistinctTargets,
  fitGazeModel,
  isUsableFrame,
  layoutPoints,
  predictGaze,
} from '../../src/engine/calibration';
import type { CalibrationSample } from '../../src/engine/types';

const W = 390, H = 844; // iPhone em retrato (pt CSS)

/** Características sintéticas: íris (u, v) linear no alvo + ruído e cabeça parada. */
function synth(targets: { x: number; y: number }[], perPoint: number, noise = 0, seed = 1): CalibrationSample[] {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const out: CalibrationSample[] = [];
  for (const t of targets) {
    for (let k = 0; k < perPoint; k++) {
      const u = (t.x / W - 0.5) * 0.3 + noise * rnd();
      const v = (t.y / H - 0.5) * 0.15 + noise * rnd();
      out.push({ target: t, features: [u, v, 0.01 * rnd(), 0.01 * rnd()] });
    }
  }
  return out;
}

describe('calibração de 5 pontos', () => {
  const targets = layoutPoints(FIVE_POINTS, W, H);

  it('posiciona centro e cantos com margem de 10%', () => {
    expect(targets[0]).toEqual({ x: 195, y: 422 });
    expect(targets[1]).toEqual({ x: 39, y: 84 });
    expect(targets[3]).toEqual({ x: 351, y: 760 });
  });

  it('com dados sem ruído, erro médio pequeno e generaliza para um ponto novo', () => {
    const report = buildReport(synth(targets, 30), 1e-3);
    expect(report.model.quadratic).toBe(false);
    expect(report.points).toHaveLength(5);
    expect(report.meanErrorPx).toBeLessThan(20);
    const p = predictGaze(report.model, [(300 / W - 0.5) * 0.3, (200 / H - 0.5) * 0.15, 0, 0]);
    expect(Math.hypot(p.x - 300, p.y - 200)).toBeLessThan(25);
  });

  it('com ruído, continua finito e razoável', () => {
    const report = buildReport(synth(targets, 30, 0.01));
    expect(Number.isFinite(report.meanErrorPx)).toBe(true);
    expect(report.meanErrorPx).toBeLessThan(80);
  });

  it('passa a usar termos quadráticos com alvos suficientes (ex.: acertos dos balões)', () => {
    const many = Array.from({ length: QUADRATIC_MIN_TARGETS }, (_, i) => ({ x: 30 + i * 35, y: 80 + ((i * 97) % 700) }));
    const model = fitGazeModel(synth(many, 10));
    expect(model.quadratic).toBe(true);
    expect(model.targets).toBe(QUADRATIC_MIN_TARGETS);
  });

  it('cabeça quase parada na calibração não faz a previsão disparar depois', () => {
    const report = buildReport(synth(targets, 30, 0.002));
    const centered = predictGaze(report.model, [0, 0, 0, 0]);
    const turned = predictGaze(report.model, [0, 0, 0.1, 0.1]); // ~6° de giro
    expect(Math.hypot(turned.x - centered.x, turned.y - centered.y)).toBeLessThan(Math.hypot(W, H));
  });

  it('recusa menos de 3 alvos distintos', () => {
    expect(() => fitGazeModel(synth(targets.slice(0, 2), 10))).toThrow();
  });

  it('conta alvos distintos com tolerância', () => {
    expect(countDistinctTargets(synth([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 100, y: 0 }], 1))).toBe(2);
  });
});

describe('isUsableFrame', () => {
  const base = { t: 0, faceFound: true, features: [0, 0], head: null, eyes: { left: 1, right: 1 } };
  it('aceita quadro com rosto e olhos abertos', () => expect(isUsableFrame(base)).toBe(true));
  it('descarta sem rosto', () => expect(isUsableFrame({ ...base, faceFound: false })).toBe(false));
  it('descarta piscada', () => expect(isUsableFrame({ ...base, eyes: { left: 0.1, right: 0.9 } })).toBe(false));
});
