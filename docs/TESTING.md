# Plano e Registro de Testes — ColorAid

**Referência:** Seção 12 de `docs/MASTER.md`

Cada funcionalidade deverá ser validada antes de avançar para a próxima etapa.

---

## 1. Checklist de Testes Técnicos

- [x] Estrutura modular e sintaxe de todos os módulos JS, Service Worker e manifest.json
- [x] Conversões de cores (RGB, HEX, HSL, HSV, CMYK aproximado, XYZ, CIELAB) e validação de entradas
- [x] Distância perceptual CIEDE2000 (Delta E 2000) validada contra todos os 34 pares oficiais da Tabela 1 de Sharma, Wu & Dalal (2005)
- [x] Precisão dos cálculos de cor representativa (mediana descartando outliers de ruído)
- [x] Identificação nominal em pt-BR, determinismo e sinalização de aproximação/ambiguidade
- [x] Mapeamento de coordenadas do Color Picker com zoom e orientação vertical/horizontal
- [x] Armazenamento e recuperação de dados (LocalStorage + IndexedDB `ColorAidDB` persistindo após reload)
- [x] Favoritos, busca por nome/HEX, filtro por tonalidade, comparação e exclusão com confirmação
- [x] Exportação e importação de backup JSON com validação e proteção contra sobrescrita silenciosa
- [x] Service Worker (`coloraid-static-v1`), `manifest.json` e ícones SVG servidos corretamente (HTTP 200)
- [x] Navegação, modo claro/escuro e responsividade mobile em viewport Android (`390×844`) sem erros de console
- [ ] Captura real de vídeo com câmera traseira em aparelho Android físico (requer hardware + HTTPS)
- [ ] Teste de desempenho prolongado, consumo de bateria e instalação PWA em aparelho Android físico

---

## 2. Checklist de Testes de Usabilidade e Acessibilidade

- [x] Contraste adequado nos modos claro e escuro e independência de percepção cromática na UI
- [x] Alvos de toque grandes (≥ 48px), foco visível, modal acessível (`role="dialog"`) e regiões `aria-live`
- [ ] Validação real com pessoas daltônicas (protanopia, deuteranopia, tritanopia) em cenários do cotidiano
- [ ] Validação da síntese de voz `pt-BR` e TalkBack em aparelho Android físico

---

## 3. Histórico de Execuções

### Validação UX/UI V4 — Zoom 10x e Simplificação dos Controles (2026-12-17)
- **Suíte automatizada (`node tests/run-tests.mjs`):** **19/19 PASSOU** (incluindo 34/34 pares Sharma 2005 e mapeamento exato de coordenadas ida e volta em `1x`, `2x`, `5x` e `10x` com `panX`/`panY`) + `node --check` em todos os módulos JS e `service-worker.js` **PASSOU**.
- **Validação no navegador (`http://127.0.0.1:4173/ColorAid/`):**
  - **Viewports testadas:** `320×720`, `360×800`, `390×844`, `430×932` e desktop `1280×800` — **0 erros de console**, **0 falhas HTTP** (`21/21` HTTP 200) e **0 overflow horizontal**.
  - **Câmera:** `#btn-camera-capture` / `"Ler agora"` removidos (`count: 0`); botão único `#btn-camera-send-to-picker` (`"Enviar para Foto"`) presente em `.camera-controls`, desabilitado quando não há frame congelado, sem navegação inválida; câmera fixa preservada durante rolagem.
  - **Foto:** `#btn-picker-pan-mode`, `#picker-mode-pill` e textos `"Mover foto"` / `"Movendo foto"` ausentes (`count: 0`); slider com `max="10"` e botões `-`/`+` desabilitados nos limites (`1.0x` e `10.0x`).
  - **Zoom 1x/2x/5x/10x e arraste + amostragem:** em `5.0x`, arraste único `-150px, -150px` + toque no centro leu exatamente `#1E3A8A · RGB(30, 58, 138)` (`Azul · Escuro`); arraste inverso `+300px, +300px` + toque no centro leu exatamente `#DC2626 · RGB(220, 38, 38)` (`Vermelho · Vivo`); em `10.0x`, leitura e clamp validados; reset para `1.0x` retornou ao enquadramento original (`#FACC15` no quadrante inferior esquerdo).
- **Pendente de validação em Android físico:** gesto físico de pinça com 2 dedos até `10x` em tela touch, congelamento de câmera traseira real com transferência via `"Enviar para Foto"` e leitura com TalkBack.

