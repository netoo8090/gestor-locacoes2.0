const assert = require('assert');
const regras = require('./regras');

let passou = 0;
function teste(nome, fn) {
  try {
    fn();
    passou++;
    console.log('OK   -', nome);
  } catch (e) {
    console.log('FALHOU -', nome);
    console.log('       ', e.message);
    process.exitCode = 1;
  }
}

// ---------- TESTE 1: 12 mesas / 48 cadeiras -> 12 jogos ----------
teste('TESTE 1: 12 mesas + 48 cadeiras = 12 jogos completos', () => {
  assert.strictEqual(regras.jogosCompletos(12, 48), 12);
});

// ---------- TESTE 2: alugar 20 cadeiras -> 28 disponíveis, 7 jogos ----------
teste('TESTE 2: 48-20=28 cadeiras disponíveis, 7 jogos completos', () => {
  const cadeirasDisp = 48 - 20;
  assert.strictEqual(cadeirasDisp, 28);
  assert.strictEqual(regras.jogosCompletos(12, cadeirasDisp), 7);
});

// ---------- TESTE 3: alugar também 2 mesas -> 10 mesas, 28 cadeiras, 7 jogos ----------
teste('TESTE 3: 10 mesas + 28 cadeiras = 7 jogos completos (limitado pelas cadeiras)', () => {
  assert.strictEqual(regras.jogosCompletos(10, 28), 7);
});

// ---------- TESTE 4: 11/09 -> 12/09 = 1 diária ----------
teste('TESTE 4: 11/09 a 12/09 = 1 diária (não 2)', () => {
  assert.strictEqual(regras.diasLocacao('2026-09-11', '2026-09-12'), 1);
});
teste('TESTE 4b: 11/09 a 13/09 = 2 dias de locação', () => {
  assert.strictEqual(regras.diasLocacao('2026-09-11', '2026-09-13'), 2);
});
teste('TESTE 4c: mesma data de retirada e devolução = 1 diária (mínimo)', () => {
  assert.strictEqual(regras.diasLocacao('2026-09-11', '2026-09-11'), 1);
});

// ---------- TESTE 5: R$200 base, 3 dias -> 15% -> R$230 ----------
teste('TESTE 5: R$200 base, 3 dias = 15% de acréscimo = R$230', () => {
  assert.strictEqual(regras.percentualAcrescimo(3), 15);
  assert.strictEqual(regras.calcularValorTotal(200, 3), 230);
});
teste('TESTE 5b: tabela completa de acréscimo (1 a 7 dias)', () => {
  assert.strictEqual(regras.calcularValorTotal(200, 1), 200);
  assert.strictEqual(regras.calcularValorTotal(200, 2), 220);
  assert.strictEqual(regras.calcularValorTotal(200, 3), 230);
  assert.strictEqual(regras.calcularValorTotal(200, 4), 240);
  assert.strictEqual(regras.calcularValorTotal(200, 5), 250);
  assert.strictEqual(regras.calcularValorTotal(200, 6), 260);
  assert.strictEqual(regras.calcularValorTotal(200, 7), 270);
});

// ---------- TESTE 6: disponibilidade por data ----------
teste('TESTE 6: 5 jogos comprometidos no sábado -> 7 disponíveis no sábado, 12 no domingo', () => {
  const produtos = [
    { id: 1, nome: 'Mesa', tipo: 'mesa', quantidade_total: 12 },
    { id: 2, nome: 'Cadeira', tipo: 'cadeira', quantidade_total: 48 },
  ];
  // Locação existente: 5 jogos completos (5 mesas + 20 cadeiras) para o sábado 19/09/2026
  const locacoes = [
    {
      id: 99,
      data_retirada: '2026-09-19',
      data_devolucao_prevista: '2026-09-19',
      data_devolucao_real: null,
      itens: [
        { produto_id: 1, quantidade: 5 },
        { produto_id: 2, quantidade: 20 },
      ],
    },
  ];
  const hoje = '2026-09-15';

  const sabado = regras.disponibilidadeProdutos(produtos, locacoes, '2026-09-19', '2026-09-19', hoje);
  const resumoSabado = regras.resumoEstoque(sabado);
  assert.strictEqual(resumoSabado.mesasDisponiveis, 7);
  assert.strictEqual(resumoSabado.cadeirasDisponiveis, 28);
  assert.strictEqual(resumoSabado.jogosCompletos, 7);

  const domingo = regras.disponibilidadeProdutos(produtos, locacoes, '2026-09-20', '2026-09-20', hoje);
  const resumoDomingo = regras.resumoEstoque(domingo);
  assert.strictEqual(resumoDomingo.mesasDisponiveis, 12);
  assert.strictEqual(resumoDomingo.cadeirasDisponiveis, 48);
  assert.strictEqual(resumoDomingo.jogosCompletos, 12);
});

