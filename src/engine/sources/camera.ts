import { FaceLandmarker, FilesetResolver, type FaceLandmarkerResult } from '@mediapipe/tasks-vision';
import {
  CAMERA_FEATURE_NAMES,
  buildFeatureVector,
  geometricOpenness,
  headPoseFromMatrix,
  irisFeatures,
  opennessFromBlendshapes,
} from '../features';
import type { EyeFrame, GazeSource } from '../types';

export interface CameraSourceOptions {
  /** URL da pasta com `wasm/` e `face_landmarker.task`, servida pelo próprio site. */
  assetsBase: string;
}

/**
 * Fonte de olhar pela câmera frontal com o MediaPipe Face Landmarker.
 *
 * Privacidade: o vídeo fica só num <video> em memória e é lido quadro a quadro
 * pelo modelo, no aparelho. Nenhum pixel é copiado, gravado ou enviado; o que
 * sai daqui são apenas números (características, pose, pálpebras).
 */
export class CameraGazeSource implements GazeSource {
  readonly kind = 'camera' as const;
  readonly featureNames = CAMERA_FEATURE_NAMES;
  /** Elemento de vídeo, para a UI mostrar uma prévia espelhada se quiser. */
  readonly video: HTMLVideoElement;

  private landmarker: FaceLandmarker | null = null;
  private stream: MediaStream | null = null;
  private listeners = new Set<(f: EyeFrame) => void>();
  private running = false;
  private lastVideoTime = -1;
  private rafId = 0;

  constructor(private readonly opts: CameraSourceOptions) {
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.video.autoplay = true;
  }

  /** Carrega o modelo. Pode ser chamado antes de pedir a câmera. */
  async load(): Promise<void> {
    if (this.landmarker) return;
    const base = this.opts.assetsBase.replace(/\/?$/, '/');
    const fileset = await FilesetResolver.forVisionTasks(`${base}wasm`);
    const make = (delegate: 'GPU' | 'CPU') =>
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}face_landmarker.task`, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    try {
      this.landmarker = await make('GPU');
    } catch {
      this.landmarker = await make('CPU');
    }
  }

  async start(): Promise<void> {
    if (this.running) return;
    await this.load();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    this.running = true;
    this.loop();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  onFrame(cb: (f: EyeFrame) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private loop = (): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);
    const v = this.video;
    if (!this.landmarker || v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = v.currentTime;
    const t = performance.now();
    const result = this.landmarker.detectForVideo(v, t);
    const frame = toFrame(result, t, v.videoWidth / Math.max(1, v.videoHeight));
    for (const cb of this.listeners) cb(frame);
  };
}

export function toFrame(result: FaceLandmarkerResult, t: number, aspect: number): EyeFrame {
  const lm = result.faceLandmarks[0];
  const empty: EyeFrame = { t, faceFound: false, features: [], head: null, eyes: null };
  if (!lm) return empty;
  const iris = irisFeatures(lm, aspect);
  if (!iris) return empty;
  const matrix = result.facialTransformationMatrixes?.[0];
  const head = matrix ? headPoseFromMatrix(matrix.data) : null;
  const blend = result.faceBlendshapes?.[0]?.categories;
  const eyes = (blend && opennessFromBlendshapes(blend)) ?? geometricOpenness(lm, aspect);
  return { t, faceFound: true, features: buildFeatureVector(iris, head), head, eyes };
}
