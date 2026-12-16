import { buildReport, predictGaze, type CalibrationReport, type GazeModel } from './calibration';
import { PointFilter } from './filter';
import type { CalibrationSample, EyeFrame, GazeSample, GazeSource } from './types';

/**
 * Ponto de entrada do motor: liga uma fonte (câmera ou mouse) a um modelo
 * calibrado e a um filtro, e emite GazeSample para quem estiver ouvindo.
 */
export class GazeEngine {
  private model: GazeModel | null = null;
  private samples: CalibrationSample[] = [];
  private readonly filter = new PointFilter();
  private readonly listeners = new Set<(s: GazeSample) => void>();
  private unsubscribe: (() => void) | null = null;
  private last: EyeFrame | null = null;

  constructor(readonly source: GazeSource) {}

  async start(): Promise<void> {
    this.unsubscribe ??= this.source.onFrame((f) => this.handle(f));
    await this.source.start();
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.source.stop();
  }

  get calibrated(): boolean {
    return this.model !== null;
  }

  get lastFrame(): EyeFrame | null {
    return this.last;
  }

  /** Substitui todas as amostras e reajusta o modelo. */
  calibrate(samples: CalibrationSample[]): CalibrationReport {
    const report = buildReport(samples);
    this.samples = [...samples];
    this.model = report.model;
    this.filter.reset();
    return report;
  }

  /** Acrescenta amostras (por exemplo, acertos confirmados) e reajusta. */
  addSamples(extra: CalibrationSample[]): CalibrationReport {
    return this.calibrate([...this.samples, ...extra]);
  }

  get calibrationSamples(): readonly CalibrationSample[] {
    return this.samples;
  }

  onGaze(cb: (s: GazeSample) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private handle(frame: EyeFrame): void {
    this.last = frame;
    let rawPoint = null;
    let point = null;
    if (this.model && frame.faceFound && frame.features.length) {
      rawPoint = predictGaze(this.model, frame.features);
      point = this.filter.filter(rawPoint, frame.t);
    }
    const sample: GazeSample = { t: frame.t, point, rawPoint, frame };
    for (const cb of this.listeners) cb(sample);
  }
}
