// Prepara public/mediapipe/ com o WASM (copiado do node_modules) e o modelo
// face_landmarker.task (baixado uma vez e conferido por SHA-256), para que o
// site sirva tudo sozinho e nunca dependa de CDN em tempo de execução.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = join(root, 'node_modules', '@mediapipe', 'tasks-vision');
const out = join(root, 'public', 'mediapipe');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const MODEL_SHA256 = '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff';

mkdirSync(join(out, 'wasm'), { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  copyFileSync(join(pkg, 'wasm', f), join(out, 'wasm', f));
}
for (const f of ['LICENSE', 'NOTICE']) {
  if (existsSync(join(pkg, f))) copyFileSync(join(pkg, f), join(out, f));
}

const modelPath = join(out, 'face_landmarker.task');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

if (existsSync(modelPath) && sha(modelPath) === MODEL_SHA256) {
  console.log('[mediapipe] modelo já presente');
} else {
  console.log('[mediapipe] baixando face_landmarker.task…');
  const tmp = `${modelPath}.part`;
  // curl respeita HTTPS_PROXY e o certificado do sistema; disponível no CI e em macOS/Linux.
  execFileSync('curl', ['-fsSL', '--retry', '3', '-o', tmp, MODEL_URL], { stdio: 'inherit' });
  if (sha(tmp) !== MODEL_SHA256) throw new Error('[mediapipe] SHA-256 do modelo não confere');
  renameSync(tmp, modelPath);
}
console.log('[mediapipe] pronto em public/mediapipe/');
