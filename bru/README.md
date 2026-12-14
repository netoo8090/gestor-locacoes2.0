# Bru Designer — agenda de atendimentos

Agenda, clientes e financeiro da Bru (brow designer, atendimento a domicílio).

## Como abrir

Endereço: **https://netoo8090.github.io/gestor-locacoes2.0/bru/**

No celular, abra o endereço e use **Adicionar à tela inicial**: aparece o ícone
com a logo da Bru, o app abre em tela cheia e funciona sem internet. Use sempre
pelo ícone, porque pelo navegador o celular pode apagar os dados.

Os dados ficam **só no celular**. O backup fica na engrenagem do topo da Agenda:
gera um arquivo para guardar no WhatsApp ou no Drive, e **Restaurar** traz tudo
de volta. Quando o último backup tem mais de 7 dias, aparece uma bolinha
vermelha na engrenagem.

## Funções

- **Agenda:** semana com os dias que têm cliente marcados (tocando no mês ou em
  "Ver o mês inteiro" abre o calendário do mês), lista do dia com
  hora, serviço e bairro. Tocando no horário: concluir (o valor vai para o
  financeiro), confirmar no WhatsApp, abrir o endereço no mapa, editar, excluir.
- **Novo horário:** cliente (busca ou cadastro na hora), serviços, dia, hora,
  endereço e taxa de domicílio. O total é somado sozinho e pode ser editado.
- **Clientes:** ficha com WhatsApp, visitas, total gasto, endereço, anotações e
  histórico.
- **Financeiro:** sobrou no mês, entrou e saiu, entrou por serviço, dia a dia e
  despesas.
- **Serviços e valores:** editáveis na engrenagem (nome, preço, ícone e taxa).

## Movimento

Animações com física de mola (sem nada pulando de repente):

- Janelas sobem com mola e fecham arrastando para baixo pela alcinha.
- A pílula do dia e o tracinho da barra de baixo esticam e escorregam.
- O mês se desdobra a partir da semana; deslizar o dedo na lista troca o dia.
- Concluir um horário risca o nome, desenha o check, solta estrelinhas e mostra o valor subindo.
- Salvar encolhe o botão num check; esquecer um campo dá um tremidinho.
- Valores do dia e do financeiro rolam até o número novo.
- Quem liga "reduzir movimento" no celular vê tudo sem balanço.

Financeiro tem seletor Mês ou Semana, cartão vinho com o que sobrou e barra
com a parte de cada serviço. Clientes tem o filtro **Sumidas**: quem não vem
há mais de 45 dias, com botão para chamar no WhatsApp.

## Visual

Layout de agenda de reserva (inspirado no Cal.com e no Airbnb): no topo da
Agenda, um cartão vinho com a próxima cliente, quanto falta, mapa e WhatsApp;
quadradinhos com o previsto do dia e as clientes da semana; e os horários em
cartões, com a hora num quadradinho rosado (e quanto falta). Fundo em
degradê suave, do rosado no topo ao nude claro embaixo. Cores do flyer da Bru:
nude `#F5E6E0` e vinho `#6A1626`. Fontes: Fraunces (títulos) e Plus Jakarta
Sans (textos, botões e valores). Logo vetorizada da original.

## Estrutura

```
bru/index.html           o app pronto (gerado a partir de src/)
bru/src/template.html    telas, estilos e funcionamento
bru/src/logo-path.txt    logo vetorizada (desenho SVG)
bru/src/logo-original.jpg logo enviada pela Bru
bru/src/build.py         gera index.html e os ícones: python3 bru/src/build.py
bru/manifest.webmanifest nome e ícone na tela inicial
bru/sw.js                guarda o app para abrir sem internet
bru/icone-*.png          ícones do app
```
