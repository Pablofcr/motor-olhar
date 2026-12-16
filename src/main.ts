import './style.css';
import { CameraGazeSource, GazeEngine, MouseGazeSource, type GazeSource } from './engine';
import { runCalibration } from './ui/calibration';
import { showConsent } from './ui/consent';
import { mountDebugOverlay } from './ui/debugOverlay';
import { renderDisclaimer } from './ui/disclaimer';
import { h } from './ui/dom';
import { showResult, showTest } from './ui/result';

const body = document.body;
const app = h('main', { id: 'app' });
body.replaceChildren(renderDisclaimer(), app);

/** Pasta com o WASM e o modelo, servida pelo próprio site (sem CDN). */
const ASSETS_BASE = new URL('mediapipe/', document.baseURI).href;

async function main(): Promise<void> {
  const choice = await showConsent(app);
  const source = choice === 'camera' ? await prepareCamera() : new MouseGazeSource();
  const engine = new GazeEngine(source);
  await engine.start();
  body.append(mountDebugOverlay(engine).el);

  for (;;) {
    const report = await runCalibration(app, engine);
    if (!report) {
      await message('A calibração não terminou. Vamos tentar de novo.', 'Recomeçar');
      continue;
    }
    const action = await showResult(app, report);
    if (action === 'test') await showTest(app);
  }
}

/** Carrega o modelo, abre a câmera e mostra uma prévia para posicionar o rosto. */
async function prepareCamera(): Promise<GazeSource> {
  app.replaceChildren(h('section', { class: 'screen' }, h('p', { 'aria-live': 'polite' }, 'Carregando o modelo e abrindo a câmera…')));
  const camera = new CameraGazeSource({ assetsBase: ASSETS_BASE });
  try {
    await camera.start();
  } catch (err) {
    camera.stop();
    const reason = err instanceof Error && err.name === 'NotAllowedError' ? 'A câmera não foi autorizada.' : 'Não foi possível abrir a câmera.';
    await message(`${reason} Você pode continuar no modo simulado, com mouse ou dedo.`, 'Usar modo simulado');
    return new MouseGazeSource();
  }

  camera.video.classList.add('preview');
  const status = h('p', { class: 'face-status', 'aria-live': 'polite' }, 'Procurando o rosto…');
  const go = h('button', { class: 'btn primary', 'data-testid': 'start-calibration' }, 'Começar calibração');
  app.replaceChildren(
    h(
      'section',
      { class: 'screen position' },
      h('h2', {}, 'Posicione o rosto'),
      h('p', {}, 'Segure o aparelho à altura dos olhos, a uns 30–40 cm, com boa luz no rosto.'),
      camera.video,
      status,
      go,
    ),
  );
  const off = camera.onFrame((f) => {
    status.textContent = f.faceFound ? 'Rosto encontrado ✓' : 'Procurando o rosto…';
  });
  await new Promise((r) => go.addEventListener('click', r, { once: true }));
  off();
  // O Safari pausa vídeos tirados do documento: deixamos um <video> mínimo e
  // quase transparente no canto. Nada é gravado; só o modelo lê os quadros.
  camera.video.className = 'offscreen-video';
  body.append(camera.video);
  // O motor chama start() de novo; com a câmera já ativa, não faz nada.
  return camera;
}

function message(text: string, button: string): Promise<void> {
  return new Promise((resolve) => {
    const b = h('button', { class: 'btn primary' }, button);
    app.replaceChildren(h('section', { class: 'screen' }, h('p', {}, text), b));
    b.addEventListener('click', () => resolve(), { once: true });
  });
}

void main();
