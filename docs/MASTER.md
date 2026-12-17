# COLORAID
## Documento Mestre do Projeto
**Versão:** 1.0  
**Status:** Planejamento e definição do produto  
**Plataforma inicial:** Android  
**Tipo:** Aplicativo web instalável (PWA)  
**Idioma inicial:** Português (Brasil)

---

# 1. Visão geral

O ColorAid é um aplicativo de acessibilidade desenvolvido para ajudar pessoas daltônicas a identificar, compreender, comparar e trabalhar com cores no cotidiano.

Sua principal funcionalidade será permitir que o usuário utilize a câmera do celular para identificar a cor de objetos e superfícies, recebendo o nome da cor e suas informações técnicas.

O produto deve ser extremamente intuitivo, bonito, leve, acessível e confiável.

O ColorAid não será apenas um identificador de cores. Futuramente, deverá oferecer ferramentas educativas e testes interativos relacionados à percepção cromática.

### Objetivos principais

- Ajudar pessoas daltônicas a identificar cores.
- Facilitar atividades cotidianas que dependem da identificação de cores.
- Oferecer informações técnicas sobre cada cor.
- Permitir salvar, comparar e organizar cores.
- Criar ferramentas de aprendizado sobre percepção cromática.
- Oferecer uma experiência acessível e agradável.

### Público-alvo

Pessoas com:
- Protanopia e protanomalia.
- Deuteranopia e deuteranomalia.
- Tritanopia e tritanomalia.
- Outras dificuldades de percepção e diferenciação de cores.

O aplicativo também poderá ser utilizado por pessoas sem daltonismo interessadas em identificar cores.

# 2. Tecnologias e arquitetura

A primeira versão será desenvolvida exclusivamente para Android, priorizando compatibilidade com navegadores Android modernos.

### Stack tecnológica

| Tecnologia | Responsabilidade |
|---|---|
| HTML5 | Estrutura da aplicação |
| CSS3 | Interface e animações |
| JavaScript puro | Lógica e funcionalidades |
| Canvas API | Processamento de imagens |
| MediaDevices API | Acesso à câmera |
| Web Speech API | Leitura de cores por voz |
| LocalStorage | Configurações e dados simples |
| IndexedDB | Histórico e imagens, quando necessário |
| Service Worker | Recursos offline |
| Web App Manifest | Instalação como PWA |

### Restrições técnicas

O projeto deve evitar dependências externas.

Não utilizar inicialmente:
- React.
- Angular.
- Vue.
- Node.js.
- Bibliotecas de interface.
- Bibliotecas de processamento de imagens.
- Serviços externos de reconhecimento de cores.
- APIs pagas.
- Banco de dados remoto.

Todo o processamento de identificação deverá ocorrer localmente no dispositivo.

**Regra importante:** não instalar dependências sem necessidade técnica comprovada e autorização do fundador.

### Ambiente de desenvolvimento

- VS Code: editor principal.
- Antigravity: implementação assistida por IA.
- Claude: refinamento visual e experiência do usuário.
- ChatGPT: arquitetura, planejamento, documentação, revisão e testes.

# 3. Funcionalidades principais

## 3.1. Modo câmera ao vivo

Esta será uma das principais funcionalidades do ColorAid.

O usuário poderá abrir a câmera traseira e identificar cores em tempo real.

### Funcionamento

1. Usuário seleciona o modo ao vivo.
2. Aplicativo solicita permissão para utilizar a câmera.
3. A câmera traseira é ativada.
4. Uma mira circular aparece no centro da tela.
5. O sistema analisa uma região ao redor do centro.
6. A cor identificada é exibida na interface.
7. O usuário pode salvar a cor para consultar posteriormente.

### Elementos da interface

- Visualização da câmera em tela cheia.
- Mira central personalizável.
- Indicador visual da cor identificada.
- Nome aproximado da cor.
- Botão para salvar.
- Botão para congelar a imagem.
- Botão para alternar câmera.
- Controle de tamanho da área de amostragem.
- Opção para ativar ou desativar a identificação contínua.

### Processamento da cor

Não utilizar apenas um pixel isolado.

A aplicação deverá:
- Capturar uma região de pixels.
- Calcular uma cor representativa.
- Utilizar mediana ou outro método robusto contra ruídos.
- Reduzir interferências de pixels discrepantes.
- Evitar atualizações excessivamente frequentes.
- Manter desempenho adequado em celulares mais simples.

A leitura deve considerar as limitações da câmera, iluminação, exposição automática e balanço de branco.

### Salvamento

Ao pressionar o botão de salvar, o aplicativo registra a amostra com seus dados.

