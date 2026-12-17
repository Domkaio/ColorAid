# 🎨 ColorAid

**Identifique, explore e compreenda cores de uma maneira simples e intuitiva.**

O ColorAid é um aplicativo de identificação e análise de cores desenvolvido com foco em acessibilidade e praticidade, especialmente para pessoas com daltonismo.

O projeto foi pensado principalmente para uso em **celulares**, oferecendo uma experiência mobile-first, com interface adaptada para telas sensíveis ao toque, câmera, gestos e navegação simplificada.

🌐 **Acesse o aplicativo:** https://domkaio.github.io/ColorAid/

---

## 📱 Sobre o projeto

O ColorAid permite identificar cores através da câmera do dispositivo ou de fotografias, consultar informações técnicas, comparar tonalidades e organizar cores favoritas.

A proposta é tornar a identificação de cores mais acessível, ajudando usuários a reconhecer tonalidades no cotidiano e compreender melhor as características de cada cor.

O aplicativo funciona diretamente no navegador e pode ser instalado como um **PWA (Progressive Web App)** em dispositivos compatíveis.

## ✨ Funcionalidades

### 📷 Câmera
- Identificação de cores em tempo real.
- Mira central para amostragem precisa.
- Congelamento de imagem.
- Transferência direta da imagem congelada para a aba Foto.
- Identificação de família e tonalidade da cor.

### 🖼️ Fotografia
- Captura de fotografias e importação da galeria.
- Seleção de cores em qualquer ponto da imagem.
- Zoom por gestos, com ampliação de até 10x.
- Movimentação da imagem com o toque.
- Ajuste fino da área de amostragem.

### 🎨 Análise de cores
- Conversão entre HEX, RGB, HSL, HSV, CMYK e CIELAB.
- Identificação de família e tonalidade.
- Comparação entre cores.
- Cálculo de diferença de cores utilizando CIEDE2000.
- Verificação de contraste segundo WCAG.
- Ferramentas de análise e exploração de cores.

### ⭐ Organização
- Histórico de cores identificadas.
- Favoritos.
- Consulta de detalhes das cores.
- Armazenamento local dos dados.

### ⚙️ Outras funcionalidades
- Interface adaptada para dispositivos móveis e desktop.
- Tema claro e escuro.
- Recursos de acessibilidade.
- Leitura de informações por voz.
- Backup e restauração de dados em JSON.
- Funcionamento como aplicativo instalável (PWA).

---

## 📲 Instalação

O ColorAid pode ser utilizado diretamente pelo navegador, sem precisar baixar um aplicativo de uma loja.

**Para instalar no celular:**

1. Acesse https://domkaio.github.io/ColorAid/ pelo navegador.
2. Abra o menu do navegador.
3. Selecione **Adicionar à tela inicial** ou **Instalar aplicativo**, dependendo do dispositivo.
4. Confirme a instalação.

Após instalado, o ColorAid poderá ser acessado diretamente pela tela inicial do dispositivo.

---

## 🛠️ Tecnologias utilizadas

O projeto foi desenvolvido utilizando tecnologias web:

- **HTML5** — estrutura da aplicação.
- **CSS3** — estilização e interface responsiva.
- **JavaScript** — funcionalidades e lógica da aplicação.
- **IndexedDB** — armazenamento local de dados.
- **Canvas API** — processamento e amostragem de imagens.
- **MediaDevices API** — acesso à câmera.
- **Service Workers** — suporte ao funcionamento PWA e gerenciamento de cache.
- **Git e GitHub** — versionamento e publicação.

O projeto utiliza uma arquitetura leve, sem depender de frameworks pesados ou de um backend para suas funcionalidades principais.

## 📱 Desenvolvimento Mobile-First

O ColorAid foi projetado priorizando a experiência em smartphones.

A interface considera:
- Navegação adaptada ao toque.
- Controles acessíveis ao polegar.
- Visualização fixa da câmera e das fotografias.
- Gestos de zoom e movimentação.
- Layout responsivo para diferentes tamanhos de tela.
- Aproveitamento adequado do espaço disponível.

Embora o foco principal seja o celular, o aplicativo também oferece suporte a navegadores em computadores.

## 🔒 Privacidade

O processamento principal e o armazenamento das informações são realizados localmente no dispositivo.

O aplicativo não necessita de uma conta de usuário ou servidor próprio para suas funcionalidades principais.

O acesso à câmera depende da autorização do usuário e das permissões oferecidas pelo navegador.

## 🧪 Testes

O projeto conta com testes automatizados para verificar funcionalidades e cálculos.

Entre as validações realizadas:
- Conversões de cores.
- Cálculos CIEDE2000.
- Análise de contraste.
- Amostragem de imagens.
- Coordenadas de seleção em diferentes níveis de zoom.
- Persistência e gerenciamento de dados.

Também foram realizados testes de interface em diferentes resoluções de tela.

## 🚀 Status do projeto

<code>Em desenvolvimento contínuo</code>

O ColorAid já possui uma versão funcional publicada. O projeto continua recebendo melhorias de usabilidade, acessibilidade, organização e experiência visual.

## 👨‍💻 Autor

**João Castro (Domkaio)**

Estudante de Sistemas de Informação e desenvolvedor em formação.

- GitHub: https://github.com/Domkaio
- Projeto: https://github.com/Domkaio/ColorAid

---

*ColorAid — tornando as cores mais fáceis de identificar e compreender.*