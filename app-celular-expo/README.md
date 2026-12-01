# Gestor de Locações

App para administrar locação de mesas, cadeiras e outros itens para eventos:
estoque separado por produto, jogos completos calculados automaticamente,
disponibilidade por data, diárias com acréscimo progressivo, clientes,
pagamentos e financeiro mensal.

Construído com **Expo (React Native) SDK 57** + **SQLite local** (os dados
ficam gravados no próprio celular, sobrevivem a fechar o app).

## O que já foi testado de verdade

As regras de negócio (`src/domain/regras.js`) não dependem de React Native —
são funções puras, testadas com Node puro. Para rodar os testes você mesmo:

```
node src/domain/regras.test.js
```

Isso cobre: cálculo de diárias, tabela de acréscimo por período, jogos
completos (mesas x cadeiras), disponibilidade por data (incluindo locação
atrasada bloqueando datas futuras), e o alerta de estoque insuficiente —
usando exatamente os números de exemplo que foram pedidos (12 mesas / 48
cadeiras, 20 cadeiras alugadas, 11→12/09, R$200 em 3 dias, etc).

O restante do app (telas, navegação, banco) foi verificado com um parser
JSX real (esbuild) e uma checagem cruzada de todos os `import`/`export`
entre os arquivos — mas isso confirma que o código está bem formado, não
que o app roda perfeitamente em todo cenário. O primeiro `npx expo start`
é o primeiro teste real end-to-end.

## Visual (versão 2)

O layout foi refeito do zero, sem mudar regras, banco de dados ou telas:

- Cores frias e de alto contraste (dá para ler no sol), azul-cobalto para as
  ações e amarelo só no número de jogos livres. Funciona no modo claro e escuro.
- Fontes: **Sora** (títulos), **DM Sans** (textos) e **DM Mono** (valores e
  datas, para os números ficarem alinhados).
- Tela inicial com faixas de estoque de cadeiras e mesas (livres, alugadas e
  atrasadas).
- Cada locação aparece como uma "ficha" de entrega: quem e o quê em cima,
  quando e quanto embaixo, com o prazo escrito ("Devolve hoje", "Atrasada há
  2 dias").
- Um único conjunto de ícones (MaterialCommunityIcons), sem emojis.
- Botões e campos com pelo menos 44px de altura.

Arquivos principais do visual: `src/theme/theme.js`, `src/theme/sharedStyles.js`,
`src/components/Typo.js` (fontes), `Ficha.js`, `StockBar.js`, `BarrasMes.js`.

## Pré-requisitos no seu computador

- [Node.js](https://nodejs.org) versão 22 ou mais recente
- Uma conta gratuita em [expo.dev](https://expo.dev) (necessária só para a
  Etapa 3, gerar o APK)
- O app **Expo Go** instalado no seu Android (gratuito, na Play Store) —
  necessário só para a Etapa 2

## Etapa 1 — Instalar as dependências

Descompacte o projeto, abra um terminal na pasta e rode:

```
npm install
```

(As versões do `package.json` já foram alinhadas com o Expo SDK 57. Antes, o
`npm install` falhava por conflito entre React e React Native. Se o Expo
avisar de alguma versão desatualizada, rode `npx expo install --fix`.)

O segundo comando existe porque as versões exatas de algumas bibliotecas
nativas (navegação, SQLite, SVG) mudam com frequência — ele corrige
automaticamente o `package.json` para as versões certas da sua versão do
Expo, mesmo que eu tenha escrito um número ligeiramente desatualizado.

## Etapa 2 — Testar agora no seu celular (sem gerar APK, o caminho mais rápido)

```
npx expo start
```

Isso mostra um QR code no terminal. Abra o app **Expo Go** no celular e
escaneie o QR code (Android: dentro do próprio Expo Go tem um leitor).

O app de verdade abre no seu celular — com SQLite, navegação e tudo
funcionando. Qualquer alteração que eu fizer no código aparece quase
instantaneamente no celular (hot reload), então esse é o melhor jeito de
irmos ajustando coisas juntos antes de gerar a versão final.

## Etapa 3 — Gerar um APK instalável de verdade

Isso empacota o app inteiro num arquivo `.apk` que você instala no celular
sem precisar do Expo Go — like um app baixado da Play Store, só que
instalado manualmente.

```
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

- `eas login` vai pedir a conta gratuita do expo.dev criada antes.
- O build roda nos servidores da Expo (não no seu computador) — leva
  alguns minutos. Ao terminar, o terminal mostra um link
  (`https://expo.dev/accounts/.../builds/...`).
- Abra esse link **pelo navegador do próprio celular** e toque em
  "Install" — o Android vai pedir para permitir instalação de fontes
  desconhecidas na primeira vez (normal para APK fora da Play Store).

Pronto: o app fica instalado no celular, com ícone na tela inicial, e os
dados (SQLite) ficam salvos ali permanentemente.

### Se quiser subir para a Play Store no futuro

Troque `--profile preview` por `--profile production` (gera `.aab`, o
formato que a Play Store exige) e use `eas submit` depois. Isso exige uma
conta de desenvolvedor Google (paga, taxa única) — não é necessário agora.

## Estrutura do projeto

```
App.js                     ponto de entrada
src/
  domain/regras.js          regras de negócio puras (testável com node puro)
  domain/regras.test.js     os testes
  db/database.js            schema do SQLite
  db/repo.js                todas as operações de banco
  theme/                    cores (claro/escuro) e estilos compartilhados
  components/                Typo (fontes), Badge, Button, EmptyState, Ficha, StockBar, BarrasMes
  navigation/RootNavigator.js
  screens/                   uma tela por arquivo
```

## Personalizar depois

- **Nome do pacote Android**: troque `com.gestorlocacoes.app` em `app.json`
  antes do primeiro build de produção (não dá pra trocar depois de publicar
  na Play Store).
- **Ícone do app**: adicione uma imagem 1024x1024 em `assets/icon.png` e
  referencie em `app.json` (`"icon": "./assets/icon.png"`) — deixei sem
  ícone customizado por enquanto para não travar o build por um arquivo
  faltando.
