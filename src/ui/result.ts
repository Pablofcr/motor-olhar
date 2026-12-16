import type { CalibrationReport } from '../engine';
import { h } from './dom';

export type ResultAction = 'recalibrate' | 'test';

/** Mostra o erro da calibração e os alvos × estimativas. */
export function showResult(root: HTMLElement, report: CalibrationReport): Promise<ResultAction> {
  return new Promise((resolve) => {
    const diag = Math.hypot(window.innerWidth, window.innerHeight);
    const pct = (report.meanErrorPx / diag) * 100;
    const markers = report.points.flatMap((p) => {
      const t = h('div', { class: 'marker target' });
      t.style.left = `${p.target.x}px`;
      t.style.top = `${p.target.y}px`;
      const e = h('div', { class: 'marker estimate', title: `${p.errorPx.toFixed(0)} px` });
      e.style.left = `${p.estimate.x}px`;
      e.style.top = `${p.estimate.y}px`;
      return [t, e];
    });
    const again = h('button', { class: 'btn', 'data-testid': 'recalibrate' }, 'Refazer calibração');
    const test = h('button', { class: 'btn primary', 'data-testid': 'test' }, 'Testar o olhar');
    const panel = h(
      'div',
      { class: 'panel' },
      h('h2', {}, 'Calibração concluída'),
      h(
        'p',
        {},
        'Erro médio: ',
        h('strong', { 'data-testid': 'mean-error', 'data-px': report.meanErrorPx.toFixed(1) }, `${report.meanErrorPx.toFixed(0)} px`),
        ` (${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da diagonal da tela)`,
      ),
      h('p', { class: 'legend' }, '○ alvo   ● estimativa'),
      h('div', { class: 'actions' }, test, again),
    );
    root.replaceChildren(h('section', { class: 'screen result', 'data-testid': 'result' }, ...markers, panel));
    again.addEventListener('click', () => resolve('recalibrate'), { once: true });
    test.addEventListener('click', () => resolve('test'), { once: true });
  });
}

/** Tela livre para conferir o ponto estimado contra uma grade de referência. */
export function showTest(root: HTMLElement): Promise<'recalibrate'> {
  return new Promise((resolve) => {
    const grid = h('div', { class: 'test-grid' });
    for (let i = 0; i < 9; i++) grid.append(h('div', { class: 'test-cell' }, h('span', {}, '+')));
    const again = h('button', { class: 'btn small test-recal', 'data-testid': 'recalibrate' }, 'Refazer calibração');
    root.replaceChildren(
      h('section', { class: 'screen test', 'data-testid': 'test-screen' }, grid, h('p', { class: 'test-msg' }, 'Olhe para as cruzes e veja se o ponto vermelho acompanha.'), again),
    );
    again.addEventListener('click', () => resolve('recalibrate'), { once: true });
  });
}