### Validação UX/UI V3 — Estabilidade, Câmera, Foto e Histórico (2026-12-17)
- **Suíte automatizada (`node tests/run-tests.mjs`):** **19/19 PASSOU** (incluindo 34/34 pares oficiais Sharma, Wu & Dalal 2005 e nova suíte para `formatFamilyAndTone` / `analyzeColor().shortLabel`) + `node --check` em todos os módulos JS e `service-worker.js` **PASSOU**.
- **Viewports testadas no navegador (`http://127.0.0.1:4173/ColorAid/`):** `320×720`, `360×800`, `390×844`, `430×932` e desktop `1280×800` — **0 erros de console**, **0 falhas de rede** (`21/21` HTTP 200) e **0 overflow horizontal**.
- **Câmera fixa e textos removidos:** `#camera-viewport` permaneceu fixo durante rolagem de `.camera-controls-scroll` nos viewports mobile; `#camera-readout` manteve altura constante de `76px`; textos removidos (`"Pronta para iniciar"`, `"Mira central (Média)"`, `"Processamento local"`) ausentes.
- **Foto fixa, 0px de oscilação e pílula de pan:** após upload de imagem `240×240 px`, `.picker-pinned` permaneceu fixo ao rolar controles; cliques nos 4 quadrantes alternaram `Família · Tom` (`Vermelho · Vivo`, `Verde · Vivo`, `Amarelo · Vivo`, `Azul · Escuro`) mantendo altura do readout fixa em `76px` e `#btn-picker-save` imóvel em `y=564px` (`0px` de drift); ao ativar `Mover foto` em `2.0x`, `#picker-mode-pill` apareceu sobre a imagem (sem toast próximo aos botões inferiores) e desapareceu ao sair do modo.
- **Histórico compacto:** bug de sobreposição de grade 2-colunas detectado na primeira passagem em `css/colors.css` e corrigido; na revalidação, cartões `.sample-item--compact` mediram `70.59px` de altura em `390×844`, `430×932` e `1280×800`, e `82.59px` em `320×720` e `360×800`, com 0 sobreposições e favoritos/detalhes/tema escuro funcionais.
- **Pendente de validação em Android físico:** congelamento de frame com câmera traseira real, transferência de frame real para a aba Foto, gesto físico de pinça com 2 dedos em tela touch e leitura com TalkBack.

### Validação Mobile UX v2 (2026-12-17)
- **Viewports testadas no navegador (`http://127.0.0.1:4173/ColorAid/`):** `320×720`, `360×800`, `390×844` e `430×932` — **0 overflow horizontal**, **0 erros de console** e **0 falhas de rede** (`21/21` HTTP 200).
- **Câmera fixa durante rolagem:** `#camera-viewport` permaneceu fixo em `y=92` nas 3 larguras testadas (`320×720`, `360×800`, `390×844`) enquanto `.camera-controls-scroll` rolou até o último elemento com folga acima da navegação inferior.
- **Header compacto:** `60px` na Home vs `50px` nas telas internas sem repetição de título gigante.
- **Color Picker e movimento contínuo:** botões iniciais medidos com largura igual (`318×56px` e `318×54px` em `390px`); segurar setas esquerda/cima por `600ms` (inclusive soltando fora do botão) moveu continuamente a mira entre quadrantes (`#FF8000 → #008000 → #FF0000`) e interrompeu imediatamente ao soltar.
- **Suíte automatizada (`node tests/run-tests.mjs`):** **18/18 PASSOU** (34/34 pares Sharma 2005) + `node --check` **PASSOU**.

### Regressão Final Multi-Viewport e Pré-Refinamento Visual (2026-12-17)
- **Viewports verificadas no navegador (`http://127.0.0.1:4173`):** `360×800`, `390×844`, `430×932` (mobile Android) e `1280×800` (desktop) — zero overflow horizontal, zero elementos cortados ou sobrepostos, **0 erros de console** e **0 falhas de rede** (44/44 requisições HTTP 200).
- **Bug de produção encontrado e corrigido:** `service-worker.js` servia ativos JS em `cache-first` (`coloraid-static-v1`) enquanto `index.html` era `network-first`, causando dessincronização entre HTML novo e JS antigo em cache após atualizações. Corrigido para `coloraid-static-v2` com estratégia `network-first` + fallback offline para todos os ativos da mesma origem.
- **Fluxos validados no navegador (pós-correção):**
  - Salvar cor (`#8A7BC8`), abrir Detalhes, favoritar/desfavoritar, excluir com modal acessível (`Escape` + foco + confirmação) e atualização sincronizada de Histórico e Favoritos.
  - Navegação `← Voltar` sem loops (`#history → #details → #compare → #details → #history`).
  - Importação de backup JSON em `merge`, `replace` e rejeição segura de JSON inválido preservando registros existentes.
  - Color Picker com imagem PNG real (`200×160` 4 quadrantes): zoom `2.0x`, botão `Mover foto` (pan), seleção de ponto (`Vermelho #FF0000`, `ΔE 0`), salvamento e desabilitação imediata dos botões ao remover fotografia.
  - Persistência de tema (`Modo escuro`) e tamanho da mira (`Grande`) após reload, restauração de padrões e limpeza do histórico.
