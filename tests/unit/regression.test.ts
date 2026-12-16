import { describe, expect, it } from 'vitest';
import { fitRidge, predictRidge, solve } from '../../src/engine/regression';

describe('solve', () => {
  it('resolve um sistema 3×3', () => {
    const x = solve([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], [8, -11, -3]);
    expect(x[0]).toBeCloseTo(2);
    expect(x[1]).toBeCloseTo(3);
    expect(x[2]).toBeCloseTo(-1);
  });
  it('acusa sistema singular', () => {
    expect(() => solve([[1, 2], [2, 4]], [1, 2])).toThrow();
  });
});

describe('fitRidge', () => {
  it('recupera um mapeamento linear conhecido com lambda pequeno', () => {
    const X: number[][] = [];
    const Y: number[][] = [];
    for (let i = 0; i < 50; i++) {
      const a = Math.sin(i), b = Math.cos(i * 1.7);
      X.push([a, b]);
      Y.push([3 + 2 * a - b, -1 + 0.5 * b]);
    }
    const m = fitRidge(X, Y, 1e-6);
    const [y0, y1] = predictRidge(m, [0.3, -0.2]);
    expect(y0).toBeCloseTo(3 + 0.6 + 0.2, 4);
    expect(y1).toBeCloseTo(-1 - 0.1, 4);
  });
  it('não explode com coluna constante ou colinear', () => {
    const X = [[0, 1, 0], [1, 1, 2], [2, 1, 4], [3, 1, 6]];
    const Y = [[0], [1], [2], [3]];
    const m = fitRidge(X, Y, 1);
    const [y] = predictRidge(m, [1.5, 1, 3]);
    expect(Number.isFinite(y)).toBe(true);
    expect(y).toBeCloseTo(1.5, 0);
  });
});
