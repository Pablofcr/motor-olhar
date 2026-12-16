import type { GazeEngine, GazeSample } from '../engine';
import { h } from './dom';

/**
 * Sobreposição de depuração: ponto estimado do olhar e números do quadro.
 * Visível por padrão (primeiro usuário é o desenvolvedor); pode ser ocultada.
 */
export function mountDebugOverlay(engine: GazeEngine): { el: HTMLElement; destroy: () => void } {
  const dot = h('div', { class: 'gaze-dot', 'data-testid': 'gaze-dot', hidden: '' });
  const stats = h('pre', { class: 'debug-stats', 'data-testid': 'debug-stats' });
  const toggle = h('button', { class: 'btn small debug-toggle', 'aria-pressed': 'true' }, 'Depuração');
  const el = h('div', { class: 'debug' }, dot, stats, toggle);
  let visible = true;
  toggle.addEventListener('click', () => {
    visible = !visible;
    toggle.setAttribute('aria-pressed', String(visible));
    stats.hidden = !visible;
    dot.style.visibility = visible ? 'visible' : 'hidden';
  });

  const times: number[] = [];
  const off = engine.onGaze((s: GazeSample) => {
    times.push(s.t);
    while (times.length && s.t - times[0] > 1000) times.shift();
    if (s.point) {
      dot.hidden = false;
      dot.style.transform = `translate(${s.point.x}px, ${s.point.y}px)`;
      dot.dataset.x = s.point.x.toFixed(0);
      dot.dataset.y = s.point.y.toFixed(0);
    } else {
      dot.hidden = true;
    }
    const f = s.frame;
    const fmt = (n: number | undefined, d = 1) => (n === undefined ? '—' : n.toFixed(d));
    stats.textContent = [
      `fonte: ${engine.source.kind === 'camera' ? 'câmera' : 'mouse (simulado)'}`,
      `quadros/s: ${times.length}`,
      `rosto: ${f.faceFound ? 'sim' : 'não'}`,
      `cabeça yaw/pitch: ${fmt(f.head?.yaw)}° / ${fmt(f.head?.pitch)}°`,
      `pálpebras E/D: ${fmt(f.eyes?.left, 2)} / ${fmt(f.eyes?.right, 2)}`,
      `olhar: ${s.point ? `${s.point.x.toFixed(0)}, ${s.point.y.toFixed(0)}` : '—'}`,
    ].join('\n');
  });
  return {
    el,
    destroy: () => {
      off();
      el.remove();
    },
  };
}
