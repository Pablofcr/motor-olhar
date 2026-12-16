# Avisos de terceiros

## MediaPipe Tasks Vision (`@mediapipe/tasks-vision` 1.4.0)
- Licença: Apache License 2.0 — https://www.apache.org/licenses/LICENSE-2.0
- Copyright Google LLC. Os arquivos `LICENSE` e `NOTICE` do pacote são publicados junto com o site em `mediapipe/LICENSE` e `mediapipe/NOTICE`.
- Uso comercial permitido, desde que se mantenham a licença e os avisos, e se indiquem modificações (não modificamos a biblioteca).

## Modelo Face Landmarker (`face_landmarker.task`, float16, versão 1)
Pacote com três modelos; segundo os model cards publicados pelo Google, todos sob **Apache License 2.0**:
- MediaPipe BlazeFace (short range)
- MediaPipe Face Mesh V2
- MediaPipe Blendshape V2

Origem: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`
SHA-256: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`

Limitação declarada nos model cards: os modelos "não são destinados a decisões críticas para a vida humana" (*not intended for human life-critical decisions*). Por isso este protótipo não deve ser usado em emergências.