A amostra deverá conter:
- Cor capturada.
- Nome estimado.
- HEX.
- RGB.
- HSL.
- Data e horário.
- Origem da captura: câmera ao vivo.

O usuário poderá abrir qualquer cor salva e consultar seus detalhes posteriormente.

## 3.2. Modo fotografia / Color Picker

O segundo modo principal permitirá identificar cores a partir de fotografias.

O usuário poderá:

- Tirar uma fotografia utilizando a câmera.
- Selecionar uma imagem da galeria.
- Visualizar a fotografia dentro do aplicativo.
- Tocar em qualquer ponto da imagem.
- Movimentar uma mira para selecionar uma região.
- Identificar a cor selecionada.
- Salvar a amostra.
- Consultar informações técnicas.

### Ferramentas do Color Picker

- Mira móvel.
- Zoom na imagem.
- Seleção de diferentes pontos.
- Amostragem de uma região.
- Comparação entre cores selecionadas.
- Histórico de amostras da fotografia.

O sistema deverá preservar a imagem original durante o processo de seleção.

## 3.3. Detalhes da cor

Cada amostra deverá possuir uma página própria.

### Informações apresentadas

| Informação | Descrição |
|---|---|
| Nome | Nome aproximado da cor |
| HEX | Código hexadecimal |
| RGB | Valores vermelho, verde e azul |
| HSL | Matiz, saturação e luminosidade |
| HSV | Matiz, saturação e valor |
| CMYK | Conversão aproximada para impressão |
| Temperatura | Classificação aproximada entre quente e fria |
| Luminosidade | Intensidade luminosa relativa |
| Contraste | Relação de contraste com outra cor |

### Ações disponíveis

- Copiar HEX.
- Copiar RGB.
- Copiar todos os dados.
- Ouvir o nome da cor.
- Adicionar aos favoritos.
- Excluir amostra.
- Comparar com outra cor.

### Identificação do nome

O ColorAid deverá utilizar uma biblioteca interna própria de nomes de cores, construída manualmente.

A identificação deverá considerar:
- Matiz.
- Saturação.
- Luminosidade.
- Distância entre cores.

Não utilizar somente a proximidade numérica RGB.

O sistema deverá escolher o nome mais adequado dentro de uma paleta de referência e indicar quando a identificação for aproximada ou incerta.

Exemplo:

Cor identificada: `#8A7BC8`

Nome estimado: Violeta acinzentado.

Descrição: Violeta de luminosidade média e saturação moderada.

# 4. Histórico e gerenciamento

O usuário deverá possuir uma área para organizar suas identificações.

### Funcionalidades

- Histórico de cores.
- Cores favoritas.
- Pesquisa por nome.
- Filtros por tonalidade.
- Exclusão de amostras.
- Visualização dos detalhes.
- Organização por data.
- Comparação entre amostras.

### Armazenamento

Os dados deverão permanecer localmente no dispositivo.

IndexedDB será utilizado para o histórico mais completo, caso necessário. LocalStorage ficará reservado para preferências e configurações simples.

O aplicativo deverá permitir apagar os dados armazenados.

# 5. Acessibilidade e experiência para daltônicos

A acessibilidade é uma prioridade fundamental do produto.

O ColorAid não poderá depender exclusivamente de diferenças visuais de cores para transmitir informações.

### Diretrizes

- Nome das cores sempre visível.
- Códigos HEX e RGB disponíveis.
- Contraste adequado.
- Botões grandes.
- Textos legíveis.
- Ícones acompanhados de descrições.
- Leitura por voz.
- Compatibilidade com recursos de acessibilidade do Android.
- Feedback visual e textual.
- Opções de personalização da interface.

### Considerações sobre percepção cromática

O projeto deverá considerar diferentes tipos de confusão cromática.

Exemplos de combinações que merecem atenção:

- Azul e violeta.
- Azul e lilás.
- Azul e rosa.
- Verde e amarelo.
- Verde e laranja.
- Azul-claro e branco.
- Vermelho e laranja.
- Marrom e vermelho.
- Marrom e preto.
- Marrom e verde.

Esses exemplos não representam todas as pessoas daltônicas. A percepção varia entre indivíduos e tipos de deficiência na visão das cores.

A interface deverá permitir identificar as cores por texto, código e outros indicadores, independentemente da capacidade de diferenciá-las visualmente.

# 6. Identidade visual

O ColorAid deverá transmitir:

- Amigabilidade.
- Leveza.
- Modernidade.
- Criatividade.
- Acessibilidade.
- Confiança.

### Direção artística

