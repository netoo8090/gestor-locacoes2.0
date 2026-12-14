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

## Mapa da rota (3D)

Na tela Início, a "Rota de hoje" mostra um mapinha 3D com a picape amarela
(com cadeiras na caçamba e fumaça no escapamento) andando pelas ruas até as
paradas, marcadas com bandeiras numeradas (amarela = entregar, escura =
recolher, cinza com ✓ = feito). Tocando no mapinha abre o mapa grande:

- **Visão geral** ou **Seguir picape** (câmera atrás da picape).
- A ordem das paradas é sempre a **mais perto de carro** a partir de onde
  você está (casa, ou a última parada feita).
- Tocando numa bandeira: **Ir até aqui** (abre o Mapas), **Avisar** (WhatsApp
  com a mensagem pronta) e **Conferir / Entregue / Recolhido**.
- **Abrir rota completa no Mapas** manda todas as paradas que faltam, na
  ordem, para o Mapas do iPhone (iOS 18.4 ou mais novo; em outros aparelhos,
  Google Maps).
- Endereço que o mapa não achou aparece na lista com **Marcar no mapa**: toque
  no lugar certo e ele fica guardado (vale também o **Corrigir local** de cada
  parada). O ponto de saída fica em **Ajustes → Ponto de saída da rota**.

O chão do mapa é claro e limpo (estilo app de entregas): ruas brancas com o
nome escrito, praças em verde e rios em azul, desenhados pelo próprio sistema
a partir do traçado real das ruas, vindo dos tiles vetoriais da
**OpenFreeMap** (grátis, sem chave; esquema OpenMapTiles, dados do
OpenStreetMap). Se ela falhar, o traçado vem do **Overpass**; enquanto nada
chega, aparece o mapa padrão do OpenStreetMap bem clarinho. A câmera fica atrás da picape,
acompanhando as curvas (estilo Waze); **Visão geral** mostra a rota toda. O
botão **Exibir mapa** na Rota de hoje esconde o mapa (cada aparelho lembra a
escolha).

Serviços gratuitos usados: mapa do **OpenStreetMap**, busca de endereços
**Nominatim** (no máximo 1 busca por segundo) com reforço dos **Correios**
(ViaCEP acha a rua pelo nome e a AwesomeAPI dá o ponto do CEP) quando a rua
não está no OpenStreetMap, e rotas pelas ruas do **OSRM**. Cada endereço é
buscado uma vez só e fica guardado. Paradas que caem no mesmo ponto aparecem
lado a lado. Sem internet, o mapa
mostra a última rota calculada ou liga as paradas em linha reta. O 3D usa
`vendor/three.min.js`, que só é baixado quando o mapa aparece.

## Conta na nuvem (Firebase)

Projeto `batalhas-locacoes` no Firebase: Authentication (e-mail/senha) +
Firestore (região `southamerica-east1`). Cada conta só enxerga os próprios
dados, guardados em `usuarios/{uid}/{lista}/{id}` (um documento por produto,
cliente, locação, pagamento, despesa e ajuste). Cada mudança fica numa fila no
aparelho até a nuvem confirmar, então nada se perde sem internet. As regras do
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
src/mapa3d.js         mapa 3D da rota (picape, bandeiras, chão do OpenStreetMap)
vendor/               Firebase, three.js e pbf (leitor dos tiles vetoriais) servidos pelo próprio site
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


## Animações

`src/movimento.js` é o motor de movimento: molas físicas num único laço de quadros, usando só `translate`/`scale`/`rotate`/opacidade (fica fluido no celular). Faz a pílula elástica das abas, a troca de telas estilo iPhone, a entrada em cascata, o aperto dos botões, o botão Entregue virando ✓ verde, o checklist com ✓ desenhado, as gavetas que sobem e fecham arrastando, o + que gira, os números que rolam, os gráficos crescendo, a pílula dos filtros, o recibo saindo da impressora com o carimbo e o carregamento com brilho. Respeita “Reduzir movimento” do celular.