- **Suíte automatizada (`node tests/run-tests.mjs`):** **18/18 testes passaram** (incluindo 34/34 pares oficiais Sharma 2005).
- **Sintaxe (`node --check`):** 12/12 módulos `js/*.js` + `service-worker.js` — **PASSOU**.

### Auditoria Técnica Completa dos Módulos Restantes (2026-12-17)
- **Módulos auditados:** `camera.js`, `image-picker.js`, `color-storage.js`, `favorites.js`, `navigation.js`, `app.js`, `accessibility.js`, `settings.js`, `color-views.js`, `index.html`, `service-worker.js`.
- **Correções aplicadas e validadas:**
  - **CRÍTICO (`color-storage.js`):** `importBackup` em modo `replace` e `merge` passou a usar transações únicas atômicas (`replaceAll` / `putMany`), evitando perda de dados em falhas parciais ou `QuotaExceededError`.
  - **ALTO (`camera.js`):** token de geração (`startToken`) contra race conditions entre `start()`, `stop()` e `switchCamera()`, espera por `loadedmetadata` e tratamento de `track.onended` + `pagehide`.
  - **ALTO (`image-picker.js` + `app.js`):** habilitado modo "Mover foto" (pan) quando `zoom > 1`, limpeza segura de `ImageBitmap` (`try/finally`) e desabilitação de botões ao remover fotografia.
  - **ALTO (`color-storage.js`):** tratamento de `onblocked`, `onversionchange`, reset de `dbPromise`, limite `MAX_BACKUP_SAMPLES = 5000`, deduplicação interna de backup e fallback real para memória se `indexedDB.open()` falhar.
  - **ALTO (`app.js`):** tratamento `try/catch` em todas as chamadas assíncronas de persistência e sequência contra concorrência (`historyRefreshSeq`) em `refreshHistoryAndCounts`.
  - **MÉDIO (`app.js`, `navigation.js`, `service-worker.js`):** trap de foco (`Tab`/`Shift+Tab`) + retorno de foco + clique no backdrop no modal; pilha `goBack()` sem loop entre `details` e `compare`; registro do Service Worker em `readyState === 'complete'` e resposta `503` válida quando recurso offline não está no cache.
- **Suíte automatizada (`node tests/run-tests.mjs`):** **18/18 testes passaram** (incluindo 34/34 pares oficiais Sharma 2005).
- **Verificação de sintaxe (`node --check`):** todos os 12 módulos em `js/*.js` e `service-worker.js` — **PASSOU (`ALL_SYNTAX_OK`)**.

### Validação Completa CIEDE2000 — 34 Pares Oficiais (2026-12-17)
- **Fonte de referência:** Sharma, G., Wu, W. & Dalal, E. N. (2005). *The CIEDE2000 Color-Difference Formula: Implementation Notes, Supplementary Test Data, and Mathematical Observations*. Color Research & Application, 30(1), 21–30 — Tabela 1 (pares 1 a 34).
- **Quantidade de pares oficiais validados:** **34/34** executados individualmente em `tests/run-tests.mjs` (adicionados os 18 pares restantes: 8, 9, 10, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 27, 28, 29, 30 e 31).
- **Tolerâncias utilizadas:**
  - Diferença em relação ao ΔE00 oficial publicado: `±0.0005` (erro máximo observado: `4.950e-5`, dentro do arredondamento da 4ª casa decimal da tabela original).
  - Simetria `ΔE00(A, B) == ΔE00(B, A)`: `±1e-12` (erro máximo observado: `0.000e+0`).
