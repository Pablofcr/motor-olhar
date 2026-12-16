import type { EyeFrame, GazeSource } from '../types';

export interface MouseSourceOptions {
  /** Janela observada (injetável para testes). */
  win?: Window;
  /** Intervalo entre quadros (ms). */
  intervalMs?: number;
  /** Ruído gaussiano, em fração da tela, para simular a imprecisão do olhar. */
  noise?: number;
  random?: () => number;
}

/**
 * Modo simulado: o ponteiro (mouse ou dedo) faz o papel do olhar.
 * Emite o mesmo tipo de quadro que a câmera; as características são a posição
 * do ponteiro em fração da janela, e a calibração aprende o mapeamento.
 */
export class MouseGazeSource implements GazeSource {
  readonly kind = 'mouse' as const;
  readonly featureNames = ['pointer_x', 'pointer_y'] as const;

  private listeners = new Set<(f: EyeFrame) => void>();
  private pos: { x: number; y: number } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly win: Window;
  private readonly onMove = (e: PointerEvent | MouseEvent) => {
    this.pos = { x: e.clientX, y: e.clientY };
  };

  constructor(private readonly opts: MouseSourceOptions = {}) {
    this.win = opts.win ?? window;
  }

  async start(): Promise<void> {
    if (this.timer) return;
    this.win.addEventListener('pointermove', this.onMove);
    this.win.addEventListener('pointerdown', this.onMove);
    this.timer = setInterval(() => this.tick(), this.opts.intervalMs ?? 16);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.win.removeEventListener('pointermove', this.onMove);
    this.win.removeEventListener('pointerdown', this.onMove);
  }

  onFrame(cb: (f: EyeFrame) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private tick(): void {
    const t = performance.now();
    let frame: EyeFrame;
    if (!this.pos) {
      frame = { t, faceFound: false, features: [], head: null, eyes: null };
    } else {
      const n = this.opts.noise ?? 0;
      const x = this.pos.x / this.win.innerWidth + n * this.gauss();
      const y = this.pos.y / this.win.innerHeight + n * this.gauss();
      frame = { t, faceFound: true, features: [x, y], head: null, eyes: { left: 1, right: 1 } };
    }
    for (const cb of this.listeners) cb(frame);
  }

  private gauss(): number {
    const r = this.opts.random ?? Math.random;
    return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
  }
}
