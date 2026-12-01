/**
 * Repositório: todas as funções aqui recebem `db` (o objeto retornado por
 * useSQLiteContext()) como primeiro parâmetro. Isso mantém a lógica de
 * acesso a dados separada das telas.
 */

// ---------- Produtos ----------

export async function listarProdutos(db) {
  return await db.getAllAsync('SELECT * FROM produtos ORDER BY tipo, nome');
}

export async function buscarProduto(db, id) {
  return await db.getFirstAsync('SELECT * FROM produtos WHERE id = ?', id);
}

export async function criarProduto(db, produto) {
  const r = await db.runAsync(
    'INSERT INTO produtos (nome, tipo, quantidade_total, valor_diaria, observacoes, criado_em) VALUES (?, ?, ?, ?, ?, ?)',
    produto.nome, produto.tipo, produto.quantidade_total, produto.valor_diaria, produto.observacoes || '', new Date().toISOString()
  );
  return r.lastInsertRowId;
}

export async function atualizarProduto(db, id, produto) {
  await db.runAsync(
    'UPDATE produtos SET nome = ?, tipo = ?, quantidade_total = ?, valor_diaria = ?, observacoes = ? WHERE id = ?',
    produto.nome, produto.tipo, produto.quantidade_total, produto.valor_diaria, produto.observacoes || '', id
  );
}

export async function excluirProduto(db, id) {
  await db.runAsync('DELETE FROM produtos WHERE id = ?', id);
}

// ---------- Clientes ----------

export async function listarClientes(db) {
  return await db.getAllAsync('SELECT * FROM clientes ORDER BY nome');
}

export async function buscarCliente(db, id) {
  return await db.getFirstAsync('SELECT * FROM clientes WHERE id = ?', id);
}

export async function buscarClientePorNome(db, nome) {
  return await db.getFirstAsync('SELECT * FROM clientes WHERE LOWER(nome) = LOWER(?)', (nome || '').trim());
}

export async function criarCliente(db, cliente) {
  const r = await db.runAsync(
    'INSERT INTO clientes (nome, telefone, endereco, observacoes, criado_em) VALUES (?, ?, ?, ?, ?)',
    cliente.nome, cliente.telefone || '', cliente.endereco || '', cliente.observacoes || '', new Date().toISOString()
  );
  return r.lastInsertRowId;
}

export async function atualizarCliente(db, id, cliente) {
  await db.runAsync(
    'UPDATE clientes SET nome = ?, telefone = ?, endereco = ?, observacoes = ? WHERE id = ?',
    cliente.nome, cliente.telefone || '', cliente.endereco || '', cliente.observacoes || '', id
  );
}

export async function excluirCliente(db, id) {
  await db.runAsync('DELETE FROM clientes WHERE id = ?', id);
}

// ---------- Locações ----------

async function anexarItens(db, locacoes) {
  if (locacoes.length === 0) return locacoes;
  const itens = await db.getAllAsync('SELECT * FROM locacao_itens');
  return locacoes.map((l) => ({ ...l, itens: itens.filter((i) => i.locacao_id === l.id) }));
}

export async function listarLocacoes(db) {
  const locacoes = await db.getAllAsync('SELECT * FROM locacoes ORDER BY data_retirada DESC');
  return anexarItens(db, locacoes);
}

export async function buscarLocacao(db, id) {
  const l = await db.getFirstAsync('SELECT * FROM locacoes WHERE id = ?', id);
  if (!l) return null;
  const itens = await db.getAllAsync('SELECT * FROM locacao_itens WHERE locacao_id = ?', id);
  return { ...l, itens };
}