// ---------- Testes extras de robustez ----------
teste('EXTRA: locação atrasada (ainda não devolvida) continua bloqueando datas futuras', () => {
  const produtos = [{ id: 1, nome: 'Mesa', tipo: 'mesa', quantidade_total: 5 }];
  const locacoes = [
    {
      id: 1,
      data_retirada: '2026-09-01',
      data_devolucao_prevista: '2026-09-05', // já passou
      data_devolucao_real: null, // ainda não devolvida -> atrasada
      itens: [{ produto_id: 1, quantidade: 5 }],
    },
  ];
  const hoje = '2026-09-15'; // hoje já passou da prevista
  // Consulta para uma data futura distante: ainda deve considerar comprometido,
  // porque não sabemos quando a mesa atrasada vai voltar.
  const futuro = regras.disponibilidadeProdutos(produtos, locacoes, '2026-10-01', '2026-10-01', hoje);
  assert.strictEqual(futuro[0].disponivel, 0);
});

teste('EXTRA: locação já devolvida não bloqueia mais nenhuma data', () => {
  const produtos = [{ id: 1, nome: 'Mesa', tipo: 'mesa', quantidade_total: 5 }];
  const locacoes = [
    {
      id: 1,
      data_retirada: '2026-09-01',
      data_devolucao_prevista: '2026-09-05',
      data_devolucao_real: '2026-09-04', // devolvida antes do previsto
      itens: [{ produto_id: 1, quantidade: 5 }],
    },
  ];
  const hoje = '2026-09-15';
  const disp = regras.disponibilidadeProdutos(produtos, locacoes, '2026-09-02', '2026-09-02', hoje);
  assert.strictEqual(disp[0].disponivel, 5);
});

teste('EXTRA: ao editar uma locação, ela não deve contar contra si mesma', () => {
  const produtos = [{ id: 1, nome: 'Mesa', tipo: 'mesa', quantidade_total: 5 }];
  const locacoes = [
    {
      id: 42,
      data_retirada: '2026-09-19',
      data_devolucao_prevista: '2026-09-19',
      data_devolucao_real: null,
      itens: [{ produto_id: 1, quantidade: 5 }],
    },
  ];
  const hoje = '2026-09-15';
  const semExcluir = regras.disponibilidadeProdutos(produtos, locacoes, '2026-09-19', '2026-09-19', hoje);
  assert.strictEqual(semExcluir[0].disponivel, 0);
  const excluindoPropria = regras.disponibilidadeProdutos(produtos, locacoes, '2026-09-19', '2026-09-19', hoje, 42);
  assert.strictEqual(excluindoPropria[0].disponivel, 5);
});

teste('EXTRA: alerta de estoque insuficiente dispara corretamente', () => {
  const produtosComDisp = [{ id: 1, nome: 'Mesa', tipo: 'mesa', disponivel: 7 }];
  const problemas = regras.validarEstoqueSuficiente([{ produto_id: 1, quantidade: 8 }], produtosComDisp);
  assert.strictEqual(problemas.length, 1);
  assert.strictEqual(problemas[0].disponivel, 7);
  assert.strictEqual(problemas[0].pedido, 8);

  const semProblema = regras.validarEstoqueSuficiente([{ produto_id: 1, quantidade: 7 }], produtosComDisp);
  assert.strictEqual(semProblema.length, 0);
});

teste('EXTRA: classificação de status da locação (futura/ativa/atrasada/concluída)', () => {
  const hoje = '2026-09-15';
  assert.strictEqual(regras.statusLocacao({ data_retirada: '2026-09-20', data_devolucao_prevista: '2026-09-21', data_devolucao_real: null }, hoje), 'futura');
  assert.strictEqual(regras.statusLocacao({ data_retirada: '2026-09-10', data_devolucao_prevista: '2026-09-16', data_devolucao_real: null }, hoje), 'ativa');
  assert.strictEqual(regras.statusLocacao({ data_retirada: '2026-09-01', data_devolucao_prevista: '2026-09-10', data_devolucao_real: null }, hoje), 'atrasada');
  assert.strictEqual(regras.statusLocacao({ data_retirada: '2026-09-01', data_devolucao_prevista: '2026-09-10', data_devolucao_real: '2026-09-09' }, hoje), 'concluida');
});

console.log('\n' + passou + ' teste(s) passaram.');
