import {
  CalibrationRun,
  FIVE_POINTS,
  layoutPoints,
  type CalibrationReport,
  type CalibrationRunOptions,
  type GazeEngine,
} from '../engine';
import { h } from './dom';

/**
 * Calibração de 5 pontos. Resolve com o relatório, ou null se a pessoa
 * cancelar ou se um ponto falhar repetidamente.
 */
export function runCalibration(
  root: HTMLElement,
  engine: GazeEngine,
  opts: Partial<CalibrationRunOptions> = {},
): Promise<CalibrationReport | null> {
  return new Promise((resolve) => {
    const targets = layoutPoints(FIVE_POINTS, window.innerWidth, window.innerHeight);
    const run = new CalibrationRun(targets, opts);

    const dot = h('div', { class: 'calib-dot', 'data-testid': 'calib-dot' });
    const msg = h('p', { class: 'calib-msg', 'aria-live': 'polite', 'data-testid': 'calib-msg' });
    const counter = h('p', { class: 'calib-counter', 'data-testid': 'calib-counter' });
    const cancel = h('button', { class: 'btn small calib-cancel' }, 'Cancelar');
    const screen = h('section', { class: 'screen calibration', 'data-testid': 'calibration' }, msg, counter, dot, cancel);
    root.replaceChildren(screen);
    document.body.classList.add('calibrating');

    const place = () => {
      const t = run.target;
      if (!t) return;
      dot.style.left = `${t.x}px`;
      dot.style.top = `${t.y}px`;
      dot.dataset.index = String(run.index);
      counter.textContent = `Ponto ${run.index + 1} de ${targets.length}`;
    };
    msg.textContent =
      engine.source.kind === 'mouse'
        ? 'Leve o ponteiro até cada ponto e mantenha-o ali até o ponto encolher.'
        : 'Olhe fixo para cada ponto até ele encolher. Mantenha a cabeça parada.';
    place();

    const finish = (result: CalibrationReport | null) => {
      off();
      document.body.classList.remove('calibrating');
      resolve(result);
    };

    const off = engine.source.onFrame((frame) => {
      const ev = run.feed(frame);
      const p = run.progress(frame.t);
      dot.classList.toggle('collecting', run.phase === 'collect');
      dot.style.setProperty('--p', String(run.phase === 'collect' ? p : 0));
      if (!ev) return;
      if (ev.type === 'next' || ev.type === 'collecting') place();
      if (ev.type === 'retry') {
        msg.textContent =
          engine.source.kind === 'mouse'
            ? 'Ponteiro não detectado. Leve o ponteiro até o ponto.'
            : 'Rosto ou olhos não detectados. Olhe para o ponto com os olhos abertos.';
      }
      if (ev.type === 'failed') {
        msg.textContent = 'Não foi possível calibrar este ponto.';
        finish(null);
      }
      if (ev.type === 'done') {
        try {
          finish(engine.calibrate(ev.samples));
        } catch {
          finish(null);
        }
      }
    });
    cancel.addEventListener('click', () => finish(null), { once: true });
  });
}