export async function criarLocacao(db, locacao) {
  const r = await db.runAsync(
    `INSERT INTO locacoes
      (cliente_id, cliente_nome, cliente_telefone, endereco, data_retirada, data_devolucao_prevista,
       data_devolucao_real, valor_base, dias, percentual_acrescimo, valor_total, valor_pago, observacoes, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    locacao.cliente_id || null, locacao.cliente_nome, locacao.cliente_telefone || '', locacao.endereco || '',
    locacao.data_retirada, locacao.data_devolucao_prevista, locacao.data_devolucao_real || null,
    locacao.valor_base, locacao.dias, locacao.percentual_acrescimo, locacao.valor_total, locacao.valor_pago || 0,
    locacao.observacoes || '', new Date().toISOString()
  );
  const locacaoId = r.lastInsertRowId;
  for (const item of locacao.itens) {
    await db.runAsync(
      'INSERT INTO locacao_itens (locacao_id, produto_id, produto_nome, produto_tipo, quantidade) VALUES (?, ?, ?, ?, ?)',
      locacaoId, item.produto_id, item.produto_nome, item.produto_tipo, item.quantidade
    );
  }
  if (locacao.valor_pago > 0) {
    // Registra o sinal como um pagamento datado de hoje (dia da criação da locação),
    // sem somar de novo em valor_pago (que já foi gravado acima na própria locação).
    const hoje = new Date().toISOString().slice(0, 10);
    await db.runAsync(
      'INSERT INTO pagamentos (locacao_id, valor, data, observacao, criado_em) VALUES (?, ?, ?, ?, ?)',
      locacaoId, locacao.valor_pago, hoje, 'Sinal na criação da locação', new Date().toISOString()
    );
  }
  return locacaoId;
}

export async function atualizarLocacao(db, id, locacao) {
  await db.runAsync(
    `UPDATE locacoes SET cliente_id = ?, cliente_nome = ?, cliente_telefone = ?, endereco = ?,
       data_retirada = ?, data_devolucao_prevista = ?, valor_base = ?, dias = ?,
       percentual_acrescimo = ?, valor_total = ?, observacoes = ? WHERE id = ?`,
    locacao.cliente_id || null, locacao.cliente_nome, locacao.cliente_telefone || '', locacao.endereco || '',
    locacao.data_retirada, locacao.data_devolucao_prevista, locacao.valor_base, locacao.dias,
    locacao.percentual_acrescimo, locacao.valor_total, locacao.observacoes || '', id
  );
  await db.runAsync('DELETE FROM locacao_itens WHERE locacao_id = ?', id);
  for (const item of locacao.itens) {
    await db.runAsync(
      'INSERT INTO locacao_itens (locacao_id, produto_id, produto_nome, produto_tipo, quantidade) VALUES (?, ?, ?, ?, ?)',
      id, item.produto_id, item.produto_nome, item.produto_tipo, item.quantidade
    );
  }
}

export async function marcarDevolvida(db, id, dataDevolucaoReal) {
  await db.runAsync('UPDATE locacoes SET data_devolucao_real = ? WHERE id = ?', dataDevolucaoReal, id);
}

export async function reabrirLocacao(db, id) {
  await db.runAsync('UPDATE locacoes SET data_devolucao_real = NULL WHERE id = ?', id);
}

export async function excluirLocacao(db, id) {
  await db.runAsync('DELETE FROM locacao_itens WHERE locacao_id = ?', id);
  await db.runAsync('DELETE FROM pagamentos WHERE locacao_id = ?', id);
  await db.runAsync('DELETE FROM locacoes WHERE id = ?', id);
}

// ---------- Pagamentos ----------

export async function registrarPagamento(db, locacaoId, valor, data, observacao) {
  await db.runAsync(
    'INSERT INTO pagamentos (locacao_id, valor, data, observacao, criado_em) VALUES (?, ?, ?, ?, ?)',
    locacaoId, valor, data, observacao || '', new Date().toISOString()
  );
  const loc = await db.getFirstAsync('SELECT valor_pago FROM locacoes WHERE id = ?', locacaoId);
  const novoPago = (loc ? loc.valor_pago : 0) + valor;
  await db.runAsync('UPDATE locacoes SET valor_pago = ? WHERE id = ?', novoPago, locacaoId);
}

export async function listarPagamentosPorMes(db, mesRef) {
  return await db.getAllAsync("SELECT * FROM pagamentos WHERE substr(data, 1, 7) = ? ORDER BY data", mesRef);
}

export async function listarPagamentosPorLocacao(db, locacaoId) {
  return await db.getAllAsync('SELECT * FROM pagamentos WHERE locacao_id = ? ORDER BY data', locacaoId);
}

// ---------- Despesas ----------

export async function listarDespesas(db) {
  return await db.getAllAsync('SELECT * FROM despesas ORDER BY data DESC');
}

export async function listarDespesasPorMes(db, mesRef) {
  return await db.getAllAsync("SELECT * FROM despesas WHERE substr(data, 1, 7) = ? ORDER BY data", mesRef);
}

export async function criarDespesa(db, despesa) {
  await db.runAsync(
    'INSERT INTO despesas (categoria, valor, data, descricao, criado_em) VALUES (?, ?, ?, ?, ?)',
    despesa.categoria || '', despesa.valor, despesa.data, despesa.descricao || '', new Date().toISOString()
  );
}

export async function excluirDespesa(db, id) {
  await db.runAsync('DELETE FROM despesas WHERE id = ?', id);
}
