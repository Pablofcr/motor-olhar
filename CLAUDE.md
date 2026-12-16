# CLAUDE.md — decisões do projeto motor-olhar

Protótipo web, em português (pt-BR), de controle pelo olhar com a câmera frontal.
**Protótipo: não usar em emergências.** Esse aviso fica visível em todas as telas.

## Regras do projeto
- Não implemente funções fora da etapa em andamento. Não crie nem altere arquivos antes da aprovação do plano.
- Textos da interface, comentários e mensagens de teste em pt-BR.
- **Privacidade:** todo vídeo é processado no aparelho. Nunca grave, copie (canvas, `toDataURL`, `MediaRecorder`) ou envie imagens. Só números saem da fonte de câmera.
  - Modelo e WASM são servidos pelo próprio site (`public/mediapipe/`, gerado por `scripts/copy-mediapipe.mjs`); nada de CDN em tempo de execução.
  - A CSP em `index.html` tem `connect-src 'self'`. Não afrouxe.
  - O teste e2e falha se houver requisição para fora da origem ou qualquer método além de GET/HEAD.

## Arquitetura
- `src/engine/` — **motor de olhar reutilizável**. Não importa nada de `src/ui` nem de `src/apps`. API pública em `src/engine/index.ts`.
  - `types.ts` — `EyeFrame` (características numéricas, pose da cabeça, pálpebras), `GazeSource`, `GazeSample`.
  - `sources/camera.ts` — MediaPipe Face Landmarker (modo VIDEO, 1 rosto, blendshapes e matriz facial; GPU com recuo para CPU).
  - `sources/mouse.ts` — modo simulado; o ponteiro produz o mesmo tipo de quadro.
  - `features.ts` — íris no referencial do olho (u, v), abertura das pálpebras, pose da cabeça pela matriz 4×4.
  - `regression.ts` / `calibration.ts` — ridge com padronização (piso de desvio `minStd`, lambda relativo a n). Linear com < 9 alvos distintos; quadrático na íris a partir de 9 (pensado para os acertos do minijogo).
  - `calibrationRun.ts` — sequência de calibração dirigida pelo relógio dos quadros (sem timers), testável.
  - `filter.ts` — One Euro (px, ~30 quadros/s).
  - `engine.ts` — `GazeEngine`: fonte + modelo + filtro; `calibrate()` e `addSamples()`.
- `src/ui/` — telas sem framework (DOM puro, helper `h()`).
- `src/apps/` — (etapas futuras) comunicador e minijogo; consomem só `src/engine`.

## Decisões técnicas
- TypeScript + Vite, sem framework de UI. `base: './'` para funcionar em `/` e em `/motor-olhar/` (GitHub Pages).
- **MediaPipe Face Landmarker** (`@mediapipe/tasks-vision`): biblioteca Apache-2.0; modelos BlazeFace, Face Mesh V2 e Blendshape V2 também Apache-2.0 segundo os model cards → uso comercial permitido, mantendo LICENSE/NOTICE (copiados para `public/mediapipe/`). Os model cards dizem que o modelo "não é destinado a decisões críticas para a vida humana" — reforça o aviso de não uso em emergências. Ver `THIRD_PARTY_NOTICES.md`.
- Modelo fixado: `face_landmarker/float16/1`, conferido por SHA-256 no script de cópia.
- Características da câmera: `[iris_u, iris_v, head_yaw(rad), head_pitch(rad)]`. Quadros com pálpebra < 0,35 são descartados na calibração.
- Calibração: 5 pontos (centro + cantos a 10% da borda), 800 ms de acomodação + 1200 ms de coleta, mínimo 8 quadros válidos, até 3 repetições por ponto.
- Layout prioriza retrato no iPhone. Primeiro usuário é o desenvolvedor: sobreposição de depuração visível por padrão.
- Dwell (etapa 2): 0,5–3 s, padrão 1,5 s.
- HTTPS no iPhone: GitHub Pages (workflow em `.github/workflows/pages.yml`); alternativa `npm run dev:https` na rede local.

## Etapas
1. ✅ Base, aviso, consentimento, calibração de 5 pontos, modo simulado, testes.
2. Comunicador (Sim, Não, Dor, Água), dwell ajustável com progresso, pausa, fala pt-BR.
3. Minijogo de balões; acertos viram amostras de calibração (`GazeEngine.addSamples`).
4. Registro local + CSV (alvo, estimativa, erro, cabeça, pálpebras, movimento do aparelho).
5. Polimento e validação no iPhone.

## Comandos
- `npm install` (o `postinstall` prepara `public/mediapipe/`; precisa de `curl` e rede na primeira vez)
- `npm test` — unitários (Vitest)
- `npm run build` — typecheck + build em `dist/`
- `npm run test:e2e` — fumaça no Chromium do Playwright sobre `dist/` (rode `npm run build` antes)
- `npm run dev` / `npm run dev:https`
