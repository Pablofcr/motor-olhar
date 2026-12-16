/**
 * Filtro One Euro (Casiez et al., 2012): suaviza bastante quando o ponto está
 * parado e pouco quando se move rápido, reduzindo tremor sem atrasar sacadas.
 */

export interface OneEuroOptions {
  /** Frequência de corte mínima (Hz). Menor = mais suave parado. */
  minCutoff: number;
  /** Quanto a velocidade aumenta o corte. Maior = menos atraso em movimento. */
  beta: number;
  /** Corte da derivada (Hz). */
  dCutoff: number;
}

/** Valores para pontos em px de tela a ~30 quadros/s. */
export const DEFAULT_ONE_EURO: OneEuroOptions = { minCutoff: 0.5, beta: 0.002, dCutoff: 1.0 };

const alpha = (cutoff: number, dt: number): number => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private lastT: number | null = null;

  constructor(private readonly opts: OneEuroOptions = DEFAULT_ONE_EURO) {}

  /** @param t instante em milissegundos */
  filter(value: number, t: number): number {
    if (this.x === null || this.lastT === null) {
      this.x = value;
      this.lastT = t;
      return value;
    }
    const dt = Math.max((t - this.lastT) / 1000, 1e-3);
    this.lastT = t;
    const rawDx = (value - this.x) / dt;
    this.dx += alpha(this.opts.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.opts.minCutoff + this.opts.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset(): void {
    this.x = null;
    this.lastT = null;
    this.dx = 0;
  }
}

export class PointFilter {
  private fx: OneEuroFilter;
  private fy: OneEuroFilter;
  constructor(opts: OneEuroOptions = DEFAULT_ONE_EURO) {
    this.fx = new OneEuroFilter(opts);
    this.fy = new OneEuroFilter(opts);
  }
  filter(p: { x: number; y: number }, t: number) {
    return { x: this.fx.filter(p.x, t), y: this.fy.filter(p.y, t) };
  }
  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }
}
