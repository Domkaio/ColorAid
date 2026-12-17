# Changelog — ColorAid

Todas as mudanças relevantes do projeto serão documentadas neste arquivo.

## [Não lançado]

### UX/UI V4 — Zoom 10x e Simplificação dos Controles
- **Zoom máximo ampliado para 10x (`js/image-picker.js`, `index.html`, `js/app.js`):** aumentada a constante exportada `MAX_ZOOM` e o controle deslizante `#picker-zoom-range` de `5x` para `10x`, com preservação proporcional do deslocamento (`panX`/`panY`) ao variar o zoom, sincronização exata de dimensões entre `render()` e `selectAtViewportPoint()`, bloqueio de seleção de texto durante arraste no canvas e desabilitação dos botões `-`/`+` nos limites (`1.0x` e `10.0x`).
- **Aba Câmera — "Enviar para Foto" unificado (`index.html`, `js/app.js`, `css/camera.css`):** substituído o botão `"Ler agora"` (`#btn-camera-capture`) pelo botão único `"Enviar para Foto"` (`#btn-camera-send-to-picker`), removido o botão flutuante duplicado sobre o viewport, reutilizando a transferência em memória do frame congelado com proteção contra acionamento sem imagem congelada.
- **Aba Foto — Remoção completa de "Mover foto" (`index.html`, `css/picker.css`, `js/app.js`):** removidos o botão `#btn-picker-pan-mode`, a pílula `#picker-mode-pill` e os estados exclusivos desse modo; a movimentação ocorre diretamente pelo arraste com 1 dedo quando ampliada (`zoom > 1`), preservando pinça com 2 dedos e toque direto para amostragem em qualquer zoom.
- **PWA e testes (`service-worker.js`, `tests/run-tests.mjs`):** atualizado `CACHE_VERSION` para `coloraid-static-v8` e ampliados os testes unitários de mapeamento de coordenadas ida e volta em `1x`, `2x`, `5x` e `10x` com deslocamento (`pan`).

### UX/UI V3 — Estabilidade, Câmera Congelada, Gestos na Foto e Histórico Compacto
- **Identificação estável (`js/color-engine.js`, `js/app.js`, `css/camera.css`):** adicionada função pura `formatFamilyAndTone(hsl, category)` para exibir apenas `Família · Tom` (ex.: `Vermelho · Vivo`, `Azul · Escuro`) + `#HEX · RGB(...)` em cartão de leitura de altura fixa (`76px`) com amostra fixa (`52×52`) e truncamento em 1 linha, eliminando oscilações verticais que deslocavam botões durante a amostragem.
- **Câmera congelada e envio direto para Foto (`js/camera.js`, `js/image-picker.js`, `index.html`, `js/app.js`, `css/camera.css`):** capturado frame estático em `<canvas id="camera-freeze-canvas">` ao congelar e adicionado botão discreto `#btn-camera-send-to-picker` que transfere o frame diretamente em memória (`loadFromCanvas`) para a aba Foto sem precisar salvar na galeria; removidos textos redundantes (`"Pronta para iniciar"`, `"Mira central (Média)"`, `"Processamento local"`).
- **Aba Foto fixa e gestos de zoom (`index.html`, `css/picker.css`, `js/app.js`):** estruturada área fixa `.picker-pinned` com controles roláveis `.picker-controls-scroll` no mobile (`body.picker-has-image`), implementado zoom por pinça com 2 dedos (`1.0x–5.0x`) e pan com 1 dedo quando ampliado (`zoom > 1`), removidos textos explicativos permanentes e substituído o toast próximo aos botões inferiores por pílula discreta `#picker-mode-pill` sobre a própria imagem.
- **Histórico compacto (`js/color-views.js`, `css/colors.css`):** cartões compactos em linha única no mobile (`70.6px–82.6px` de altura) exibindo amostra (`44×44`), `Família · Tom`, `#HEX`, origem + data/hora compactas (`Foto · DD/MM, HH:MM`) e ações por ícone (favoritar, comparar, excluir), preservando acesso completo à tela de Detalhes.
- **PWA e testes (`service-worker.js`, `tests/run-tests.mjs`):** atualizado `CACHE_VERSION` para `coloraid-static-v7` e ampliada a suíte automatizada para `19/19` testes passando.