A interface deverá possuir:
- Cores vibrantes e agradáveis.
- Gradientes suaves.
- Cantos arredondados.
- Cartões modernos.
- Ícones simples.
- Animações discretas.
- Transições suaves.
- Microinterações.
- Hierarquia visual clara.

### Paleta inicial sugerida

- Amarelo.
- Rosa.
- Lilás.
- Verde.
- Azul.
- Branco.
- Cinza neutro.

A paleta definitiva deverá ser desenvolvida durante a etapa de design.

### Modos de aparência

- Modo claro.
- Modo escuro.

A interface deverá ser confortável em ambos.

# 7. Testes de percepção cromática — fase futura

O ColorAid deverá receber uma área específica dedicada à percepção das cores.

Essa área não fará parte da primeira versão.

## 7.1. Teste de identificação de cores

Um jogo interativo no qual o usuário deverá identificar cores apresentadas na tela.

Possibilidades:
- Apresentar uma amostra.
- Perguntar o nome da cor.
- Oferecer alternativas.
- Registrar acertos e erros.
- Mostrar resultados.
- Apresentar estatísticas.
- Acompanhar evolução.

Os desafios poderão incluir tonalidades próximas, diferentes luminosidades e níveis de dificuldade.

## 7.2. Teste inspirado no método de Ishihara

O aplicativo poderá oferecer uma experiência de avaliação utilizando padrões pseudoisocromáticos.

O funcionamento deverá envolver:
- Pranchas com círculos coloridos.
- Números ou símbolos formados por pontos.
- Diferentes níveis de dificuldade.
- Registro das respostas.
- Resultado explicativo.

**Importante:** o teste oficial de Ishihara é um instrumento clínico protegido por direitos autorais. O ColorAid deverá desenvolver pranchas originais ou utilizar materiais devidamente licenciados, sem copiar suas imagens.

Os testes próprios serão ferramentas educativas e de triagem, não diagnósticos médicos. Uma avaliação clínica deverá ser recomendada quando o usuário desejar confirmar seu tipo de daltonismo.

# 8. Funcionalidades futuras

Após a conclusão das funcionalidades principais:

1. Simulador de daltonismo.
2. Comparação entre duas cores.
3. Gerador de paletas.
4. Análise de contraste.
5. Identificação de cores em imagens.
6. Sugestões de combinações de roupas.
7. Ferramenta de acessibilidade para imagens.
8. Testes de percepção cromática.
9. Testes pseudoisocromáticos originais.
10. Relatórios pessoais de desempenho nos testes.

# 9. Segurança, privacidade e funcionamento offline

O ColorAid deverá priorizar a privacidade.

Requisitos:
- Não enviar imagens para servidores.
- Não enviar capturas da câmera para terceiros.
- Não exigir cadastro.
- Não exigir conexão permanente com a internet.
- Processar as imagens localmente.
- Solicitar permissão para a câmera somente quando necessário.
- Informar claramente como os dados são armazenados.

O aplicativo deverá continuar oferecendo as ferramentas principais sem conexão, desde que os recursos necessários já estejam instalados.

A câmera deverá funcionar em contexto seguro, como HTTPS ou localhost.

# 10. Estrutura sugerida do projeto

```text
ColorAid/
│
├── index.html
├── manifest.json
├── service-worker.js
│
├── css/
│   ├── style.css
│   ├── variables.css
│   ├── components.css
│   ├── home.css
│   ├── camera.css
│   ├── picker.css
│   ├── colors.css
│   └── responsive.css
│
├── js/
│   ├── app.js
│   ├── navigation.js
│   ├── camera.js
│   ├── image-picker.js
│   ├── color-engine.js
│   ├── color-converter.js
│   ├── color-names.js
│   ├── color-storage.js
│   ├── favorites.js
│   ├── accessibility.js
│   └── settings.js
│
├── assets/
│   ├── icons/
│   ├── images/
│   └── fonts/
│
└── docs/
    ├── MASTER.md
    ├── ARCHITECTURE.md
    ├── CHANGELOG.md
    └── TESTING.md
```

A estrutura poderá evoluir conforme a necessidade, mantendo a separação entre funcionalidades.

# 11. Organização do desenvolvimento

O projeto será desenvolvido em etapas.

### Fase 1 — Fundação
- Criar estrutura de arquivos.
- Definir identidade visual.
- Desenvolver navegação.
- Criar tela inicial.
- Criar configurações básicas.
- Garantir responsividade.

### Fase 2 — Câmera ao vivo
- Solicitação de permissão.
- Ativação da câmera.
- Mira central.
- Captura de pixels.
- Cálculo da cor representativa.
- Atualização em tempo real.
- Salvamento de amostras.

