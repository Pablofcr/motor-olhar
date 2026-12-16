import { h } from './dom';

export type ConsentChoice = 'camera' | 'mouse';

/** Tela de consentimento. Resolve com a escolha da pessoa. */
export function showConsent(root: HTMLElement): Promise<ConsentChoice> {
  return new Promise((resolve) => {
    const accept = h('button', { class: 'btn primary', 'data-testid': 'consent-accept' }, 'Aceito usar a câmera');
    const mouse = h('button', { class: 'btn', 'data-testid': 'consent-mouse' }, 'Não usar câmera: modo simulado (mouse ou dedo)');
    const screen = h(
      'section',
      { class: 'screen consent', 'data-testid': 'consent' },
      h('h1', {}, 'Controle pelo olhar'),
      h('p', {}, 'Este protótipo usa a câmera frontal para estimar para onde você está olhando.'),
      h(
        'ul',
        {},
        h('li', {}, 'Todo o vídeo é processado neste aparelho.'),
        h('li', {}, 'Nenhuma imagem é gravada nem enviada para a internet.'),
        h('li', {}, 'Só números (posição estimada do olhar, da cabeça e das pálpebras) ficam na memória do navegador.'),
        h('li', {}, 'Você pode parar a qualquer momento fechando a página.'),
      ),
      h('p', { class: 'warn' }, 'Protótipo: não substitui comunicação assistiva certificada e não deve ser usado em emergências.'),
      h('div', { class: 'actions' }, accept, mouse),
    );
    root.replaceChildren(screen);
    accept.addEventListener('click', () => resolve('camera'), { once: true });
    mouse.addEventListener('click', () => resolve('mouse'), { once: true });
  });
}
