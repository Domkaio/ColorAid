# COLORAID — Regras de Desenvolvimento (Antigravity)

Este documento define as diretrizes operacionais obrigatórias para o desenvolvimento assistido pelo Antigravity no projeto ColorAid, em estrita conformidade com `docs/MASTER.md`.

---

## 1. Fonte da Verdade

- `docs/MASTER.md` é a especificação oficial do produto.
- **Nunca modificar `docs/MASTER.md`** sem solicitação e aprovação explícita do Fundador (Dom).
- Qualquer decisão técnica deve respeitar `docs/MASTER.md` e `docs/ARCHITECTURE.md`.

---

## 2. Restrições Tecnológicas Obrigatórias

- **Não instalar dependências** (sem `npm`, `pnpm`, `yarn`, pacotes ou bibliotecas de terceiros).
- **Não utilizar frameworks** (sem React, Vue, Angular, Svelte, Tailwind, Bootstrap, etc.).
- **Não utilizar Node.js como dependência do aplicativo** nem introduzir bundlers/compiladores sem necessidade técnica comprovada e aprovação explícita do Fundador.
- **Não utilizar bibliotecas externas** de UI ou de processamento de imagens, nem CDNs externas.
- **Não utilizar APIs externas, APIs pagas ou banco de dados remoto.**
- Utilizar exclusivamente tecnologias web nativas: HTML5, CSS3, JavaScript puro (ES Modules), Canvas API, MediaDevices API, Web Speech API, LocalStorage, IndexedDB, Service Worker e Web App Manifest.

---

## 3. Fluxo de Trabalho e Etapas

1. **Seguir as fases do projeto** definidas na Seção 11 de `docs/MASTER.md`.
2. **Não antecipar funcionalidades** fora do escopo aprovado para a etapa atual.
3. **Não entregar funcionalidades incompletas** simulando que estão prontas.
4. **Não alterar funcionalidades existentes** sem compreender suas dependências e impactos.
5. **Testar cada etapa antes de avançar** para a próxima, registrando evidências em `docs/TESTING.md` e entregas relevantes em `docs/CHANGELOG.md`.
6. **Aguardar aprovação do Fundador** entre marcos importantes e mudanças arquiteturais.

---

## 4. Qualidade, Modularidade e Padrões de Código

- Manter separação estrita de responsabilidades por arquivo (CSS por contexto, JS por domínio).
- Escrever funções puras e determinísticas no motor de cores (`color-engine.js`, `color-converter.js`, `color-names.js`) para facilitar testes técnicos.
- Evitar código duplicado, variáveis globais implícitas e acoplamento direto entre módulos de dados e manipulação de DOM.
- Comentar a intenção de módulos e algoritmos não triviais (ex.: filtragem de ruído, distância perceptual de cores) de forma clara e objetiva em português (Brasil).
- Manter compatibilidade com navegadores Android modernos e contexto seguro (`HTTPS` / `localhost`).

---

## 5. Acessibilidade Inegociável

- **Nunca sacrificar acessibilidade por estética.**
- Toda cor apresentada ao usuário deve vir acompanhada de informações textuais (nome estimado e códigos técnicos como HEX/RGB), nunca dependendo apenas da percepção visual.
- Garantir contraste adequado no modo claro e no modo escuro.
- Usar elementos HTML semânticos, alvos de toque confortáveis (botões grandes), ícones sempre acompanhados de texto ou `aria-label` claro e feedback textual/auditivo.
- Respeitar preferências do sistema, como `prefers-reduced-motion`.

---

## 6. Privacidade e Processamento Local

- Todo processamento de câmera e imagem deve ocorrer 100% localmente no dispositivo.
- Nunca enviar imagens, quadros da câmera ou histórico para serviços externos.
- Solicitar permissão de câmera somente quando o usuário acionar o recurso que depende dela.
- Encerrar streams de câmera imediatamente quando não estiverem em uso.
- Oferecer mecanismo transparente para o usuário apagar seus dados locais.

---

## 7. Divisão de Papéis

Respeitar a governança definida em `docs/MASTER.md` (Seção 13):
- **Fundador (Dom):** aprova decisões, define prioridades e direção do produto.
- **ChatGPT:** arquitetura, planejamento, requisitos, documentação, revisão e qualidade.
- **Antigravity:** organização de arquivos, implementação, correção de erros, refatoração, integração e execução de testes.
- **Claude:** refinamento visual, identidade visual, animações CSS e microinterações (sem substituir funcionalidades reais por simulações visuais).