### Segunda Rodada de UX/UI Mobile
- **Câmera fixa durante rolagem (`index.html`, `css/camera.css`):** separada a área fixa (`.camera-pinned` com viewport `clamp(180px, 32dvh, 270px)` e cartão de leitura) da área rolável independente de controles (`.camera-controls-scroll`), mantendo a câmera visível ao rolar e respeitando a navegação inferior.
- **Cabeçalho compacto nas telas internas (`css/style.css`, `js/app.js`):** mantida a marca completa na Home (`60px`) e reduzido o header para `50px` nas telas internas com título da seção integrado, eliminando repetição de `<h1>` gigante.
- **Color Picker e movimento contínuo da mira (`index.html`, `css/picker.css`, `js/image-picker.js`, `js/app.js`):** equilibrados os botões iniciais "Tirar fotografia" e "Escolher da galeria" (`width: 100%`, `>= 54px`), padronizados ícones SVG de zoom/setas e implementado movimento contínuo ao pressionar e segurar as setas de ajuste fino (toque, mouse e teclado).
- **Home e navegação inferior (`index.html`, `css/components.css`, `service-worker.js`):** removido o selo `"100% local e privado"`, refinada a pílula ativa da barra inferior para larguras a partir de `320px` e atualizado `CACHE_VERSION` para `coloraid-static-v6`.

### Refinamento visual completo (Claude)
- Novo visual nos 8 arquivos CSS: Home com anel cromático e atalhos 2×2, câmera com área maior e mira centralizada, ações primárias em destaque, navegação inferior com indicador em pílula.
- Ícones nos botões, alvos de toque de 48px, remoção de `backdrop-filter` (desempenho), textos da Home mais curtos.
- Cache do Service Worker atualizado para `coloraid-static-v3`. Nenhum algoritmo, armazenamento ou módulo JS foi alterado.

### Regressão Final e Sincronização de Cache PWA
- **Service Worker (`service-worker.js`):** incrementado `CACHE_VERSION` para `coloraid-static-v2` e alterada a estratégia de ativos estáticos da mesma origem para `network-first` com atualização de cache e fallback offline (`503` se ausente), eliminando descompasso de versão entre `index.html` e módulos JS/CSS após atualizações.

### Auditoria Técnica e Hardening dos Módulos Restantes
- **Persistência atômica e resiliente (`js/color-storage.js`):** implementadas operações em lote atômicas (`replaceAll`, `putMany`) em transação única no IndexedDB, tratamento de `onblocked`, `onversionchange`, `QuotaExceededError`, limite `MAX_BACKUP_SAMPLES = 5000`, deduplicação de IDs em backups e fallback real para memória em falhas de abertura.
- **Câmera ao Vivo (`js/camera.js`):** adicionado controle de geração (`startToken`) contra race conditions em `start()`/`stop()`/`switchCamera()`, espera segura por `loadedmetadata`, cancelamento de timer inicial e encerramento limpo em `track.ended` e `pagehide`.
- **Color Picker (`js/image-picker.js`, `index.html`, `js/app.js`):** adicionado controle "Mover foto" (pan) quando `zoom > 1`, validação de arquivos vazios e extensão sem MIME, `try/finally` na liberação de `ImageBitmap` e desabilitação de botões ao remover fotografia.
- **Navegação, Modal A11y e Service Worker (`js/navigation.js`, `js/app.js`, `service-worker.js`):** adicionada pilha de histórico (`goBack()`), trap de teclado (`Tab`/`Shift+Tab`) e retorno de foco no modal de confirmação, proteção contra concorrência em `refreshHistoryAndCounts`, `try/catch` em todas as chamadas de armazenamento e resposta offline segura (`503`) no Service Worker.

### Validação Completa CIEDE2000 (34 Pares Oficiais)
- **Suíte CIEDE2000 (`tests/run-tests.mjs`):** adicionados os 18 pares restantes da Tabela 1 de Sharma, Wu & Dalal (2005) (pares 8–16, 19–20, 23–24 e 27–31), completando os **34/34 pares oficiais** validados individualmente com tolerância `±0.0005` (erro máximo `4.950e-5`) e simetria `±1e-12` (erro máximo `0.000e+0`), mantendo intacta a implementação de `deltaE2000` em `js/color-converter.js`.
- **Documentação (`docs/TESTING.md`, `docs/CHANGELOG.md`):** registrados fonte de referência, quantidade total de pares, tolerâncias e resultados da execução.

