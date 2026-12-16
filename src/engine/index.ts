// API pública do motor de olhar. Os apps importam só daqui.
export * from './types';
export { GazeEngine } from './engine';
export {
  FIVE_POINTS,
  layoutPoints,
  isUsableFrame,
  buildReport,
  fitGazeModel,
  predictGaze,
  type CalibrationReport,
  type GazeModel,
  type PointError,
} from './calibration';
export { CalibrationRun, DEFAULT_RUN_OPTIONS, type CalibrationRunOptions, type RunEvent } from './calibrationRun';
export { OneEuroFilter, PointFilter } from './filter';
export { MouseGazeSource } from './sources/mouse';
export { CameraGazeSource } from './sources/camera';
