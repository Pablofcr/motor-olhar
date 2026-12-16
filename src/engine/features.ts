import type { EyeOpenness, HeadPose } from './types';

/**
 * Extração de características a partir dos 478 pontos do Face Landmarker.
 * "Esquerdo/direito" referem-se ao rosto da pessoa (não ao espectador).
 */

export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

/** Índices da malha facial do MediaPipe (com íris, 478 pontos). */
export const EYE_INDICES = {
  right: { outer: 33, inner: 133, upper: 159, lower: 145, iris: 468 },
  left: { outer: 263, inner: 362, upper: 386, lower: 374, iris: 473 },
} as const;

export const CAMERA_FEATURE_NAMES = ['iris_u', 'iris_v', 'head_yaw', 'head_pitch'] as const;

/**
 * Posição da íris no referencial do olho: origem no meio dos cantos, eixo u
 * ao longo da linha dos cantos (do canto externo ao interno), v perpendicular
 * (para baixo na imagem), ambos divididos pela largura do olho.
 * `aspect` = largura/altura da imagem, para corrigir coordenadas normalizadas.
 */
export function irisInEye(
  lm: readonly Landmark[],
  eye: { outer: number; inner: number; iris: number },
  aspect: number,
): { u: number; v: number; width: number } {
  const P = (i: number) => ({ x: lm[i].x * aspect, y: lm[i].y });
  const a = P(eye.outer);
  const b = P(eye.inner);
  const c = P(eye.iris);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const width = Math.hypot(b.x - a.x, b.y - a.y);
  if (width < 1e-6) return { u: 0, v: 0, width: 0 };
  const ex = { x: (b.x - a.x) / width, y: (b.y - a.y) / width };
  // Perpendicular apontando para baixo na imagem, nos dois olhos.
  let ey = { x: -ex.y, y: ex.x };
  if (ey.y < 0) ey = { x: -ey.x, y: -ey.y };
  const d = { x: c.x - mid.x, y: c.y - mid.y };
  return { u: (d.x * ex.x + d.y * ex.y) / width, v: (d.x * ey.x + d.y * ey.y) / width, width };
}

/**
 * Combina os dois olhos num u, v comuns. O eixo u de cada olho aponta para o
 * nariz; para que u cresça no mesmo sentido da imagem nos dois olhos, o do
 * olho esquerdo (que aponta para -x) é invertido.
 */
export function irisFeatures(lm: readonly Landmark[], aspect: number): { u: number; v: number } | null {
  if (lm.length < 478) return null;
  const r = irisInEye(lm, EYE_INDICES.right, aspect);
  const l = irisInEye(lm, EYE_INDICES.left, aspect);
  if (r.width === 0 || l.width === 0) return null;
  const rSign = Math.sign(lm[EYE_INDICES.right.inner].x - lm[EYE_INDICES.right.outer].x) || 1;
  const lSign = Math.sign(lm[EYE_INDICES.left.inner].x - lm[EYE_INDICES.left.outer].x) || 1;
  return { u: (r.u * rSign + l.u * lSign) / 2, v: (r.v + l.v) / 2 };
}

/** Abertura geométrica: distância entre pálpebras / largura do olho, normalizada ~0..1. */
export function geometricOpenness(lm: readonly Landmark[], aspect: number): EyeOpenness | null {
  if (lm.length < 468) return null;
  const one = (e: { outer: number; inner: number; upper: number; lower: number }) => {
    const w = Math.hypot((lm[e.inner].x - lm[e.outer].x) * aspect, lm[e.inner].y - lm[e.outer].y);
    const h = Math.hypot((lm[e.upper].x - lm[e.lower].x) * aspect, lm[e.upper].y - lm[e.lower].y);
    if (w < 1e-6) return 0;
    // Olho aberto típico: h/w ≈ 0.3; fechado ≈ 0.05.
    return clamp01((h / w - 0.05) / 0.25);
  };
  return { left: one(EYE_INDICES.left), right: one(EYE_INDICES.right) };
}

/** Abertura a partir dos blendshapes eyeBlinkLeft/Right (1 - piscada). */
export function opennessFromBlendshapes(
  categories: readonly { categoryName: string; score: number }[],
): EyeOpenness | null {
  const get = (n: string) => categories.find((c) => c.categoryName === n)?.score;
  const l = get('eyeBlinkLeft');
  const r = get('eyeBlinkRight');
  if (l === undefined || r === undefined) return null;
  return { left: clamp01(1 - l), right: clamp01(1 - r) };
}

/**
 * Pose da cabeça a partir da matriz 4×4 de transformação facial do MediaPipe.
 * Aceita a matriz em ordem por coluna (padrão do MediaPipe) ou por linha:
 * detecta onde está a translação.
 */
export function headPoseFromMatrix(data: readonly number[]): HeadPose | null {
  if (data.length !== 16) return null;
  const columnMajor = Math.abs(data[3]) + Math.abs(data[7]) + Math.abs(data[11]) < 1e-6;
  // r(i, j) = linha i, coluna j
  const r = (i: number, j: number) => (columnMajor ? data[j * 4 + i] : data[i * 4 + j]);
  const deg = 180 / Math.PI;
  return {
    pitch: Math.atan2(r(2, 1), r(2, 2)) * deg,
    yaw: Math.asin(Math.max(-1, Math.min(1, -r(2, 0)))) * deg,
    roll: Math.atan2(r(1, 0), r(0, 0)) * deg,
    tx: r(0, 3),
    ty: r(1, 3),
    tz: r(2, 3),
  };
}

/** Vetor final usado pela regressão (ordem de CAMERA_FEATURE_NAMES). */
export function buildFeatureVector(iris: { u: number; v: number }, head: HeadPose | null): number[] {
  const toRad = Math.PI / 180;
  return [iris.u, iris.v, (head?.yaw ?? 0) * toRad, (head?.pitch ?? 0) * toRad];
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}
