/**
 * Regras de negócio do Gestor de Locações.
 *
 * Este arquivo é propositalmente escrito em CommonJS puro (module.exports),
 * sem NENHUMA dependência de React Native ou Expo. Isso permite testá-lo
 * diretamente com `node`, fora do app, para garantir que os cálculos estão
 * corretos antes de rodar dentro do aplicativo. Veja regras.test.js.
 */

// ---------- Diárias ----------

/**
 * Quantidade de diárias entre retirada e devolução prevista.
 * Regra: 11/09 -> 12/09 é 1 diária (não 2). O período é a DIFERENÇA
 * de dias entre as datas, nunca menor que 1.
 * Datas no formato 'YYYY-MM-DD'.
 */
function diasLocacao(dataRetirada, dataDevolucaoPrevista) {
  const d1 = new Date(dataRetirada + 'T00:00:00');
  const d2 = new Date(dataDevolucaoPrevista + 'T00:00:00');
  const diffDias = Math.round((d2 - d1) / 86400000);
  return Math.max(1, diffDias);
}

/**
 * Percentual de acréscimo sobre o valor base, conforme a tabela:
 * 1 dia: 0% | 2 dias: 10% | 3 dias: 15% | 4 dias: 20% | ...
 * A partir do 2º dia, +5 pontos percentuais por dia adicional.
 */
function percentualAcrescimo(dias) {
  if (dias <= 1) return 0;
  return 10 + (dias - 2) * 5;
}

/** Valor total = valor base + acréscimo por período. Arredondado em 2 casas. */
function calcularValorTotal(valorBase, dias) {
  const percentual = percentualAcrescimo(dias);
  const total = valorBase * (1 + percentual / 100);
  return Math.round(total * 100) / 100;
}

// ---------- Estoque: jogos completos ----------

/** 1 jogo completo = 1 mesa + 4 cadeiras. */
const CADEIRAS_POR_JOGO = 4;

function jogosCompletos(mesasDisponiveis, cadeirasDisponiveis) {
  return Math.min(mesasDisponiveis, Math.floor(cadeirasDisponiveis / CADEIRAS_POR_JOGO));
}

// ---------- Disponibilidade por data ----------

/**
 * Diz se uma locação compromete estoque no período [dataInicio, dataFim].
 * `hojeReal` é a data de hoje (não a data da consulta) — necessário para
 * saber se a locação já está atrasada. Uma locação atrasada e ainda não
 * devolvida bloqueia o produto indefinidamente para o futuro, porque não
 * se sabe quando vai voltar de fato.
 */
function locacaoComprometeNoPeriodo(locacao, dataInicio, dataFim, hojeReal) {
  if (locacao.data_devolucao_real) return false; // já devolvida: não compromete mais
  const retirada = locacao.data_retirada;
  const previstaOriginal = locacao.data_devolucao_prevista;
  if (!retirada || !previstaOriginal) return false;
  const atrasada = previstaOriginal < hojeReal;
  const fimEfetivo = atrasada ? '9999-12-31' : previstaOriginal;
  return dataInicio <= fimEfetivo && retirada <= dataFim;
}

/**
 * Quantidade comprometida de cada produto (por id) no período informado,
 * somando os itens de todas as locações que compromentem o período.
 * `excluirLocacaoId` serve para ignorar a própria locação ao editá-la.
 */
function produtosComprometidos(locacoes, dataInicio, dataFim, hojeReal, excluirLocacaoId) {
  const comprometido = {};
  locacoes.forEach((loc) => {
    if (excluirLocacaoId != null && loc.id === excluirLocacaoId) return;
    if (!locacaoComprometeNoPeriodo(loc, dataInicio, dataFim, hojeReal)) return;
    (loc.itens || []).forEach((item) => {
      comprometido[item.produto_id] = (comprometido[item.produto_id] || 0) + (Number(item.quantidade) || 0);
    });
  });
  return comprometido;
}

/**
 * Retorna a lista de produtos com um campo `disponivel` calculado para
 * o período informado.
 */
function disponibilidadeProdutos(produtos, locacoes, dataInicio, dataFim, hojeReal, excluirLocacaoId) {
  const comprometido = produtosComprometidos(locacoes, dataInicio, dataFim, hojeReal, excluirLocacaoId);
  return produtos.map((p) => ({
    ...p,
    disponivel: Math.max(0, (Number(p.quantidade_total) || 0) - (comprometido[p.id] || 0)),
  }));
}

/** Resumo de estoque (mesas, cadeiras, jogos completos) a partir de produtos já com `disponivel`. */
function resumoEstoque(produtosComDisponibilidade) {
  const mesasDisp = produtosComDisponibilidade
    .filter((p) => p.tipo === 'mesa')
    .reduce((s, p) => s + p.disponivel, 0);
  const cadeirasDisp = produtosComDisponibilidade
    .filter((p) => p.tipo === 'cadeira')
    .reduce((s, p) => s + p.disponivel, 0);
  return {
    mesasDisponiveis: mesasDisp,
    cadeirasDisponiveis: cadeirasDisp,
    jogosCompletos: jogosCompletos(mesasDisp, cadeirasDisp),
  };
}

/**
 * Verifica se os itens pedidos cabem na disponibilidade calculada.
 * Retorna um array de problemas (vazio = tudo certo).
 */
function validarEstoqueSuficiente(itensPedido, produtosComDisponibilidade) {
  const problemas = [];
  itensPedido.forEach((item) => {
    const produto = produtosComDisponibilidade.find((p) => p.id === item.produto_id);
    if (!produto) return;
    const pedido = Number(item.quantidade) || 0;
    if (pedido > produto.disponivel) {
      problemas.push({ produto_id: produto.id, produto_nome: produto.nome, pedido, disponivel: produto.disponivel });
    }
  });
  return problemas;
}

/**
 * Classifica uma locação em uma das 4 categorias pedidas:
 * 'futura' (ainda não chegou a data de retirada), 'ativa' (em andamento),
 * 'atrasada' (passou da devolução prevista e não foi devolvida) ou
 * 'concluida' (já devolvida).
 */
function statusLocacao(locacao, hojeReal) {
  if (locacao.data_devolucao_real) return 'concluida';
  if (locacao.data_devolucao_prevista < hojeReal) return 'atrasada';
  if (locacao.data_retirada > hojeReal) return 'futura';
  return 'ativa';
}

module.exports = {
  CADEIRAS_POR_JOGO,
  statusLocacao,
  diasLocacao,
  percentualAcrescimo,
  calcularValorTotal,
  jogosCompletos,
  locacaoComprometeNoPeriodo,
  produtosComprometidos,
  disponibilidadeProdutos,
  resumoEstoque,
  validarEstoqueSuficiente,
};
