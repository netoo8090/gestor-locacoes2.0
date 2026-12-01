export const DATABASE_NAME = 'gestor_locacoes.db';

const DATABASE_VERSION = 1;

/**
 * Cria as tabelas na primeira execução. Usa PRAGMA user_version para
 * controlar a versão do schema — se no futuro for preciso adicionar
 * colunas/tabelas novas, incremente DATABASE_VERSION e adicione um novo
 * bloco `if (currentVersion === N)` com os ALTER TABLE necessários, sem
 * apagar os dados existentes.
 */
export async function migrateDbIfNeeded(db) {
  const row = await db.getFirstAsync('PRAGMA user_version');
  let currentVersion = row ? row.user_version : 0;

  if (currentVersion >= DATABASE_VERSION) return;

  if (currentVersion === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        tipo TEXT NOT NULL DEFAULT 'outro',
        quantidade_total INTEGER NOT NULL DEFAULT 0,
        valor_diaria REAL NOT NULL DEFAULT 0,
        observacoes TEXT,
        criado_em TEXT
      );

      CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        telefone TEXT,
        endereco TEXT,
        observacoes TEXT,
        criado_em TEXT
      );

      CREATE TABLE IF NOT EXISTS locacoes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER,
        cliente_nome TEXT NOT NULL,
        cliente_telefone TEXT,
        endereco TEXT,
        data_retirada TEXT NOT NULL,
        data_devolucao_prevista TEXT NOT NULL,
        data_devolucao_real TEXT,
        valor_base REAL NOT NULL DEFAULT 0,
        dias INTEGER NOT NULL DEFAULT 1,
        percentual_acrescimo REAL NOT NULL DEFAULT 0,
        valor_total REAL NOT NULL DEFAULT 0,
        valor_pago REAL NOT NULL DEFAULT 0,
        observacoes TEXT,
        criado_em TEXT
      );

      CREATE TABLE IF NOT EXISTS locacao_itens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        locacao_id INTEGER NOT NULL,
        produto_id INTEGER NOT NULL,
        produto_nome TEXT NOT NULL,
        produto_tipo TEXT NOT NULL,
        quantidade INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pagamentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        locacao_id INTEGER NOT NULL,
        valor REAL NOT NULL,
        data TEXT NOT NULL,
        observacao TEXT,
        criado_em TEXT
      );

      CREATE TABLE IF NOT EXISTS despesas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        categoria TEXT,
        valor REAL NOT NULL,
        data TEXT NOT NULL,
        descricao TEXT,
        criado_em TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_locacao_itens_locacao ON locacao_itens(locacao_id);
      CREATE INDEX IF NOT EXISTS idx_pagamentos_locacao ON pagamentos(locacao_id);
      CREATE INDEX IF NOT EXISTS idx_pagamentos_data ON pagamentos(data);
      CREATE INDEX IF NOT EXISTS idx_despesas_data ON despesas(data);
    `);
    currentVersion = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${currentVersion}`);
}
