# COLORAID — Arquitetura do Projeto

**Referência oficial:** `docs/MASTER.md`  
**Plataforma alvo inicial:** Android (navegadores modernos)  
**Formato:** Aplicativo Web Progressivo (PWA), 100% client-side, sem dependências externas e preparado para futura conversão em APK com Capacitor.

---

## 1. Princípios Arquiteturais

1. **Zero dependências externas:** apenas tecnologias web nativas (HTML5, CSS3, JavaScript puro com ES Modules nativos e Web APIs).
2. **Processamento 100% local:** captura de vídeo, leitura de pixels, conversões cromáticas, identificação nominal, comparação e persistência ocorrem integralmente no dispositivo.
3. **Privacidade por padrão:** nenhuma fotografia, quadro da câmera ou dado do usuário é enviado a servidores externos; sem cadastro obrigatório.
4. **Offline-first (PWA):** recursos estáticos são cacheados via Service Worker (`coloraid-static-v1`), permitindo uso offline após o carregamento inicial.
5. **Acessibilidade como requisito estrutural:** nenhuma informação crítica depende apenas da percepção visual de cor; todas as telas oferecem nome estimado, códigos técnicos, contraste WCAG, foco visível e leitura por voz com botão para interromper.
6. **Modularidade e baixo acoplamento:** lógica de negócio e armazenamento mantidos independentes do DOM para facilitar testes e futura portabilidade em WebView (Capacitor).

---

## 2. Stack Nativa

| Camada | Tecnologia | Uso no ColorAid |
|---|---|---|
| Estrutura | HTML5 | Shell semântico acessível, 7 visualizações e modal de confirmação |
| Estilo | CSS3 | Design tokens (`variables.css`), tema claro/escuro, responsividade Android e `prefers-reduced-motion` |
| Lógica | JavaScript (ES Modules) | Módulos desacoplados sem bundler, framework ou biblioteca externa |
| Mídia | MediaDevices API | Acesso sob demanda à câmera traseira/frontal com tratamento completo de erros |
| Processamento | Canvas API | Extração regional de pixels na câmera e no Color Picker com zoom e orientação EXIF |
| Voz | Web Speech API | Leitura de cores e comparações em `pt-BR` com botão de interrupção e fallback seguro |
| Preferências | LocalStorage | Configurações leves (`theme`, `voiceEnabled`, `reticleSize`, `continuousDetection`) |
| Histórico / Favoritos | IndexedDB | Banco local `ColorAidDB` com índices e backup JSON exportável/importável |
| Offline / Instalação | Service Worker + Web App Manifest | Cache versionado de ativos estáticos e ícones vetoriais SVG |

---

## 3. Organização de Diretórios e Módulos

```text
ColorAid/
├── index.html                  # Shell principal (Início, Câmera, Foto, Histórico, Detalhes, Comparar, Ajustes)
├── manifest.json               # Metadados PWA e ícones vetoriais
├── service-worker.js           # Cache versionado (coloraid-static-v1) e suporte offline
├── css/
│   ├── variables.css           # Tokens globais e temas (claro / escuro)
│   ├── style.css               # Reset, base tipográfica, [hidden], foco e cabeçalho
│   ├── components.css          # Botões, cartões, inputs, badges, switches, abas, modal e toasts
│   ├── home.css                # Tela inicial e cartão de referência
│   ├── camera.css              # Câmera ao vivo, vídeo, mira central e leitura em tempo real
│   ├── picker.css              # Color Picker, canvas, zoom, ajuste fino e pontos da sessão
│   ├── colors.css              # Histórico, favoritos, detalhes da cor, comparação e configurações
│   └── responsive.css          # Mobile-first Android (360px–430px+) e prefers-reduced-motion
├── js/
│   ├── app.js                  # Orquestração da UI e ciclo de vida das telas
│   ├── navigation.js           # Roteador de estado + hash (home, camera, picker, history, details, compare, settings)
│   ├── camera.js               # MediaDevices API, amostragem regional e encerramento automático de tracks
│   ├── image-picker.js         # Carregamento local, orientação EXIF, zoom, mira móvel e amostragem
│   ├── color-converter.js      # Conversões puras RGB, HEX, HSL, HSV, CMYK aprox., XYZ, CIELAB e CIEDE2000
│   ├── color-names.js          # Paleta curada em pt-BR (13 famílias) + classificação perceptual e ambiguidade
│   ├── color-engine.js         # Amostragem por mediana, análise completa (contraste/temperatura) e comparação
│   ├── color-storage.js        # IndexedDB (ColorAidDB), deduplicação, busca e backup JSON validado
│   ├── favorites.js            # Consulta, ordenação e alternância de cores favoritas
│   ├── color-views.js          # Renderizadores seguros de listas, Detalhes da Cor, Comparação e clipboard
│   ├── accessibility.js        # Web Speech API (falar/parar) e anúncios ARIA
│   └── settings.js             # Store de preferências em LocalStorage com fallback em memória
├── assets/
│   └── icons/
│       ├── icon-192.svg        # Ícone PWA 192×192
│       └── icon-512.svg        # Ícone PWA 512×512
├── tests/
│   └── run-tests.mjs           # Suíte de testes automatizados (Node nativo, zero dependências)
└── docs/
    ├── MASTER.md               # Especificação oficial do produto (intacto)
    ├── ARCHITECTURE.md         # Este documento
    ├── ANTIGRAVITY_RULES.md    # Regras operacionais de desenvolvimento
    ├── CHANGELOG.md            # Histórico de entregas
    └── TESTING.md              # Plano e evidências de testes
```

