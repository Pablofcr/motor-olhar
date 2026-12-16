import { fitRidge, predictRidge, type RidgeModel } from './regression';
import type { CalibrationSample, EyeFrame, Point } from './types';

/**
 * Modelo características → ponto de tela.
 *
 * Com poucos alvos distintos (a calibração de 5 pontos) usamos só termos
 * lineares; a partir de QUADRATIC_MIN_TARGETS alvos distintos (por exemplo,
 * depois de acertos no minijogo) acrescentamos termos quadráticos nas duas
 * primeiras características (posição da íris).
 */
export const QUADRATIC_MIN_TARGETS = 9;
/** Regularização relativa ao nº de amostras (ver fitRidge). */
export const DEFAULT_LAMBDA = 1e-3;
/** Piso do desvio por coluna na padronização (unidades das características). */
export const DEFAULT_MIN_STD = 0.02;

export interface GazeModel {
  quadratic: boolean;
  ridge: RidgeModel;
  /** Quantos alvos distintos e amostras foram usados no ajuste. */
  targets: number;
  samples: number;
}

export function expandFeatures(f: number[], quadratic: boolean): number[] {
  if (!quadratic || f.length < 2) return f;
  const [u, v] = f;
  return [...f, u * u, v * v, u * v];
}

export function countDistinctTargets(samples: CalibrationSample[], tolerancePx = 20): number {
  const seen: Point[] = [];
  for (const s of samples) {
    if (!seen.some((p) => Math.hypot(p.x - s.target.x, p.y - s.target.y) < tolerancePx)) seen.push(s.target);
  }
  return seen.length;
}

export function fitGazeModel(samples: CalibrationSample[], lambda = DEFAULT_LAMBDA): GazeModel {
  if (samples.length < 3) throw new Error('fitGazeModel: amostras insuficientes');
  const targets = countDistinctTargets(samples);
  if (targets < 3) throw new Error('fitGazeModel: são necessários pelo menos 3 alvos distintos');
  const quadratic = targets >= QUADRATIC_MIN_TARGETS;
  const X = samples.map((s) => expandFeatures(s.features, quadratic));
  const Y = samples.map((s) => [s.target.x, s.target.y]);
  return { quadratic, ridge: fitRidge(X, Y, lambda, DEFAULT_MIN_STD), targets, samples: samples.length };
}

export function predictGaze(model: GazeModel, features: number[]): Point {
  const [x, y] = predictRidge(model.ridge, expandFeatures(features, model.quadratic));
  return { x, y };
}

/** Os 5 pontos da calibração, em frações da tela: centro e quatro cantos. */
export const FIVE_POINTS: readonly Point[] = [
  { x: 0.5, y: 0.5 },
  { x: 0.1, y: 0.1 },
  { x: 0.9, y: 0.1 },
  { x: 0.9, y: 0.9 },
  { x: 0.1, y: 0.9 },
];

export function layoutPoints(fractions: readonly Point[], width: number, height: number): Point[] {
  return fractions.map((p) => ({ x: Math.round(p.x * width), y: Math.round(p.y * height) }));
}

/** Pálpebra abaixo disto é tratada como piscada e o quadro é descartado. */
export const MIN_EYE_OPENNESS = 0.35;

export function isUsableFrame(frame: EyeFrame): boolean {
  if (!frame.faceFound || frame.features.length === 0) return false;
  if (frame.eyes && Math.min(frame.eyes.left, frame.eyes.right) < MIN_EYE_OPENNESS) return false;
  return true;
}

export interface PointError {
  target: Point;
  /** Mediana das previsões para os quadros deste alvo. */
  estimate: Point;
  errorPx: number;
}

export interface CalibrationReport {
  model: GazeModel;
  points: PointError[];
  meanErrorPx: number;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Ajusta o modelo e mede, para cada alvo, o erro da previsão mediana. */
export function buildReport(samples: CalibrationSample[], lambda = DEFAULT_LAMBDA): CalibrationReport {
  const model = fitGazeModel(samples, lambda);
  const groups = new Map<string, { target: Point; preds: Point[] }>();
  for (const s of samples) {
    const key = `${s.target.x},${s.target.y}`;
    const g = groups.get(key) ?? { target: s.target, preds: [] };
    g.preds.push(predictGaze(model, s.features));
    groups.set(key, g);
  }
  const points = [...groups.values()].map(({ target, preds }) => {
    const estimate = { x: median(preds.map((p) => p.x)), y: median(preds.map((p) => p.y)) };
    return { target, estimate, errorPx: Math.hypot(estimate.x - target.x, estimate.y - target.y) };
  });
  const meanErrorPx = points.reduce((a, p) => a + p.errorPx, 0) / points.length;
  return { model, points, meanErrorPx };
}