- **Suíte automatizada completa (`node tests/run-tests.mjs`):** **16/16 testes passaram** (incluindo casos extremos de croma zero, croma próximo de zero, transição 0°/360°, diferenças de luminosidade, validação estrita e amostragem).
- **Verificação de sintaxe (`node --check`):** todos os 12 arquivos em `js/*.js` e `service-worker.js` — **PASSOU (`ALL_SYNTAX_OK`)**.

### Regressão Pós-Auditoria do Motor Cromático (2026-12-17)
- **Suíte automatizada (`node tests/run-tests.mjs`):** **16/16 testes passaram**
  - Validação estrita de `validateRgb` (rejeição de `null`, `undefined`, `''`, `'   '`, booleanos, arrays, `NaN`, `Infinity`; preservação e arredondamento de decimais) e validação explícita em `xyzToLab` e `deltaE2000`.
  - **CIEDE2000 ampliado (Sharma, Wu & Dalal, 2005):** 16 pares oficiais da Tabela 1 (Pares 1–7, 17–18, 21–22, 25–26, 32–34) validados com tolerância documentada de `±0.0005` e simetria `±1e-12`, cobrindo croma zero/próximo de zero, transição de matiz 0°/360° e diferenças de luminosidade.
  - **Amostragem extrema (`sampleRegionFromImageData`):** 1 pixel (`1×1`), transparência parcial (`alpha < 128`) e total, região com cores misturadas (RGB composto pela mediana por canal), dimensões inválidas (`0`, negativas, decimais, `NaN`) e buffer incompleto.
  - Cobertura de lacuna na paleta (`#000066` classificado na família `Azul`), limiares heurísticos (`HEURISTIC_THRESHOLDS`) e `temperature.isPhysicalKelvin === false`.
- **Validação de sintaxe (`node --check`):** todos os 12 módulos em `js/*.js` e `service-worker.js` — **PASSOU**.

### Auditoria Completa do MVP (2026-12-17)
- **Suíte automatizada (`node tests/run-tests.mjs`):** **15/15 testes passaram**
  - RGB ↔ HEX (incluindo shorthand e erros de validação)
  - RGB ↔ HSL, RGB ↔ HSV, RGB → CMYK aproximado
  - sRGB → CIELAB D65 (tolerância ±0.15)
  - CIEDE2000 contra pares oficiais 1, 2 e 4 de Sharma et al. (2005) (tolerância ±0.001)
  - Luminância relativa e contraste WCAG 2.1 (preto/branco = 21:1)
  - Paleta de 13 famílias em pt-BR, determinismo, primárias, secundárias, claros, escuros e neutros
  - Amostragem por mediana descartando pixels de ruído extremo
  - Análise completa e comparação entre cores
  - Validação de arquivo e mapeamento de coordenadas do Color Picker (vertical, horizontal e zoom 2×)
  - Armazenamento local, deduplicação, busca, favoritos, backup JSON (merge/replace/rejeição de inválidos)
  - Settings, Router (`home`, `camera`, `picker`, `history`, `details`, `compare`, `settings`) e Accessibility
- **Validação de sintaxe:** todos os 12 arquivos em `js/*.js`, `service-worker.js` e `manifest.json` — **PASSOU**.
- **Auditoria visual, funcional, rede e console no navegador (`390×844`):**
  - **Console:** 0 erros JavaScript / exceções não capturadas.
  - **Rede:** 42/42 requisições HTTP 200 OK + verificação explícita HTTP 200 para `/manifest.json`, `/assets/icons/icon-192.svg`, `/assets/icons/icon-512.svg` e `/service-worker.js`.
  - **Telas auditadas:** Início, Detalhes da Cor (`#8A7BC8`), Histórico & Favoritos (incluindo persistência em IndexedDB após reload e busca por HEX), Comparar Cores (ΔE 2000, contraste WCAG e inversão A↔B), Câmera ao Vivo (layout e troca de tamanho de mira), Fotografia / Color Picker, Ajustes (Modo Claro e Modo Escuro) e Modal de confirmação de limpeza do histórico.
  - **Layout:** zero overflow horizontal, sem elementos cortados ou sobrepostos em ambos os temas.
- **Limitações não testáveis no ambiente headless:** acesso real à câmera traseira física, seleção nativa de foto da galeria Android e reprodução de áudio física da Web Speech API (código implementado com tratamento de erros e pronto para validação em aparelho real).

### Fase 1 — Fundação (2026-12-17)
- Validação inicial de estrutura, navegação, temas, configurações e correção da regra global `[hidden] { display: none !important; }`.