### Fase 3 — Color Picker
- Captura de fotografias.
- Seleção pela galeria.
- Mira móvel.
- Seleção de regiões.
- Zoom.
- Identificação de cores.

### Fase 4 — Motor de cores
- Conversão RGB.
- Conversão HEX.
- Conversão HSL.
- Conversão HSV.
- Conversão CMYK aproximada.
- Sistema de nomes.
- Descrições das cores.

### Fase 5 — Histórico
- Salvamento.
- Favoritos.
- Pesquisa.
- Filtros.
- Exclusão.
- Comparação.

### Fase 6 — Refinamento
- Animações.
- Microinterações.
- Acessibilidade.
- Desempenho.
- Testes em diferentes celulares.
- Otimização offline.

### Fase 7 — Publicação
- Instalação PWA.
- Testes finais.
- Preparação da identidade de lançamento.
- Documentação.
- Divulgação.

### Fase 8 — Expansão
- Jogos de percepção cromática.
- Testes pseudoisocromáticos.
- Simulação de daltonismo.
- Ferramentas adicionais.

# 12. Estratégia de testes e qualidade

Cada funcionalidade deverá ser testada antes de avançarmos para a próxima etapa.

### Testes técnicos

- Conversões de cores.
- Precisão dos cálculos.
- Captura da câmera.
- Diferentes resoluções.
- Desempenho em tempo real.
- Consumo de memória.
- Armazenamento.
- Recuperação de dados.
- Funcionamento offline.
- Compatibilidade Android.

### Testes de usabilidade

O aplicativo deverá ser testado por pessoas com diferentes tipos de daltonismo.

O objetivo será descobrir:
- Se os nomes das cores são compreensíveis.
- Se a interface é confortável.
- Se os botões são fáceis de encontrar.
- Se a identificação realmente ajuda no cotidiano.
- Se as informações são apresentadas de maneira clara.

# 13. Divisão de responsabilidades

### ChatGPT — CEO e arquiteta técnica

Responsável por:
- Planejamento geral.
- Arquitetura.
- Definição de requisitos.
- Documentação.
- Organização das tarefas.
- Revisão de código.
- Análise de erros.
- Testes.
- Controle de qualidade.
- Decisões técnicas.

### Antigravity — Desenvolvimento

Responsável por:
- Criar e organizar arquivos.
- Implementar funcionalidades.
- Escrever código.
- Corrigir erros.
- Refatorar.
- Integrar componentes.
- Executar testes disponíveis.

### Claude — Design e refinamento

Responsável por:
- Melhorar interfaces.
- Refinar identidade visual.
- Desenvolver animações CSS.
- Criar microinterações.
- Aprimorar transições.
- Melhorar experiência do usuário.
- Propor soluções visuais.

O Claude deverá respeitar a arquitetura existente e não substituir funcionalidades por implementações meramente visuais.

### Fundador — Dom

Responsável por:
- Aprovar decisões.
- Definir prioridades.
- Avaliar a experiência.
- Testar o aplicativo.
- Determinar a direção do produto.

# 14. Regras permanentes do projeto

1. Priorizar qualidade e estabilidade.
2. Evitar dependências externas.
3. Não instalar ferramentas sem necessidade.
4. Não alterar funcionalidades existentes sem compreender suas dependências.
5. Manter o código organizado e documentado.
6. Não implementar funcionalidades incompletas como se estivessem prontas.
7. Testar cada etapa antes de avançar.
8. Priorizar privacidade e processamento local.
9. Manter compatibilidade com Android.
10. Preservar a identidade visual do ColorAid.
11. Não sacrificar acessibilidade por estética.
12. Manter o documento mestre atualizado conforme as decisões do projeto.

---

# 15. Definição final do produto

**ColorAid é um aplicativo de acessibilidade que permite identificar, compreender e organizar cores utilizando a câmera do celular, fotografias e ferramentas interativas.**

Sua primeira versão terá dois modos principais:

- **Ao vivo:** identificação contínua pela câmera, com possibilidade de salvar cores.
- **Fotografia:** seleção de cores em imagens através de um color picker.

As cores salvas terão seus nomes estimados e informações técnicas disponíveis para consulta.

O produto será desenvolvido inicialmente para Android, utilizando tecnologias web nativas e priorizando simplicidade, desempenho, privacidade e ausência de dependências externas.

**Visão de longo prazo:** transformar o ColorAid em uma plataforma completa de acessibilidade cromática, oferecendo identificação de cores, educação, testes e ferramentas que ajudem pessoas daltônicas a ter mais independência no cotidiano.

**COLORAID — Mais que identificar cores. É tornar o mundo das cores mais acessível.**