### Refinamentos do Motor Cromático (Pós-Auditoria Técnica)
- **Validação estrita de entradas (`js/color-converter.js`):** `validateRgb` agora rejeita `null`, `undefined`, strings vazias/em branco, booleanos e arrays (evitando coerções silenciosas), preservando o arredondamento de decimais válidos; adicionadas validações explícitas em `xyzToLab` e `deltaE2000`.
- **Paleta e limiares heurísticos (`js/color-names.js`):** exportada constante `HEURISTIC_THRESHOLDS` documentando que os níveis de confiança são heurísticos (não probabilidades estatísticas); adicionadas 5 referências para cobrir lacunas identificadas em grade RGB 216 (`Verde-amarelado`, `Verde oliva escuro`, `Verde petróleo escuro`, `Azul noturno`, `Magenta escuro`) sem remover nem renomear cores existentes.
- **Amostragem e temperatura (`js/color-engine.js`, `js/color-views.js`):** adicionada validação de inteiros positivos e comprimento mínimo de buffer em `sampleRegionFromImageData`, documentada a limitação da mediana por canal em regiões misturadas, e explicitado na UI e na API (`isPhysicalKelvin: false`) que a temperatura é classificação cromática aproximada por HSL e não Kelvin.
- **Testes ampliados (`tests/run-tests.mjs`):** expandidos para 16 suítes incluindo 16 pares oficiais de Sharma, Wu & Dalal (2005) (croma zero, transição 0°/360° e grandes diferenças de luminosidade, tolerância `±0.0005`), validação estrita e casos extremos de amostragem.

### MVP Completo (Fases 2, 3, 4, 5 e 6 — Núcleo)
- **Motor Cromático (`js/color-converter.js`, `js/color-names.js`, `js/color-engine.js`):**
  - Implementadas conversões puras e validadas entre RGB, HEX, HSL, HSV/HSB, CMYK aproximado, CIE XYZ (D65) e CIELAB (D65).
  - Implementada distância perceptual **CIEDE2000 (Delta E 2000)** validada contra pares oficiais de Sharma, Wu & Dalal (2005).
  - Construída paleta interna curada em português brasileiro cobrindo 13 famílias cromáticas (vermelhos, laranjas, amarelos, verdes, cianos, azuis, violetas, roxos, rosas, marrons, brancos, cinzas e pretos), com sinalização transparente de aproximação e ambiguidade.
  - Implementada amostragem regional robusta por **mediana** de pixels, cálculo de luminância relativa, razão de contraste WCAG 2.1, temperatura aproximada e comparação completa entre cores.
- **Câmera ao Vivo (`js/camera.js`):**
  - Implementada captura local via `MediaDevices API` (priorizando câmera traseira) com mira central redimensionável, leitura contínua ou sob demanda, congelamento/retomada, troca de câmera, salvamento, leitura por voz e encerramento automático ao sair da tela ou minimizar o app.
  - Tratamento claro de erros de permissão, contexto inseguro, câmera ocupada, indisponível ou navegador incompatível.
- **Fotografia / Color Picker (`js/image-picker.js`):**
  - Implementado carregamento local por câmera ou galeria com respeito à orientação EXIF (`createImageBitmap`), limite seguro de memória (`2048px`), zoom (`1x`–`5x`), mira móvel por toque/arraste e botões de ajuste fino, fixação de pontos da sessão e comparação rápida.
- **Detalhes, Comparação, Histórico e Favoritos (`js/color-storage.js`, `js/favorites.js`, `js/color-views.js`):**
  - Implementada persistência local em **IndexedDB (`ColorAidDB`)** com índices, deduplicação de toque duplo, busca por nome/HEX, filtro por tonalidade, ordenação de favoritos e modal acessível de confirmação para operações destrutivas.
  - Implementada exportação e importação de **backup JSON** com validação estrita e escolha explícita entre mesclar ou substituir.
  - Implementadas as telas de **Detalhes da Cor** (com cópia de cada formato + copiar tudo + leitura por voz + parar voz) e **Comparar Cores** (ΔE 2000, contraste WCAG e inversão A↔B).
- **PWA e Offline (`service-worker.js`, `manifest.json`, `assets/icons/`):**
  - Adicionados ícones vetoriais locais (`icon-192.svg`, `icon-512.svg`) e estratégia de cache offline-first versionada (`coloraid-static-v1`).
- **Testes Automatizados (`tests/run-tests.mjs`):**
  - Criada suíte com 15 testes automatizados sem dependências externas cobrindo conversões, CIEDE2000, nomes, mediana, coordenadas do picker, armazenamento, favoritos, backup, configurações, roteador e acessibilidade.

### Fase 1 — Fundação
- Definida identidade visual inicial (modos claro e escuro), tela inicial, navegação modular, configurações básicas em LocalStorage, acessibilidade base e preparação estrutural para Capacitor.
