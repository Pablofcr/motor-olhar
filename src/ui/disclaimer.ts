import { h } from './dom';

export const DISCLAIMER_TEXT = 'Protótipo de teste — não use em emergências.';

/** Faixa fixa no topo, visível em todas as telas. */
export function renderDisclaimer(): HTMLElement {
  return h('div', { class: 'disclaimer', role: 'note', 'data-testid': 'disclaimer' }, DISCLAIMER_TEXT);
}
