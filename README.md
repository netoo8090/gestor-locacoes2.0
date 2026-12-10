# Batalha's Locações — Gestor de Locações 2.0

Sistema para controlar aluguel de mesas, cadeiras e outros itens para eventos:
estoque, jogos completos, disponibilidade por data, diárias com acréscimo
progressivo, clientes, pagamentos, despesas e financeiro do mês.

## Como abrir

Endereço: **https://netoo8090.github.io/gestor-locacoes2.0/** (GitHub Pages,
branch `main`, pasta `/ (root)`).

No celular, abra o endereço e use **Adicionar à tela inicial**: o sistema vira
um ícone com a logo, abre em tela cheia e funciona mesmo sem internet.
**Use sempre pelo ícone:** aberto pelo navegador, numa aba anônima ou dentro de
outro app, o celular pode apagar os dados ao fechar a aba. O sistema mostra um
aviso no topo quando não está aberto pelo ícone.

Ao abrir, o sistema pede **e-mail e senha** (conta do Firebase). Depois de
entrar, os dados ficam salvos na nuvem automaticamente e aparecem em
qualquer aparelho em que você entrar com essa mesma conta (celular, tablet
etc.), em tempo real. Continua funcionando sem internet: ele guarda uma
cópia no próprio aparelho e sincroniza assim que a conexão voltar.

Mesmo assim, vale fazer de vez em quando uma **Cópia de segurança**
(engrenagem no canto da tela Início): gera um arquivo que você guarda no
WhatsApp, Drive ou e-mail, como reforço. Em **Ajustes** também fica a conta
conectada e o botão para sair.

## Outros apps neste repositório

- **Bru Designer** (`bru/`): agenda, clientes e financeiro da Bru, brow
  designer. Endereço: **https://netoo8090.github.io/gestor-locacoes2.0/bru/**.
  Detalhes em `bru/README.md`.

## Funções

- **Estoque:** mesas, cadeiras e outros itens, com quantidade e valor por diária.
- **Rota de hoje:** no topo do Início, as entregas e os recolhimentos do dia,
  com endereço no Mapas, quanto falta pagar e os botões **Entregue** e
  **Recolhido** (recolhido já marca a locação como devolvida). Embaixo, a rota
  de amanhã.
- **Telefone:** um toque abre a conversa no WhatsApp.
- **Carga e conferência:** a rota mostra quantas mesas, cadeiras e outros itens
  carregar no dia. Na locação, no dia da entrega (ou na véspera) aparece a lista
  "Conferir carga" e, no recolhimento, "Conferir o que voltou".
- **Financeiro:** pizza "Para onde foi o dinheiro" com o lucro e as categorias
  de despesa do mês.
- **Recibo:** carimbo preto com falhas de tinta no lugar da assinatura.
- **Início:** jogos completos livres hoje (o que está no depósito agora) e a
  **Agenda**: um calendário do mês com quantos jogos saem e voltam em cada dia
  e os dias sem jogo livre marcados em vermelho. Tocando num dia aparecem
  quem retira, quem devolve, as atrasadas, quantos jogos sobram livres nesse
  dia, o endereço no Maps e o botão para criar uma locação naquela data.
- **Jogo completo:** item próprio (1 mesa + 4 cadeiras) com preço próprio por
  diária, editável no Estoque.
- **Nova locação:** todos os itens aparecem numa lista; é só digitar a
  quantidade. Mostra quanto está livre nas datas e avisa se faltar estoque.
- **Valor:** valor base × acréscimo por período (1 dia 0%, 2 dias 10%, 3 dias 15%,
  +5% por dia a mais).
- **Clientes:** cadastrados sozinhos pelo nome ao criar uma locação.
- **Endereço:** um toque abre direto no Mapas (iPhone) ou no Google Maps (Android).
- **Telefone:** sempre no formato (68) 99909-0909, também no recibo.
- **Pagamentos:** sinal na criação e pagamentos parciais depois.
- **Despesas:** você escreve no que gastou; o que já usou vira sugestão.
- **Financeiro:** recebido, despesas e resultado por mês, e o total a receber.
- **Recibo:** botão "Gerar recibo" em cada locação. Recibo numerado (0001,
  0002…) em fonte de nota de máquina, com o nome da empresa em destaque, só o
  valor total e a linha de assinatura. Dá para enviar a imagem direto (WhatsApp
  etc.), salvar no celular, mandar em texto pelo WhatsApp ou copiar o texto.

## Visual

Cores da logo da Batalha's (amarelo #FCB800 e preto #17140F), modo claro e
escuro automáticos. Fontes: Sora (títulos), DM Sans (textos), DM Mono
(valores), Courier Prime e Poppins (recibo).

## Conta na nuvem (Firebase)

Projeto `batalhas-locacoes` no Firebase: Authentication (e-mail/senha) +
Firestore (região `southamerica-east1`). Cada conta só enxerga os próprios
dados, guardados em `usuarios/{uid}` (um documento com todas as listas:
produtos, clientes, locações, pagamentos, despesas, config). As regras do
Firestore exigem `request.auth.uid == uid`. Para adicionar outra pessoa que
usa o sistema, crie um novo usuário em **Authentication → Users** no console
do Firebase (ela vai ver os próprios dados, separados).

## Estrutura

```
index.html            o sistema pronto (gerado a partir de src/)
src/app.js            telas e funcionamento
src/template.html     estilos e esqueleto da página
src/regras.js         regras de cálculo (diárias, jogos, disponibilidade)
src/regras.test.js    testes das regras: node src/regras.test.js
src/icons.json        ícones (Material Design Icons)
src/logo/             logo em tamanhos otimizados (e a original)
src/build.py          junta tudo em index.html: python3 src/build.py
manifest.webmanifest  nome e ícone do app na tela inicial
sw.js                 guarda o app para abrir sem internet
icone-*.png           ícones do app
app-celular-expo/     versão antiga para celular (Expo/React Native); não tem as
                      mudanças mais recentes (logo, recibo, jogos por dia)
```

Depois de mudar algo em `src/`, rode `python3 src/build.py` para gerar o
`index.html` de novo.
