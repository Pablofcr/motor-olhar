import { describe, expect, it } from 'vitest';
import {
  EYE_INDICES,
  buildFeatureVector,
  geometricOpenness,
  headPoseFromMatrix,
  irisFeatures,
  irisInEye,
  opennessFromBlendshapes,
  type Landmark,
} from '../../src/engine/features';

/**
 * Rosto sintético em coordenadas normalizadas (aspect = 1).
 * Na imagem (não espelhada), o olho direito da pessoa fica à esquerda (x menor).
 */
function face(irisDx = 0, irisDy = 0, open = 0.3): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const eye = (e: { outer: number; inner: number; upper: number; lower: number; iris: number }, outerX: number, innerX: number) => {
    const cx = (outerX + innerX) / 2;
    const w = Math.abs(innerX - outerX);
    lm[e.outer] = { x: outerX, y: 0.4 };
    lm[e.inner] = { x: innerX, y: 0.4 };
    lm[e.upper] = { x: cx, y: 0.4 - (open * w) / 2 };
    lm[e.lower] = { x: cx, y: 0.4 + (open * w) / 2 };
    lm[e.iris] = { x: cx + irisDx * w, y: 0.4 + irisDy * w };
  };
  eye(EYE_INDICES.right, 0.3, 0.42);
  eye(EYE_INDICES.left, 0.7, 0.58);
  return lm;
}

describe('irisInEye', () => {
  it('íris centrada dá u = v = 0', () => {
    const r = irisInEye(face(), EYE_INDICES.right, 1);
    expect(r.u).toBeCloseTo(0);
    expect(r.v).toBeCloseTo(0);
    expect(r.width).toBeCloseTo(0.12);
  });
});

describe('irisFeatures', () => {
  it('desvio da íris para +x na imagem dá u positivo nos dois olhos combinados', () => {
    const f = irisFeatures(face(0.1, 0), 1)!;
    expect(f.u).toBeCloseTo(0.1);
    expect(f.v).toBeCloseTo(0);
  });
  it('desvio para baixo dá v positivo', () => {
    const f = irisFeatures(face(0, 0.05), 1)!;
    expect(f.v).toBeCloseTo(0.05);
  });
  it('sem os pontos da íris devolve null', () => {
    expect(irisFeatures(face().slice(0, 468), 1)).toBeNull();
  });
});

describe('abertura das pálpebras', () => {
  it('geométrica: aberto ≈ 1, fechado ≈ 0', () => {
    expect(geometricOpenness(face(0, 0, 0.3), 1)!.left).toBeGreaterThan(0.9);
    expect(geometricOpenness(face(0, 0, 0.04), 1)!.right).toBeLessThan(0.05);
  });
  it('pelos blendshapes', () => {
    const o = opennessFromBlendshapes([
      { categoryName: 'eyeBlinkLeft', score: 0.9 },
      { categoryName: 'eyeBlinkRight', score: 0.1 },
    ])!;
    expect(o.left).toBeCloseTo(0.1);
    expect(o.right).toBeCloseTo(0.9);
    expect(opennessFromBlendshapes([])).toBeNull();
  });
});

describe('headPoseFromMatrix', () => {
  /** Rotação em Y (yaw) de `deg` graus com translação, ordem por coluna. */
  const yawMatrix = (deg: number) => {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    // linhas: [c 0 s tx] [0 1 0 ty] [-s 0 c tz] [0 0 0 1]
    const rows = [[c, 0, s, 1], [0, 1, 0, 2], [-s, 0, c, -40], [0, 0, 0, 1]];
    const colMajor: number[] = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) colMajor.push(rows[i][j]);
    return { colMajor, rowMajor: rows.flat() };
  };
  it('lê yaw e translação em ordem por coluna', () => {
    const p = headPoseFromMatrix(yawMatrix(20).colMajor)!;
    expect(p.yaw).toBeCloseTo(20);
    expect(p.pitch).toBeCloseTo(0);
    expect(p.roll).toBeCloseTo(0);
    expect(p.tz).toBeCloseTo(-40);
  });
  it('lê também em ordem por linha', () => {
    const p = headPoseFromMatrix(yawMatrix(-15).rowMajor)!;
    expect(p.yaw).toBeCloseTo(-15);
    expect(p.tx).toBeCloseTo(1);
  });
  it('rejeita tamanho errado', () => expect(headPoseFromMatrix([1, 2, 3])).toBeNull());
});

describe('buildFeatureVector', () => {
  it('converte a cabeça para radianos e tolera pose ausente', () => {
    expect(buildFeatureVector({ u: 0.1, v: 0.2 }, null)).toEqual([0.1, 0.2, 0, 0]);
    const v = buildFeatureVector({ u: 0, v: 0 }, { yaw: 180, pitch: 90, roll: 0, tx: 0, ty: 0, tz: 0 });
    expect(v[2]).toBeCloseTo(Math.PI);
    expect(v[3]).toBeCloseTo(Math.PI / 2);
  });
});
