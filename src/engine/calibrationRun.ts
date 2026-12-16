import { isUsableFrame } from './calibration';
import type { CalibrationSample, EyeFrame, Point } from './types';

export interface CalibrationRunOptions {
  /** Tempo para o olhar chegar ao ponto antes de coletar (ms). */
  settleMs: number;
  /** Tempo de coleta por ponto (ms). */
  collectMs: number;
  /** Mínimo de quadros válidos por ponto; abaixo disso o ponto é repetido. */
  minFrames: number;
  /** Repetições máximas de um mesmo ponto antes de desistir. */
  maxRetries: number;
}

export const DEFAULT_RUN_OPTIONS: CalibrationRunOptions = {
  settleMs: 800,
  collectMs: 1200,
  minFrames: 8,
  maxRetries: 3,
};

export type RunEvent =
  | { type: 'collecting'; index: number }
  | { type: 'next'; index: number }
  | { type: 'retry'; index: number; attempt: number }
  | { type: 'done'; samples: CalibrationSample[] }
  | { type: 'failed'; index: number };

/**
 * Sequência de calibração dirigida pelo relógio dos quadros (frame.t), sem
 * timers próprios: fácil de testar e para naturalmente se a câmera parar.
 */
export class CalibrationRun {
  index = 0;
  phase: 'settle' | 'collect' | 'done' | 'failed' = 'settle';
  private phaseStart: number | null = null;
  private attempt = 0;
  private current: CalibrationSample[] = [];
  private readonly accepted: CalibrationSample[] = [];
  private readonly opts: CalibrationRunOptions;

  constructor(
    readonly targets: readonly Point[],
    opts: Partial<CalibrationRunOptions> = {},
  ) {
    this.opts = { ...DEFAULT_RUN_OPTIONS, ...opts };
  }

  get target(): Point | undefined {
    return this.targets[this.index];
  }

  /** Progresso da fase atual de 0 a 1 (para animar o ponto). */
  progress(t: number): number {
    if (this.phaseStart === null) return 0;
    const len = this.phase === 'settle' ? this.opts.settleMs : this.opts.collectMs;
    return Math.min(1, Math.max(0, (t - this.phaseStart) / len));
  }

  feed(frame: EyeFrame): RunEvent | null {
    if (this.phase === 'done' || this.phase === 'failed') return null;
    const t = frame.t;
    this.phaseStart ??= t;
    const elapsed = t - this.phaseStart;

    if (this.phase === 'settle') {
      if (elapsed < this.opts.settleMs) return null;
      this.phase = 'collect';
      this.phaseStart = t;
      this.current = [];
      return { type: 'collecting', index: this.index };
    }

    if (isUsableFrame(frame)) this.current.push({ target: this.targets[this.index], features: [...frame.features] });
    if (elapsed < this.opts.collectMs) return null;

    this.phaseStart = t;
    this.phase = 'settle';
    if (this.current.length < this.opts.minFrames) {
      this.attempt++;
      if (this.attempt > this.opts.maxRetries) {
        this.phase = 'failed';
        return { type: 'failed', index: this.index };
      }
      return { type: 'retry', index: this.index, attempt: this.attempt };
    }
    this.accepted.push(...this.current);
    this.attempt = 0;
    this.index++;
    if (this.index >= this.targets.length) {
      this.phase = 'done';
      return { type: 'done', samples: [...this.accepted] };
    }
    return { type: 'next', index: this.index };
  }
}