---

## 4. Algoritmo de Identificação de Cores e Estratégia de Amostragem

### 4.1 Amostragem Regional Robusta (`color-engine.js`)
- A câmera (`camera.js`) recorta apenas a pequena região quadrada ao redor do centro (`11×11`, `21×21` ou `35×35` pixels conforme a preferência de mira) em um canvas offscreen dedicado, com intervalo de `220ms` (~4,5 leituras/s), evitando processar o quadro inteiro.
- O Color Picker (`image-picker.js`) preserva um canvas oculto com os pixels originais (limitado a `2048px` no maior lado para proteger memória em Android) e mapeia matematicamente coordenadas com zoom/pan para os pixels originais.
- Sobre a região circular selecionada, o motor calcula a **mediana independente por canal RGB** (ignorando pixels com `alpha < 128`), descartando ruídos e pixels discrepantes sem aplicar filtros ou correções automáticas aos valores originais.
- **Limitação documentada da mediana por canal:** em regiões com cores muito misturadas (como bordas, texturas ou estampas), a mediana independente por canal `(R, G, B)` pode produzir uma combinação RGB que não corresponde literalmente a um único pixel original da amostra.

### 4.2 Identificação Perceptual (`color-converter.js` + `color-names.js`)
1. Os valores RGB amostrados são convertidos para HEX, HSL, HSV, CMYK aproximado e **CIELAB (iluminante D65, padrão IEC 61966-2-1)**.
2. A cor em CIELAB é comparada contra a paleta interna de referência em português brasileiro (122 tonalidades cobrindo as 13 famílias principais) usando **CIEDE2000 (Delta E 2000)** conforme Sharma, Wu & Dalal (2005).
3. O sistema reporta `deltaE`, nível de confiança **heurístico** (`alta` ≤ 4.5, `média` ≤ 10.0, `baixa` > 10.0 — **não representa probabilidade estatística**), flag `approximate` (`ΔE > 4.5`) e flag `ambiguous` (`ΔE > 2.0` e diferença entre 1º e 2º candidato `< 2.2`).
4. **Temperatura cromática:** a classificação quente / fria / neutra é uma aproximação baseada em HSL (`isPhysicalKelvin: false`), **não** temperatura física de cor em Kelvin.
5. **Limitação documentada:** câmeras de celular sofrem influência de iluminação ambiente, exposição automática e balanço de branco; portanto, os valores HEX/RGB refletem os pixels capturados e o nome é sempre apresentado como estimativa perceptual. Na paleta interna, `Branco (#FFFFFF)` e `Branco neve (#FAFAFA)` possuem proximidade conhecida (`ΔE 2000 = 1.00`).

---

## 5. Estrutura do IndexedDB (`ColorAidDB`)

- **Banco:** `ColorAidDB` (versão `1`)
- **Object Store:** `samples` (`keyPath: 'id'`)
- **Índices:** `createdAt`, `hex`, `category`, `favorite`, `source`
- **Campos de cada amostra:** `id`, `hex`, `rgb`, `hsl`, `hsv`, `cmyk`, `name`, `category`, `description`, `deltaE`, `approximate`, `ambiguous`, `alternativeName`, `source`, `favorite`, `createdAt`.
- **Backup JSON:** esquema versionado (`app: 'ColorAid'`, `schemaVersion: 1`, `samples: [...]`) com validação estrita na importação e confirmação explícita do usuário entre **Mesclar (sem sobrescrever)** ou **Substituir tudo**.

---

## 6. Segurança, Desempenho Android e Preparação para Capacitor

- **Contexto seguro:** `MediaDevices API` e `Service Worker` exigem `HTTPS` ou `localhost`; erro tratado com mensagem clara caso o contexto seja inseguro.
- **Liberação automática da câmera:** `MediaStream` encerrado imediatamente ao trocar de aba (`applyRouteToUI`) e ao ocultar a aplicação (`visibilitychange`).
- **Preparação para Capacitor (sem instalação nesta etapa):**
  - Caminhos 100% relativos (`./css/...`, `./js/...`, `./manifest.json`).
  - Navegação por estado interno e hash (`#rota`), sem `history.pushState` absoluto.
  - Módulos de domínio independentes do DOM com fallback seguro para `localStorage`, `indexedDB` e `speechSynthesis`.
  - Suporte a `viewport-fit=cover` e `env(safe-area-inset-*)`.
  - Registro do Service Worker restrito a protocolos `http:` e `https:`.
