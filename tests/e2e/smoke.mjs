// Teste de fumaça no navegador (Chromium do Playwright), sobre o build em `dist/`.
//  1. Modo simulado: consentimento → calibração com o mouse → erro pequeno → teste.
//  2. Câmera falsa do Chromium: o modelo carrega sob a CSP e a tela de posicionamento aparece.
//  3. Privacidade: nenhuma requisição sai da origem do site e nenhuma envia dados (POST/PUT).
// Uso: npm run build && npm run test:e2e   (SCREENSHOTS=dir para salvar capturas)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4173;
const BASE = `http://localhost:${PORT}/`;
const shots = process.env.SCREENSHOTS;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('vite preview não subiu')), 20000);
  server.stdout.on('data', (d) => d.toString().includes(String(PORT)) && (clearTimeout(t), resolve()));
  server.on('exit', (c) => reject(new Error(`vite preview saiu (${c})`)));
});

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
let failed = false;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (e) {
    failed = true;
    console.error(`✗ ${name}\n  ${e.stack ?? e}`);
  }
};

function watchPage(page) {
  const offOrigin = [];
  const writes = [];
  const errors = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) offOrigin.push(r.url());
    if (!['GET', 'HEAD'].includes(r.method())) writes.push(`${r.method()} ${r.url()}`);
  });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return { offOrigin, writes, errors };
}

await step('modo simulado: consentimento, calibração de 5 pontos e teste', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 });
  const page = await ctx.newPage();
  const w = watchPage(page);
  await page.goto(BASE);
  await page.getByTestId('disclaimer').filter({ hasText: 'não use em emergências' }).waitFor();
  if (shots) await page.screenshot({ path: `${shots}/1-consentimento.png` });
  await page.getByTestId('consent-mouse').click();
  await page.getByTestId('calibration').waitFor();

  // Segue o ponto de calibração com o mouse até aparecer o resultado.
  const deadline = Date.now() + 30000;
  let shotTaken = false;
  while (!(await page.getByTestId('result').isVisible())) {
    assert.ok(Date.now() < deadline, 'calibração não terminou em 30 s');
    const box = await page.getByTestId('calib-dot').evaluate((el) => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
    if (Number.isFinite(box.x)) await page.mouse.move(box.x + 3, box.y - 2);
    if (shots && !shotTaken && (await page.getByTestId('calib-counter').textContent())?.includes('3 de 5')) {
      await page.screenshot({ path: `${shots}/2-calibracao.png` });
      shotTaken = true;
    }
    await page.waitForTimeout(60);
  }
  const err = Number(await page.getByTestId('mean-error').getAttribute('data-px'));
  assert.ok(err < 20, `erro médio alto: ${err}px`);
  if (shots) await page.screenshot({ path: `${shots}/3-resultado.png` });

  await page.getByTestId('test').click();
  await page.getByTestId('test-screen').waitFor();
  await page.mouse.move(100, 600);
  await page.waitForTimeout(1500);
  const dot = page.getByTestId('gaze-dot');
  const x = Number(await dot.getAttribute('data-x'));
  const y = Number(await dot.getAttribute('data-y'));
  assert.ok(Math.hypot(x - 100, y - 600) < 25, `ponto estimado longe do ponteiro: ${x},${y}`);
  if (shots) await page.screenshot({ path: `${shots}/4-teste.png` });

  assert.deepEqual(w.offOrigin, [], 'requisições para fora da origem');
  assert.deepEqual(w.writes, [], 'requisições que enviam dados');
  assert.deepEqual(w.errors, [], 'erros no console');
  await ctx.close();
});

await step('câmera (falsa): modelo carrega sob a CSP, sem enviar nada', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  const w = watchPage(page);
  await page.goto(BASE);
  await page.getByTestId('consent-accept').click();
  await page.getByTestId('start-calibration').waitFor({ timeout: 60000 });
  // O vídeo falso não tem rosto: deve continuar procurando, sem travar.
  await page.waitForTimeout(1500);
  assert.match(await page.locator('.face-status').textContent(), /Procurando|Rosto/);
  const loaded = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name));
  assert.ok(loaded.some((u) => u.endsWith('face_landmarker.task')), 'modelo não foi carregado do próprio site');
  assert.deepEqual(w.offOrigin, [], 'requisições para fora da origem');
  assert.deepEqual(w.writes, [], 'requisições que enviam dados');
  // Sem GPU no CI; o MediaPipe também escreve mensagens INFO em console.error.
  const real = w.errors.filter((e) => !/WebGL|GPU|gl_context|OpenGL|EGL|^INFO:/i.test(e));
  assert.deepEqual(real, [], 'erros no console');
  await ctx.close();
});

await browser.close();
server.kill();
process.exit(failed ? 1 : 0);
