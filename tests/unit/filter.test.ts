import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from '../../src/engine/filter';

const std = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

describe('OneEuroFilter', () => {
  it('reduz o tremor de um sinal parado', () => {
    const f = new OneEuroFilter();
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 40;
    const raw: number[] = [], out: number[] = [];
    for (let i = 0; i < 300; i++) {
      const v = 200 + rnd();
      raw.push(v);
      out.push(f.filter(v, i * 33));
    }
    expect(std(out.slice(50))).toBeLessThan(std(raw.slice(50)) / 3);
  });

  it('acompanha um salto grande em pouco tempo', () => {
    const f = new OneEuroFilter();
    for (let i = 0; i < 30; i++) f.filter(0, i * 33);
    let v = 0;
    for (let i = 30; i < 45; i++) v = f.filter(300, i * 33); // ~0,5 s depois
    expect(v).toBeGreaterThan(270);
  });

  it('primeira amostra passa sem alteração e reset recomeça', () => {
    const f = new OneEuroFilter();
    expect(f.filter(42, 0)).toBe(42);
    f.filter(100, 33);
    f.reset();
    expect(f.filter(-5, 66)).toBe(-5);
  });
});
