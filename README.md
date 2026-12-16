# motor-olhar

Protótipo web de controle pelo olhar, em português, usando a câmera frontal.

> ⚠️ **Protótipo de teste. Não use em emergências.**

Todo o vídeo é processado no próprio aparelho (MediaPipe Face Landmarker em WebAssembly). Nenhuma imagem é gravada nem enviada.

## Estado atual (etapa 1)
- Aviso fixo, tela de consentimento.
- Calibração de 5 pontos, com erro médio e tela de teste.
- Modo simulado com mouse ou dedo, para testar sem câmera.
- Sobreposição de depuração (ponto estimado, quadros/s, pose da cabeça, pálpebras).

## Rodar no computador
```bash
npm install        # também prepara public/mediapipe/ (WASM + modelo)
npm run dev        # http://localhost:5173
npm test           # testes unitários
npm run build && npm run test:e2e   # teste de fumaça no navegador
```

## Abrir no iPhone por HTTPS
O Safari só libera a câmera em páginas HTTPS.

### Opção 1 — GitHub Pages (recomendada)
1. O repositório é privado: Pages em repositório privado exige plano GitHub pago (Pro/Team). Sem isso, torne o repositório público.
2. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. O workflow `.github/workflows/pages.yml` publica a cada push em `main` e no branch de desenvolvimento. Para o branch de desenvolvimento ser aceito, em **Settings → Environments → github-pages → Deployment branches** adicione `claude/awesome-einstein-rzp9bk` (ou faça merge em `main`). Também dá para rodar manualmente em **Actions → Deploy no GitHub Pages → Run workflow**.
4. No iPhone, abra no Safari: `https://pablofcr.github.io/motor-olhar/`
5. Toque em **Aceito usar a câmera** e permita o acesso. Se recusar por engano: **Ajustes → Apps → Safari → Câmera** (ou "aA" na barra de endereço → Ajustes do Site).

### Opção 2 — rede local (desenvolvimento)
1. Computador e iPhone na mesma Wi-Fi.
2. `npm run dev:https` — mostra um endereço como `https://192.168.0.10:5173`.
3. Abra no Safari do iPhone, toque em **Mostrar Detalhes → visitar este site** para aceitar o certificado autoassinado.

### Dicas de uso
- Aparelho em pé (retrato), à altura dos olhos, a 30–40 cm, com luz no rosto.
- Mantenha a cabeça parada durante a calibração; refaça se mudar de posição.

## Licenças
Ver `THIRD_PARTY_NOTICES.md`. Decisões do projeto em `CLAUDE.md`.
