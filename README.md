# Batalha's Locações — Gestor de Locações 2.0

Sistema para controlar aluguel de mesas, cadeiras e outros itens para eventos:
estoque, jogos completos, disponibilidade por data, diárias com acréscimo
progressivo, clientes, pagamentos, despesas e financeiro do mês.

## Como abrir

O sistema é uma página só: `index.html`. Abra no navegador do celular ou do
computador.

- **Pelo link do Claude:** os dados ficam salvos online e aparecem iguais em
  qualquer aparelho, com você logado na sua conta.
- **Pelo GitHub Pages ou abrindo o arquivo direto:** funciona igual, mas os
  dados ficam guardados só naquele navegador. A página avisa isso no topo.

Para publicar no GitHub Pages: no repositório, vá em **Settings → Pages**,
escolha a branch `main` e a pasta `/ (root)`, e salve. O endereço fica
`https://netoo8090.github.io/gestor-locacoes2.0/`.

## Funções

- **Estoque:** mesas, cadeiras e outros itens, com quantidade e valor por diária.
- **Início:** jogos completos livres, já descontando toda locação marcada e
  ainda não devolvida (mesmo com retirada nos próximos dias), e quantos jogos
  saem em cada um dos próximos 7 dias.
- **Jogo completo:** item próprio (1 mesa + 4 cadeiras) com preço próprio por
  diária, editável no Estoque.
- **Nova locação:** todos os itens aparecem numa lista; é só digitar a
  quantidade. Mostra quanto está livre nas datas e avisa se faltar estoque.
- **Valor:** valor base × acréscimo por período (1 dia 0%, 2 dias 10%, 3 dias 15%,
  +5% por dia a mais).
- **Clientes:** cadastrados sozinhos pelo nome ao criar uma locação.
- **Endereço:** um toque abre direto no Google Maps.
- **Pagamentos:** sinal na criação e pagamentos parciais depois.
- **Despesas:** você escreve no que gastou; o que já usou vira sugestão.
- **Financeiro:** recebido, despesas e resultado por mês, e o total a receber.
- **Recibo:** botão "Gerar recibo" em cada locação. Recibo numerado (0001,
  0002…) em fonte de nota de máquina, com o nome da empresa em destaque, só o
  valor total e a linha de assinatura. Dá para salvar como imagem, enviar em
  texto pelo WhatsApp ou copiar o texto.

## Visual

Cores da logo da Batalha's (amarelo #FCB800 e preto #17140F), modo claro e
escuro automáticos. Fontes: Sora (títulos), DM Sans (textos), DM Mono
(valores), Courier Prime e Poppins (recibo).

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
app-celular-expo/     versão antiga para celular (Expo/React Native); não tem as
                      mudanças mais recentes (logo, recibo, jogos por dia)
```

Depois de mudar algo em `src/`, rode `python3 src/build.py` para gerar o
`index.html` de novo.
