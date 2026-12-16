/**
 * Tipos públicos do motor de olhar.
 * O motor não conhece os apps: só recebe quadros de uma fonte (câmera ou mouse)
 * e devolve pontos de tela estimados.
 */

export interface Point {
  x: number;
  y: number;
}

/** Pose da cabeça em relação à câmera. Ângulos em graus, translação em cm. */
export interface HeadPose {
  yaw: number;
  pitch: number;
  roll: number;
  tx: number;
  ty: number;
  tz: number;
}

/** Abertura das pálpebras: 0 = fechada, 1 = aberta. */
export interface EyeOpenness {
  left: number;
  right: number;
}

/** Um quadro processado. Nunca contém pixels, só números derivados. */
export interface EyeFrame {
  /** Instante do quadro (ms, performance.now()). */
  t: number;
  /** Rosto encontrado no quadro (no modo mouse, sempre true). */
  faceFound: boolean;
  /** Vetor de características usado pela regressão; vazio se faceFound = false. */
  features: number[];
  head: HeadPose | null;
  eyes: EyeOpenness | null;
}

export type GazeSourceKind = 'camera' | 'mouse';

export interface GazeSource {
  readonly kind: GazeSourceKind;
  /** Nomes das características, na mesma ordem de EyeFrame.features. */
  readonly featureNames: readonly string[];
  start(): Promise<void>;
  stop(): void;
  /** Registra um ouvinte de quadros; devolve a função para cancelar. */
  onFrame(cb: (frame: EyeFrame) => void): () => void;
}

/** Par alvo × características, usado para ajustar o modelo. */
export interface CalibrationSample {
  target: Point;
  features: number[];
}

/** Estimativa de olhar emitida pelo motor. */
export interface GazeSample {
  t: number;
  /** Ponto de tela suavizado (px, relativo à janela) ou null sem rosto/modelo. */
  point: Point | null;
  /** Ponto antes da suavização. */
  rawPoint: Point | null;
  frame: EyeFrame;
}
