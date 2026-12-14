"use strict";
(function () {
const ICONS = /*ICONS*/{};
const $ = (s) => document.querySelector(s);

/* ================= Utilidades ================= */
function ic(nome, tam) { tam = tam || 20; return '<svg class="ic" width="' + tam + '" height="' + tam + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + ICONS[nome] + '"/></svg>'; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function norm(s) { return String(s || '').trim().toLowerCase(); }
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = (n) => String(n).padStart(2, '0');
function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function hojeISO() { return iso(new Date()); }
function addDias(s, n) { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); }
function hojeExtenso() { const d = new Date(); return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
function fmtBR(s) { if (!s) return ''; const p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function fmtDM(s) { if (!s) return ''; const p = s.split('-'); return p[2] + '/' + p[1]; }
function money(n) { return 'R$ ' + (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function diasEntre(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
function umDia(n) { return n === 1 ? '1 dia' : n + ' dias'; }
function parseNum(s) {
  let t = String(s == null ? '' : s).replace(/R\$|\s/g, '');
  if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t); return isFinite(n) ? n : NaN;
}
function numInput(n) { n = Math.round((Number(n) || 0) * 100) / 100; return Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','); }
function mesRefAtual() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
function mesAdj(ref, delta) { const [y, m] = ref.split('-').map(Number); const d = new Date(y, m - 1 + delta, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
function mesLabel(ref) { const [y, m] = ref.split('-').map(Number); const n = MESES[m - 1]; return n.charAt(0).toUpperCase() + n.slice(1) + ' ' + y; }

function descreverPrazo(l, st, hoje) {
  if (st === 'concluida') return 'Retirada em ' + fmtBR(l.data_devolucao_real);
  if (st === 'atrasada') return 'Atrasada há ' + umDia(diasEntre(l.data_devolucao_prevista, hoje));
  if (st === 'futura') { const n = diasEntre(hoje, l.data_retirada); return n === 1 ? 'Entrega amanhã' : 'Entrega em ' + umDia(n); }
  const n = diasEntre(hoje, l.data_devolucao_prevista);
  if (n === 0) return 'Retirada hoje';
  return n === 1 ? 'Retirada amanhã' : 'Retirada em ' + umDia(n);
}

/* ================= Dados ================= */
const COLS = ['produtos', 'clientes', 'locacoes', 'pagamentos', 'despesas', 'config'];
const vazio = () => ({ produtos: [], clientes: [], locacoes: [], pagamentos: [], despesas: [], config: [] });
let real = vazio(), demo = null, S = real;
let modo = 'carregando'; // 'local' | 'carregando'
const LS_KEY = 'gestor-locacoes-v2';


async function put(col, obj) {
  const o = limpo(Object.assign({}, obj)); if (!o.id) o.id = uid();
  const arr = S[col]; const i = arr.findIndex((x) => x.id === o.id);
  if (i >= 0) arr[i] = o; else arr.push(o);
  if (S === demo) return o;
  marcar(col, o.id);
  salvarLocal();
  return o;
}
async function del(col, id) {
  S[col] = S[col].filter((x) => x.id !== id);
  if (S === demo) return;
  marcar(col, id);
  salvarLocal();
}
/** Tira campos vazios (undefined), que a nuvem recusa. */
function limpo(o) { return JSON.parse(JSON.stringify(o)); }
function gravarLocal() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(real)); localStorage.setItem(LS_FILA, JSON.stringify(fila)); return true; }
  catch (e) { toast('O navegador não deixou salvar. Faça uma cópia de segurança e libere espaço no celular.'); return false; }
}
function salvarLocal() { gravarLocal(); enviarNuvem().catch(() => null); }
function carregarLocal() {
  try { const r = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); if (r) COLS.forEach((c) => { real[c] = Array.isArray(r[c]) ? r[c] : []; }); } catch (e) { /* ignora */ }
  try { fila = JSON.parse(localStorage.getItem(LS_FILA) || '{}') || {}; } catch (e) { fila = {}; }
}

/* ---------- Nuvem (Firebase): cada registro é um documento em usuarios/{uid}/{lista}/{id} ----------
   Toda mudança feita neste aparelho entra numa fila guardada no próprio aparelho e só sai dela
   depois que a nuvem confirma. Enquanto estiver na fila, nada que vem da nuvem passa por cima dela. */
const LS_FILA = LS_KEY + '-fila';
let fila = {};        // 'lista/id' -> 1: mudanças daqui que a nuvem ainda não confirmou
let emVoo = {};       // 'lista/id' -> versão já enviada e aguardando confirmação
let nuvemIds = {};    // lista -> Set dos ids que a nuvem tem
let authUser = null, nuvemErro = '', nuvemEntrando = false, loginFs = { email: '', senha: '' };
let fbAuth = null, fbDb = null, pararSync = [], nuvemFalha = '', renderT = null;
function marcar(col, id) { if (id) fila[col + '/' + id] = 1; }
/** Para mudanças em massa (restaurar cópia, renumerar): manda tudo de novo e apaga o que saiu. */
function marcarTudo() { COLS.forEach((c) => { real[c].forEach((x) => marcar(c, x.id)); (nuvemIds[c] || new Set()).forEach((id) => marcar(c, id)); }); }
function pendentes() { return Object.keys(fila).length; }
function temFirebase() { return typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0; }
function iniciarNuvem() {
  if (!temFirebase()) { modo = 'local'; render(true); return; }
  fbAuth = firebase.auth(); fbDb = firebase.firestore();
  try { fbAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) { /* ignora */ }
  fbAuth.onAuthStateChanged((user) => {
    pararSync.forEach((f) => f()); pararSync = []; emVoo = {};
    if (user) { authUser = user; nuvemErro = ''; nuvemEntrando = false; modo = 'local'; render(true); conectarNuvem(user.uid); }
    else { authUser = null; modo = 'login'; render(true); }
  }, () => { modo = 'local'; render(true); });
  window.addEventListener('online', () => { if (migrarDepois) migrarDepois(); enviarNuvem().catch(() => null); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') enviarNuvem().catch(() => null); });
}
let modoMescla = true, migrarDepois = null;
function conectarNuvem(uid) {
  const conta = fbDb.collection('usuarios').doc(uid), chave = LS_KEY + '-migrado-' + uid;
  let feito = false; try { feito = localStorage.getItem(chave) === '1'; } catch (e) { /* ignora */ }
  modoMescla = !feito; // até subir o que é só deste aparelho, nada vindo da nuvem apaga dado daqui
  COLS.forEach((col) => { pararSync.push(conta.collection(col).onSnapshot((snap) => receber(col, snap), (e) => avisarFalha(e))); });
  enviarNuvem().catch(() => null);
  migrarDepois = feito ? null : () => migrar(conta, chave);
  if (migrarDepois) migrarDepois();
}
/** Primeira conexão deste aparelho: sobe o que só existe aqui e traz o formato antigo (tudo num documento). */
function migrar(conta, chave) {
  const srv = { source: 'server' };
  Promise.all([conta.get(srv)].concat(COLS.map((c) => conta.collection(c).get(srv)))).then((r) => {
    const d = r[0].exists ? r[0].data() || {} : {};
    COLS.forEach((c, i) => {
      const naNuvem = new Set(r[i + 1].docs.map((x) => x.id));
      if (d.v !== 2) (Array.isArray(d[c]) ? d[c] : []).forEach((x) => { if (x && x.id && !naNuvem.has(x.id) && !real[c].some((y) => y.id === x.id)) real[c].push(limpo(x)); });
      real[c].forEach((x) => { if (!naNuvem.has(x.id)) marcar(c, x.id); });
    });
    numerarLocacoes(real); gravarLocal();
    try { localStorage.setItem(chave, '1'); } catch (e) { /* ignora */ }
    modoMescla = false; migrarDepois = null; agendarRender();
    return enviarNuvem().then(() => conta.set({ v: 2 }, { merge: true }));
  }).catch((e) => console.warn('Migração fica para depois:', e));
}
function receber(col, snap) {
  const doCache = snap.metadata.fromCache, mesclar = doCache || modoMescla;
  if (doCache && snap.empty) return; // aparelho ainda sem cópia da nuvem: não apaga nada daqui
  const vistos = new Map(); snap.docs.forEach((d) => vistos.set(d.id, d.data()));
  if (!doCache) nuvemIds[col] = new Set(vistos.keys());
  const novo = [];
  vistos.forEach((dado, id) => { if (!fila[col + '/' + id]) novo.push(Object.assign({}, dado, { id: id })); });
  real[col].forEach((x) => { if (fila[col + '/' + x.id] || (mesclar && !vistos.has(x.id))) novo.push(x); });
  real[col] = novo;
  gravarLocal(); agendarRender();
}
function agendarRender() {
  clearTimeout(renderT);
  renderT = setTimeout(() => {
    if (modo !== 'local' || S !== real || FORMS.has(atual().view) || document.querySelector('.dlg-bg') || Mov.ocupado()) { if (Mov.ocupado()) agendarRender(); return; }
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }, 60);
}
/** Manda para a nuvem tudo o que está na fila. Devolve uma promessa que termina quando a nuvem confirma. */
function enviarNuvem() {
  if (!authUser || !fbDb) return Promise.resolve();
  const conta = fbDb.collection('usuarios').doc(authUser.uid);
  const chaves = Object.keys(fila).filter((k) => !emVoo[k] || emVoo[k] !== versao(k));
  const envios = [];
  for (let i = 0; i < chaves.length; i += 400) {
    const lote = fbDb.batch(), foi = [];
    chaves.slice(i, i + 400).forEach((k) => {
      const [col, id] = partes(k), item = (real[col] || []).find((x) => x.id === id), v = versao(k);
      const ref = conta.collection(col).doc(id);
      try { if (item) lote.set(ref, limpo(item)); else lote.delete(ref); emVoo[k] = v; foi.push([k, v]); }
      catch (e) { console.warn('Não deu para enviar', k, e); }
    });
    if (!foi.length) continue;
    envios.push(lote.commit().then(() => {
      foi.forEach(([k, v]) => { if (emVoo[k] === v) delete emVoo[k]; if (versao(k) === v) delete fila[k]; });
      nuvemFalha = ''; gravarLocal();
    }, (e) => { foi.forEach(([k]) => { delete emVoo[k]; }); avisarFalha(e); throw e; }));
  }
  return Promise.all(envios);
}
function partes(k) { const i = k.indexOf('/'); return [k.slice(0, i), k.slice(i + 1)]; }
function versao(k) { const [col, id] = partes(k); const item = (real[col] || []).find((x) => x.id === id); return item ? JSON.stringify(item) : '-'; }
function avisarFalha(e) {
  const c = e && e.code;
  nuvemFalha = c === 'permission-denied' ? 'A nuvem recusou o acesso. Confira as regras do Firestore.' : 'Não foi possível falar com a nuvem agora. Os dados estão guardados neste aparelho e sobem sozinhos depois.';
  console.warn('Nuvem:', e);
}
function erroLogin(e) {
  const c = e && e.code;
  if (c === 'auth/invalid-email') return 'E-mail inválido.';
  if (c === 'auth/user-not-found' || c === 'auth/wrong-password' || c === 'auth/invalid-credential') return 'E-mail ou senha incorretos.';
  if (c === 'auth/too-many-requests') return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  if (c === 'auth/network-request-failed') return 'Sem conexão com a internet. Tente de novo.';
  return 'Não foi possível entrar. Tente de novo.';
}
function telaLogin() {
  return '<div class="login-wrap"><img src="__LOGO240__" alt=""><h1 class="page">Entrar</h1>' +
    (nuvemErro ? '<p class="erro" role="alert" style="margin:0 0 14px">' + esc(nuvemErro) + '</p>' : '') +
    '<label class="field"><span>E-mail</span><input class="input" type="email" inputmode="email" autocomplete="username" autocapitalize="off" data-f="loginEmail" value="' + esc(loginFs.email) + '"></label>' +
    '<label class="field"><span>Senha</span><input class="input" type="password" autocomplete="current-password" data-f="loginSenha" value="' + esc(loginFs.senha) + '"></label>' +
    btn(nuvemEntrando ? 'Entrando…' : 'Entrar', 'entrarNuvem', { cls: 'btn-primary btn-block' }) + '</div>';
}

/* ---------- Cópia de segurança (os dados ficam só neste aparelho) ---------- */
const LS_BACKUP = LS_KEY + '-ultima-copia';
function ultimaCopia() { try { return localStorage.getItem(LS_BACKUP) || ''; } catch (e) { return ''; } }
function temDados() { return COLS.some((c) => c !== 'config' && real[c].length); }
function podeCompartilhar(f) { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch (e) { return false; } }
function baixar(blob, nome) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function arquivoBackup() {
  const dados = {}; COLS.forEach((c) => { dados[c] = real[c]; });
  const txt = JSON.stringify({ app: 'gestor-locacoes', versao: 2, exportado_em: new Date().toISOString(), dados: dados }, null, 1);
  const nome = 'copia-batalhas-' + hojeISO() + '.json';
  return new File([txt], nome, { type: 'application/json' });
}
function marcarCopia() { try { localStorage.setItem(LS_BACKUP, hojeISO()); } catch (e) { /* ignora */ } }
function blocoBackup() {
  const u = ultimaCopia();
  const dias = u ? diasEntre(u, hojeISO()) : null;
  const atrasada = temDados() && (dias == null || dias >= 7);
  const txt = u ? 'Última cópia em ' + fmtBR(u) + (dias >= 7 ? ', há ' + umDia(dias) : '') + '.' : 'Você ainda não fez nenhuma cópia.';
  return '<div class="card backup' + (atrasada ? ' atr' : '') + '">' +
    '<p style="margin:0 0 4px">' + (authUser ? 'Mesmo com os dados salvos na nuvem, vale ter uma cópia extra de vez em quando, guardada no WhatsApp, Drive ou e-mail.' : 'Os dados ficam salvos só neste celular. Faça uma cópia toda semana e guarde no WhatsApp, Drive ou e-mail: se trocar de celular ou limpar o navegador, é ela que traz tudo de volta.') + '</p>' +
    '<p class="' + (atrasada ? 'c-warn' : 'muted') + '" style="margin:0 0 12px;font-weight:600;font-size:14px">' + esc(txt) + '</p>' +
    '<div class="stack">' + btn('Fazer cópia de segurança', 'copiaSeguranca', { icon: 'databaseExportOutline', cls: atrasada ? 'btn-primary' : 'btn-outline' }) +
    btn('Restaurar uma cópia', 'restaurar', { cls: 'btn-ghost', icon: 'backupRestore' }) + '</div></div>' + inputRestaurar();
}
function copiaAtrasada() { const u = ultimaCopia(); return temDados() && (!u || diasEntre(u, hojeISO()) >= 7); }
function inputRestaurar() { return '<input type="file" id="arq-copia" accept=".json,application/json" hidden>'; }
async function fazerCopia() {
  const f = arquivoBackup();
  if (podeCompartilhar(f)) {
    try { await navigator.share({ files: [f], title: 'Cópia de segurança' }); marcarCopia(); render(); toast('Cópia enviada'); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  baixar(f, f.name); marcarCopia(); render(); toast('Cópia salva em Downloads');
}
function lerCopia(arq) {
  const rd = new FileReader();
  rd.onload = () => {
    let o = null;
    try { o = JSON.parse(rd.result); } catch (e) { o = null; }
    const d = o && o.dados;
    if (!d || o.app !== 'gestor-locacoes' || !COLS.every((c) => c === 'config' || Array.isArray(d[c]))) return toast('Este arquivo não é uma cópia de segurança do sistema.');
    const quando = o.exportado_em ? fmtBR(String(o.exportado_em).slice(0, 10)) : 'data desconhecida';
    const n = (d.locacoes || []).length;
    dialogo({ titulo: 'Restaurar cópia de ' + quando, texto: 'A cópia tem ' + n + (n === 1 ? ' locação' : ' locações') + '. Ela vai substituir tudo o que está neste celular agora.', botoes: [{ label: 'Cancelar' }, { label: 'Restaurar', cls: 'btn-primary', acao: () => {
      COLS.forEach((c) => { real[c] = Array.isArray(d[c]) ? d[c] : []; });
      demo = null; S = real; corrigirTipos(); numerarLocacoes(real); marcarTudo(); salvarLocal(); setTab('inicio'); toast('Cópia restaurada');
    } }] });
  };
  rd.onerror = () => toast('Não foi possível ler o arquivo.');
  rd.readAsText(arq);
}

function pagoDe(id) { return S.pagamentos.reduce((s, p) => s + (p.locacao_id === id ? Number(p.valor) || 0 : 0), 0); }
function locacoes() {
  return S.locacoes.map((l) => Object.assign({}, l, { itens: l.itens || [], valor_pago: pagoDe(l.id) }))
    .sort((a, b) => String(b.data_retirada).localeCompare(String(a.data_retirada)));
}
function produtos() { return S.produtos.slice().sort((a, b) => String(a.tipo).localeCompare(b.tipo) || String(a.nome).localeCompare(b.nome)); }
function clientes() { return S.clientes.slice().sort((a, b) => String(a.nome).localeCompare(b.nome)); }
/* Jogo completo: item próprio, com preço próprio por diária. Usa 1 mesa + 4 cadeiras do estoque. */
const PRECO_JOGO_PADRAO = 12;
/* ---------- Numeração das locações (o recibo usa o mesmo número) ---------- */
const NUM_INICIO_PADRAO = 1001;
function cfgNum() { const c = S.config.find((x) => x.id === 'numeracao') || {}; return { inicio: Number(c.inicio) > 0 ? Math.floor(Number(c.inicio)) : NUM_INICIO_PADRAO }; }
function ordemCriacao(a, b) { return String(a.criado_em || a.data_retirada || '').localeCompare(String(b.criado_em || b.data_retirada || '')) || String(a.id).localeCompare(String(b.id)); }
function proxNumero(st) { st = st || S; const ini = (st.config.find((x) => x.id === 'numeracao') || {}).inicio || NUM_INICIO_PADRAO; return Math.max(Number(ini) - 1, ...st.locacoes.map((l) => Number(l.numero) || 0)) + 1; }
/** Dá número às locações que ainda não têm, pela ordem em que foram criadas. */
function numerarLocacoes(st) {
  const sem = st.locacoes.filter((l) => !l.numero).sort(ordemCriacao);
  if (!sem.length) return false;
  sem.forEach((l) => { l.numero = proxNumero(st); if (st === real) marcar('locacoes', l.id); });
  return true;
}
function renumerarTudo(inicio) {
  const cfg = Object.assign({}, real.config.find((x) => x.id === 'numeracao') || {}, { id: 'numeracao', inicio: inicio });
  real.config = real.config.filter((x) => x.id !== 'numeracao').concat([cfg]);
  real.locacoes.slice().sort(ordemCriacao).forEach((l, i) => { l.numero = inicio + i; });
  marcarTudo(); salvarLocal();
}
function numTxt(l) { return 'Nº ' + pad4(l.numero || l.recibo_numero || 0); }
function cfgJogo() {
  const c = S.config.find((x) => x.id === 'jogo') || {};
  const prods = produtos();
  const mesa = prods.find((p) => p.id === c.mesa_id && p.tipo === 'mesa') || prods.find((p) => p.tipo === 'mesa') || null;
  const cadeira = prods.find((p) => p.id === c.cadeira_id && p.tipo === 'cadeira') || prods.find((p) => p.tipo === 'cadeira') || null;
  const preco = c.preco_jogo != null ? Number(c.preco_jogo) || 0 : PRECO_JOGO_PADRAO;
  return { preco: preco, mesa: mesa, cadeira: cadeira, ok: !!(mesa && cadeira) };
}
/** "Mesa", "MESA redonda" → mesa; "Cadeira…" → cadeira. Só o começo do nome ("Toalha de mesa" fica de fora). */
function tipoPeloNome(nome) { const m = /^\s*(mesas?|cadeiras?)\b/i.exec(String(nome || '')); return m ? (m[1].toLowerCase().startsWith('mesa') ? 'mesa' : 'cadeira') : null; }
function ajudaTipo(t) { return t === 'outro' ? 'Toalhas, tendas, caixas de som… Não entram no jogo completo.' : 'Itens do tipo ' + t + ' entram no jogo completo (1 mesa + ' + R.CADEIRAS_POR_JOGO + ' cadeiras).'; }
/** Se não existe nenhum item do tipo mesa (ou cadeira), mas há um item chamado "Mesa…" (ou "Cadeira…") com outro tipo, corrige o tipo. */
function corrigirTipos() {
  let mudou = false;
  ['mesa', 'cadeira'].forEach((t) => {
    if (real.produtos.some((p) => p.tipo === t)) return;
    real.produtos.forEach((p) => {
      if (tipoPeloNome(p.nome) !== t) return;
      p.tipo = t; mudou = true; marcar('produtos', p.id);
      real.locacoes.forEach((l) => (l.itens || []).forEach((i) => { if (i.produto_id === p.id) { i.produto_tipo = t; marcar('locacoes', l.id); } }));
    });
  });
  if (mudou) salvarLocal();
}
function jogosDe(itens) { const m = (itens || []).find((i) => i.do_jogo && i.produto_tipo === 'mesa'); return m ? Number(m.quantidade) || 0 : 0; }
function avulsosDe(itens) { return (itens || []).filter((i) => !i.do_jogo); }
/** iPhone, iPad e Mac abrem direto o app Mapas; os outros aparelhos, o Google Maps. */
const APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
const MAPAS = APPLE ? 'Mapas' : 'Google Maps';
function mapsUrl(end) { return APPLE ? 'https://maps.apple.com/?q=' + encodeURIComponent(end) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(end); }
/** Telefone no formato brasileiro: (99) 99090-9090 ou (99) 9090-9090. Se não der para reconhecer, fica como foi digitado. */
function fmtTel(t) {
  const orig = String(t || '').trim();
  let d = orig.replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length === 12 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  return orig;
}
/** Estoque livre num dia: desconta o que está com clientes nesse dia (inclui atrasadas). */
function dispDia(prods, locs, dia, hoje) { return R.disponibilidadeProdutos(prods, locs, dia, dia, hoje); }
function pendenteDe(l) { return Math.max(0, (Number(l.valor_total) || 0) - (Number(l.valor_pago) || 0)); }

/* ================= Navegação ================= */
const TABS = [['inicio', 'Início', 'homeVariantOutline'], ['locacoes', 'Locações', 'calendarMonthOutline'], ['estoque', 'Estoque', 'tableFurniture'], ['clientes', 'Clientes', 'accountGroupOutline'], ['financeiro', 'Financeiro', 'cashMultiple']];
const FORMS = new Set(['locacaoForm', 'pagamentoForm', 'produtoForm', 'clienteForm', 'despesaForm']);
let tab = 'inicio', pilha = [];
let filtroLoc = 'todas', mesRef = mesRefAtual();

function atual() { return pilha.length ? pilha[pilha.length - 1] : { view: tab, params: {} }; }
let transicao = 'aba', ultimaTr = null; // como a próxima tela entra: push (vem da direita), pop (volta), aba (cascata)
function ir(view, params) { pilha.push({ view: view, params: params || {} }); transicao = 'push'; render(true); }
function voltar() { pilha.pop(); transicao = 'pop'; render(true); }
function setTab(t, semHash) {
  if (!TABS.some((x) => x[0] === t)) t = 'inicio';
  if (t !== tab || pilha.length) transicao = 'aba';
  tab = t; pilha = [];
  if (!semHash) { try { if (location.hash.slice(1) !== t) location.hash = t; } catch (e) { /* ignora */ } }
  render(true);
}

function render(topo) {
  if (modo === 'carregando') return;
  if (modo === 'login') {
    $('#topbar').innerHTML = ''; $('#banner').innerHTML = ''; $('#tabs').innerHTML = '';
    $('#view').innerHTML = telaLogin();
    if (topo) window.scrollTo(0, 0);
    return;
  }
  const a = atual();
  const tr = transicao; transicao = null; ultimaTr = tr;
  const foto = tr === 'push' || tr === 'pop' ? Mov.foto([$('#topbar'), $('#banner'), $('#view')]) : null;
  const v = VIEWS[a.view](a.params);
  $('#topbar').innerHTML = pilha.length
    ? '<header class="top"><button class="iconbtn" data-act="voltar" aria-label="Voltar">' + ic('arrowLeft', 24) + '</button><h1>' + esc(v.titulo || '') + '</h1></header>'
    : '';
  $('#view').innerHTML = v.html;
  if (v.mount) v.mount();
  montarMapa();
  const nav = $('#tabs');
  if (!nav.querySelector('.in')) nav.innerHTML = '<div class="in">' + TABS.map((t) => '<button data-act="tab" data-tab="' + t[0] + '"><span class="tabico">' + ic(t[2], 24) + '</span><span>' + t[1] + '</span></button>').join('') + '</div>';
  nav.querySelectorAll('[data-tab]').forEach((b) => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  renderBanner();
  if (topo) window.scrollTo(0, 0);
  // animações: troca de tela, cascata, números, pílulas, barra de baixo e gráficos
  if (foto) Mov.trocar(tr, foto, [$('#app')]);
  if (tr === 'aba') Mov.cascata($('#view'));
  Mov.odometros($('#view'), !!tr);
  Mov.pilulas($('#view'));
  Mov.abas(nav);
  if (tr) Mov.graficos($('#view'));
}
function aoMudarDados() {
  if (modo === 'carregando') return;
  if (FORMS.has(atual().view)) return; // não apaga o que a pessoa está digitando
  const y = window.scrollY; render(); window.scrollTo(0, y);
}
function renderBanner() {
  let h = '';
  if (S === demo) h = '<div class="banner info">' + ic('flaskOutline') + '<span>Modo de exemplo: nada é salvo.</span><button class="btn btn-sm btn-outline" data-act="sairDemo">Sair do exemplo</button></div>';
  else if (CELULAR && !INSTALADO && atual().view !== 'instalar') h = '<button class="banner banner-btn" data-act="abrirInstalar">' + ic('alertCircleOutline') + '<span>Aberto pelo navegador, o celular pode apagar o que você cadastrar. Toque aqui para usar pelo ícone.</span>' + ic('chevronRight') + '</button>';
  $('#banner').innerHTML = h;
}

/* ================= Peças visuais ================= */
const ST_LABEL = { futura: 'Futura', ativa: 'Ativa', atrasada: 'Atrasada', concluida: 'Concluída' };
const ST_TONE = { futura: 'neutral', ativa: 'info', atrasada: 'danger', concluida: 'neutral' };
function badge(st) { return '<span class="badge t-' + ST_TONE[st] + '"><i></i>' + ST_LABEL[st] + '</span>'; }
function nJogos(n) { return n + (n === 1 ? ' jogo completo' : ' jogos completos'); }
function itensResumo(itens) {
  const j = jogosDe(itens);
  const partes = avulsosDe(itens).map((i) => i.quantidade + 'x ' + i.produto_nome);
  if (j) partes.unshift(nJogos(j));
  return partes.join(' · ');
}
function vazioBox(texto, icone, acao) { return '<div class="empty">' + (icone ? ic(icone, 26) : '') + '<div>' + esc(texto) + '</div>' + (acao || '') + '</div>'; }
function btn(label, act, opts) {
  opts = opts || {};
  return '<button class="btn ' + (opts.cls || 'btn-primary') + (opts.sm ? ' btn-sm' : '') + '" data-act="' + act + '"' + (opts.id != null ? ' data-id="' + esc(opts.id) + '"' : '') + '>' + (opts.icon ? ic(opts.icon, opts.sm ? 18 : 20) : '') + esc(label) + '</button>';
}

function ficha(l, hoje) {
  const st = R.statusLocacao(l, hoje);
  const pend = pendenteDe(l);
  const prazo = descreverPrazo(l, st, hoje);
  const pc = st === 'atrasada' ? 'c-danger' : (st === 'ativa' && l.data_devolucao_prevista === hoje ? 'c-warn' : '');
  return '<button class="ficha" data-act="abrirLoc" data-id="' + esc(l.id) + '" aria-label="Locação de ' + esc(l.cliente_nome) + '. ' + esc(prazo) + '">' +
    '<div class="ficha-top"><div class="row-between"><span class="ficha-nome">' + esc(l.cliente_nome) + '</span>' + badge(st) + '</div>' +
    '<div class="sub">' + esc(itensResumo(l.itens)) + '</div></div>' +
    '<div class="perfura" aria-hidden="true"></div>' +
    '<div class="ficha-bot"><div class="row-between"><span class="mono muted" style="font-size:14px">' + fmtDM(l.data_retirada) + ' → ' + fmtDM(l.data_devolucao_prevista) + '</span><span class="prazo ' + pc + '">' + esc(prazo) + '</span></div>' +
    '<div class="row-between"><span class="mono" style="font-size:17px">' + money(l.valor_total) + '</span>' +
    (pend > 0 ? '<span class="prazo c-danger">Falta ' + money(pend) + '</span>' : '<span class="prazo c-ok">Pago</span>') + '</div></div></button>';
}

function faixa(prodDisp, locsSt, tipo) {
  const doTipo = prodDisp.filter((p) => p.tipo === tipo);
  const total = doTipo.reduce((s, p) => s + (Number(p.quantidade_total) || 0), 0);
  const livres = doTipo.reduce((s, p) => s + p.disponivel, 0);
  const comp = Math.max(0, total - livres);
  let atr = 0;
  locsSt.forEach((l) => { if (l.status === 'atrasada') l.itens.forEach((i) => { if (i.produto_tipo === tipo) atr += Number(i.quantidade) || 0; }); });
  atr = Math.min(comp, atr);
  return { total: total, livres: livres, atrasadas: atr, noPrazo: comp - atr };
}
function stockBar(titulo, f) {
  const seg = (n, c) => (n > 0 ? '<i style="flex:' + n + ';background:' + c + '"></i>' : '');
  return '<div class="sbar"><div class="sbar-head"><span class="sbar-title">' + titulo + '</span><span style="font-size:13.5px;color:var(--nightSoft)"><span class="mono" style="color:#fff;font-size:15px">' + f.livres + '</span> livres de <span class="mono">' + f.total + '</span></span></div>' +
    '<div class="sbar-track">' + seg(f.livres, 'var(--signal)') + seg(f.noPrazo, 'rgba(255,255,255,.4)') + seg(f.atrasadas, '#FF8A7E') + '</div>' +
    '<div class="legend"><span><b style="background:var(--signal)"></b>' + f.livres + ' livres</span><span><b style="background:rgba(255,255,255,.4)"></b>' + f.noPrazo + ' alugadas</span>' +
    (f.atrasadas > 0 ? '<span><b style="background:#FF8A7E"></b>' + f.atrasadas + ' atrasadas</span>' : '') + '</div></div>';
}
/** O endereço inteiro é o link: um toque abre direto no app de mapas. */
function enderecoLink(end) {
  return '<a class="addr" target="_blank" rel="noopener" href="' + esc(mapsUrl(end)) + '" aria-label="Abrir ' + esc(end) + ' no ' + MAPAS + '">' +
    '<span class="addr-ico">' + ic('mapMarkerOutline', 22) + '</span><span class="grow"><span class="addr-txt">' + esc(end) + '</span><span class="addr-sub">Abrir no ' + MAPAS + '</span></span>' + ic('chevronRight', 22) + '</a>';
}
function linha(label, valor, o) {
  o = o || {};
  return '<div class="srow compact" style="justify-content:space-between"><span class="muted" style="font-size:14.5px">' + esc(label) + '</span><span class="' + (o.mono ? 'mono' : '') + '" style="text-align:right;font-weight:' + (o.forte ? 700 : 500) + ';font-size:' + (o.forte ? 17 : 14.5) + 'px;' + (o.cor ? 'color:' + o.cor : '') + '">' + esc(valor) + '</span></div>';
}
function naoEncontrado(titulo) { return { titulo: titulo, html: vazioBox('Este registro não existe mais. Ele pode ter sido excluído.', 'alertCircleOutline', btn('Voltar', 'voltar', { cls: 'btn-outline', sm: true })) }; }

/* ================= Agenda (calendário de saídas e voltas) ================= */
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const SEMANA_EXT = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
let agMes = mesRefAtual(), agDia = null, agVer = 'semana', agSem = null;
function inicioSemana(d) { return addDias(d, -new Date(d + 'T00:00:00').getDay()); }
function diaMesCurto(d) { return Number(d.slice(8)) + ' ' + MESES[Number(d.slice(5, 7)) - 1].slice(0, 3); }
/** Encerrada antes de sair (devolução registrada antes da retirada): não conta como saída. */
function cancelada(l) { return !!(l.data_devolucao_real && l.data_devolucao_real < l.data_retirada); }
function diaDeVolta(l) { return l.data_devolucao_real || l.data_devolucao_prevista; }
function saemNo(locs, d) { return locs.filter((l) => l.data_retirada === d && !cancelada(l)); }
function voltamNo(locs, d) { return locs.filter((l) => diaDeVolta(l) === d && !cancelada(l)); }
function somaJogos(ls) { return ls.reduce((s, l) => s + jogosDe(l.itens), 0); }
function diaExtenso(d, hoje) {
  const dt = new Date(d + 'T00:00:00');
  const base = SEMANA_EXT[dt.getDay()] + ', ' + dt.getDate() + ' de ' + MESES[dt.getMonth()];
  if (d === hoje) return 'Hoje, ' + base;
  if (d === addDias(hoje, 1)) return 'Amanhã, ' + base;
  return base.charAt(0).toUpperCase() + base.slice(1);
}
function contaTxt(n, ls) {
  if (n) return n + (n === 1 ? ' jogo' : ' jogos');
  return ls.length === 1 ? '1 locação' : ls.length + ' locações';
}
/** Linha compacta de uma locação na agenda; o endereço vira um botão do Maps ao lado. */
function linhaAgenda(l, hoje, tipo) {
  const j = jogosDe(l.itens);
  const st = R.statusLocacao(l, hoje);
  let nota = '';
  if (tipo === 'volta' && l.data_devolucao_real) nota = '<span class="ag-ok">' + ic('checkCircleOutline', 16) + 'Já voltou</span>';
  else if (tipo === 'volta' && st === 'atrasada') nota = '<span class="ag-atr">Atrasada</span>';
  else if (tipo === 'atrasada') nota = '<span class="ag-atr">Desde ' + fmtDM(l.data_devolucao_prevista) + '</span>';
  else if (tipo === 'sai') nota = '<span class="muted">até ' + fmtDM(l.data_devolucao_prevista) + '</span>';
  return '<div class="ag-row"><button class="ag-main" data-act="abrirLoc" data-id="' + esc(l.id) + '">' +
    '<span class="ag-q mono' + (j ? '' : ' ag-q0') + '">' + (j || '·') + '</span>' +
    '<span class="grow"><span class="ag-nome">' + esc(l.cliente_nome) + '</span><span class="ag-sub">' + esc(itensResumo(l.itens)) + '</span>' + (nota ? '<span class="ag-nota">' + nota + '</span>' : '') + '</span></button>' +
    (l.endereco ? '<a class="ag-map" target="_blank" rel="noopener" href="' + esc(mapsUrl(l.endereco)) + '" aria-label="Abrir endereço de ' + esc(l.cliente_nome) + ' no ' + MAPAS + '">' + ic('mapMarkerOutline', 22) + '</a>' : '') + '</div>';
}
function agenda(prods, locs, hoje) {
  const sel = agDia || hoje;
  const semana = agVer === 'semana';
  if (!agSem) agSem = inicioSemana(sel);
  const [y, m0] = agMes.split('-').map(Number);
  const primeiro = new Date(y, m0 - 1, 1), nDias = new Date(y, m0, 0).getDate();
  const temEstoque = cfgJogo().ok;
  const dias = [];
  let cel = '';
  if (semana) for (let k = 0; k < 7; k++) dias.push(addDias(agSem, k));
  else {
    for (let k = 0; k < primeiro.getDay(); k++) cel += '<span class="cal-v" aria-hidden="true"></span>';
    for (let n = 1; n <= nDias; n++) dias.push(agMes + '-' + pad(n));
  }
  for (const d of dias) {
    const n = Number(d.slice(8)), m = Number(d.slice(5, 7));
    const s = saemNo(locs, d), v = voltamNo(locs, d);
    const js = somaJogos(s), jv = somaJogos(v);
    const futuro = d >= hoje;
    const livres = futuro && temEstoque ? R.resumoEstoque(dispDia(prods, locs, d, hoje)).jogosCompletos : null;
    const cls = ['cal-d'];
    if (d === hoje) cls.push('hoje');
    if (d === sel) cls.push('sel');
    if (!futuro) cls.push('passou');
    if (livres === 0) cls.push('lotado');
    const partes = [];
    if (s.length) partes.push((js ? js : s.length) + (js ? ' jogos saem' : ' saídas'));
    if (v.length) partes.push((jv ? jv : v.length) + (jv ? ' jogos voltam' : ' voltas'));
    if (livres === 0) partes.push('sem jogos livres');
    cel += '<button class="' + cls.join(' ') + '" data-act="agDia" data-d="' + d + '" aria-pressed="' + (d === sel) + '" aria-label="' + n + ' de ' + MESES[m - 1] + (partes.length ? ': ' + partes.join(', ') : '') + '">' +
      '<span class="cal-n">' + n + '</span>' +
      '<span class="cal-m">' + (s.length ? '<i class="m-sai">' + (js || '•') + '</i>' : '') + (v.length ? '<i class="m-volta">' + (jv || '•') + '</i>' : '') + '</span></button>';
  }
  let h = '<section class="section agenda" aria-label="Agenda"><div class="ag-head"><h2 class="sec" style="margin:0">Agenda</h2>' +
    '<div class="ag-nav"><button class="iconbtn" data-act="agAnt" aria-label="' + (semana ? 'Semana anterior' : 'Mês anterior') + '">' + ic('chevronLeft', 22) + '</button>' +
    '<span class="ag-mes">' + (semana ? diaMesCurto(agSem) + ' – ' + diaMesCurto(addDias(agSem, 6)) : mesLabel(agMes)) + '</span>' +
    '<button class="iconbtn" data-act="agProx" aria-label="' + (semana ? 'Próxima semana' : 'Próximo mês') + '">' + ic('chevronRight', 22) + '</button></div></div>' +
    '<div class="cal"><div class="cal-sem" aria-hidden="true">' + SEMANA.map((x) => '<span>' + x.charAt(0) + '</span>').join('') + '</div>' +
    '<div class="cal-g">' + cel + '</div>' +
    '<div class="cal-leg"><span><i class="m-sai">3</i>jogos que saem</span><span><i class="m-volta">3</i>jogos que voltam</span><span><i class="m-lot"></i>sem jogos livres</span></div></div>';
  const longe = sel !== hoje || (semana ? agSem !== inicioSemana(hoje) : agMes !== mesRefAtual());
  h += '<div class="ag-acoes"><button class="btn btn-ghost btn-sm" data-act="agVer">' + ic('calendarMonthOutline', 18) + (semana ? 'Ver mês' : 'Ver semana') + '</button>' +
    (longe ? '<button class="btn btn-ghost btn-sm" data-act="agHoje">' + ic('calendarToday', 18) + 'Voltar para hoje</button>' : '') + '</div>';
  h += detalheDia(prods, locs, sel, hoje) + '</section>';
  return h;
}
function detalheDia(prods, locs, d, hoje) {
  const s = saemNo(locs, d).sort((a, b) => String(a.cliente_nome).localeCompare(b.cliente_nome));
  const v = voltamNo(locs, d).sort((a, b) => String(a.cliente_nome).localeCompare(b.cliente_nome));
  const atr = d === hoje ? locs.filter((l) => R.statusLocacao(l, hoje) === 'atrasada' && !v.includes(l)) : [];
  const futuro = d >= hoje;
  const cj = cfgJogo();
  let livresTxt = '–', livresSub = '';
  if (futuro && cj.ok) {
    const r = R.resumoEstoque(dispDia(prods, locs, d, hoje));
    livresTxt = String(r.jogosCompletos);
    livresSub = r.jogosCompletos === 1 ? 'jogo livre' : 'jogos livres';
  } else if (!futuro) livresSub = 'dia que passou';
  else livresSub = 'cadastre mesa e cadeira';
  const js = somaJogos(s), jv = somaJogos(v);
  let h = '<div class="dia-det"><h3 class="dia-tit">' + esc(diaExtenso(d, hoje)) + '</h3>' +
    '<div class="dia-num"><div><b class="mono">' + (s.length ? (js || s.length) : 0) + '</b><span>' + (js || !s.length ? 'saem' : (s.length === 1 ? 'saída' : 'saídas')) + '</span></div>' +
    '<div><b class="mono">' + (v.length ? (jv || v.length) : 0) + '</b><span>' + (jv || !v.length ? 'voltam' : (v.length === 1 ? 'volta' : 'voltas')) + '</span></div>' +
    '<div class="' + (livresTxt === '0' ? 'zero' : '') + '"><b class="mono">' + livresTxt + '</b><span>' + livresSub + '</span></div></div>';
  if (s.length) h += '<div class="ag-grupo"><div class="ag-gt">' + ic('trayArrowUp', 18) + 'Saem · ' + contaTxt(js, s) + '</div>' + s.map((l) => linhaAgenda(l, hoje, 'sai')).join('') + '</div>';
  if (v.length) h += '<div class="ag-grupo"><div class="ag-gt">' + ic('trayArrowDown', 18) + 'Voltam · ' + contaTxt(jv, v) + '</div>' + v.map((l) => linhaAgenda(l, hoje, 'volta')).join('') + '</div>';
  if (atr.length) h += '<div class="ag-grupo"><div class="ag-gt c-danger">' + ic('alertCircleOutline', 18) + 'Atrasadas, ainda com o cliente</div>' + atr.map((l) => linhaAgenda(l, hoje, 'atrasada')).join('') + '</div>';
  if (!s.length && !v.length && !atr.length) h += '<p class="ag-vazio">Nada sai nem volta neste dia.</p>';
  if (futuro) h += btn(d === hoje ? 'Nova locação para hoje' : 'Nova locação neste dia', 'novaLocDia', { cls: 'btn-outline btn-block', icon: 'plus', id: d });
  return h + '</div>';
}

/* ================= Peças (jogos já abertos em mesas e cadeiras) ================= */
function plural(nome, n) {
  const s = String(nome || '').trim(); if (n === 1 || !s) return s;
  const i = s.indexOf(' '), w = i < 0 ? s : s.slice(0, i), resto = i < 0 ? '' : s.slice(i);
  const caps = w === w.toUpperCase() && /[A-ZÀ-Ý]/.test(w);
  let p = w;
  if (/[aeiouáéíóúâêôãõ]$/i.test(w)) p = w + (caps ? 'S' : 's');
  else if (/[rz]$/i.test(w)) p = w + (caps ? 'ES' : 'es');
  return p + resto;
}
/** Soma as peças de várias locações por item do estoque: mesas, depois cadeiras, depois o resto. */
function pecasDe(lista) {
  const m = new Map();
  lista.forEach((l) => (l.itens || []).forEach((i) => {
    const k = i.produto_id || i.produto_nome; const q = Number(i.quantidade) || 0; if (!q) return;
    const a = m.get(k) || { chave: k, nome: i.produto_nome, tipo: i.produto_tipo, qtd: 0 }; a.qtd += q; m.set(k, a);
  }));
  const ord = { mesa: 0, cadeira: 1 };
  return [...m.values()].sort((a, b) => ((ord[a.tipo] ?? 2) - (ord[b.tipo] ?? 2)) || String(a.nome).localeCompare(String(b.nome)));
}
function pecasTxt(ps) { return ps.map((p) => p.qtd + ' ' + plural(p.nome, p.qtd).toLowerCase()).join(' · '); }

/** Qual lista de conferência a locação mostra hoje: 'carga' (dia da entrega ou véspera), 'volta' (dia do recolhimento, véspera ou atrasada) ou nada. */
function modoConferencia(l, hoje) {
  if (l.data_devolucao_real || cancelada(l)) return null;
  if (!l.entregue_em && hoje >= addDias(l.data_retirada, -1) && hoje <= l.data_retirada) return 'carga';
  if (hoje >= l.data_retirada && hoje >= addDias(l.data_devolucao_prevista, -1)) return 'volta';
  return null;
}
function blocoConferencia(l, hoje) {
  const modo = modoConferencia(l, hoje); if (!modo) return '';
  const ps = pecasDe([l]); if (!ps.length) return '';
  const marc = ((l.conf || {})[modo]) || {};
  const feitos = ps.filter((p) => marc[p.chave]).length, tudo = feitos === ps.length;
  const titulo = modo === 'carga' ? 'Conferir carga' : 'Conferir o que voltou';
  return '<section class="conf' + (tudo ? ' ok' : '') + '" aria-label="' + titulo + '"><div class="conf-head"><h2>' + titulo + '</h2><span class="muted" role="status">' + feitos + ' de ' + ps.length + '</span></div>' +
    ps.map((p, i) => '<button class="conf-it' + (marc[p.chave] ? ' on' : '') + (ckNovo === l.id + '|' + modo + '|' + p.chave ? ' novo' : '') + (ckOnda === l.id + '|' + modo ? ' onda' : '') + '" style="--i:' + i + '" data-act="conferir" data-id="' + esc(l.id) + '" data-lista="' + modo + '" data-k="' + esc(p.chave) + '" aria-pressed="' + !!marc[p.chave] + '">' +
      caixaCk(marc[p.chave]) + '<span class="conf-nm">' + esc(plural(p.nome, p.qtd)) + '</span><span class="conf-q">' + p.qtd + '</span></button>').join('') +
    (tudo ? '<div class="conf-fim">' + ic('checkCircleOutline', 20) + (modo === 'carga' ? 'Tudo conferido, pode sair' : 'Tudo voltou certinho') + '</div>' : '') + '</section>';
}
function cargaDoDia(r) {
  const sai = pecasDe(r.ent), volta = pecasDe(r.rec);
  if (!sai.length && !volta.length) return '';
  const grande = (ps) => ps.map((p) => '<span class="cg-i"><b data-odo="cg:' + esc(p.chave) + '">' + p.qtd + '</b> ' + esc(plural(p.nome, p.qtd).toLowerCase()) + '</span>').join('');
  return '<div class="carga">' + (sai.length ? '<div class="lbl-s">Carregar hoje · ' + (r.ent.length === 1 ? '1 entrega' : r.ent.length + ' entregas') + '</div><div class="cg">' + grande(sai) + '</div>' : '') +
    (volta.length ? '<div class="lbl-s"' + (sai.length ? ' style="margin-top:8px"' : '') + '>Voltam hoje: ' + esc(pecasTxt(volta)) + '</div>' : '') + '</div>';
}

/* ================= Pizza do Financeiro ================= */
const CORES_PIZZA = ['#D85A30', '#BA7517', '#534AB7', '#D4537E', '#378ADD', '#888780'];
let pzSel = null; // fatia aberta na pizza do Financeiro
/** Fatias de um mês: lucro, falta pagar e cada categoria de despesa (agrupando nomes iguais). */
function fatiasMes(mes) {
  const recebido = S.pagamentos.filter((p) => String(p.data).slice(0, 7) === mes).reduce((s, p) => s + (Number(p.valor) || 0), 0);
  const desp = S.despesas.filter((d) => String(d.data).slice(0, 7) === mes);
  const devendo = locacoes().filter((l) => String(l.data_retirada).slice(0, 7) === mes && pendenteDe(l) > 0);
  const falta = devendo.reduce((s, l) => s + pendenteDe(l), 0);
  const cat = new Map();
  desp.forEach((d) => {
    const nome = String(d.categoria || 'Despesa').trim() || 'Despesa', k = 'c:' + norm(nome);
    const x = cat.get(k) || { k: k, nome: nome, v: 0, itens: [] }; x.v += Number(d.valor) || 0; x.itens.push(d); cat.set(k, x);
  });
  const gastos = desp.reduce((s, d) => s + (Number(d.valor) || 0), 0);
  return { recebido: recebido, gastos: gastos, falta: falta, devendo: devendo, cats: [...cat.values()].filter((x) => x.v > 0).sort((a, b) => b.v - a.v) };
}
function arcoPizza(a0, a1, r0, r1) {
  const p = (a, r) => (100 + r * Math.cos(a)).toFixed(2) + ',' + (100 + r * Math.sin(a)).toFixed(2);
  const L = a1 - a0 > Math.PI ? 1 : 0;
  return 'M' + p(a0, r1) + 'A' + r1 + ',' + r1 + ' 0 ' + L + ' 1 ' + p(a1, r1) + 'L' + p(a1, r0) + 'A' + r0 + ',' + r0 + ' 0 ' + L + ' 0 ' + p(a0, r0) + 'Z';
}
function msgCobranca(l) {
  const n = primeiroNome(l.cliente_nome);
  return 'Olá' + (n ? ', ' + n : '') + ', tudo bem? Ficou um valor de ' + money(pendenteDe(l)) + ' em aberto da locação de ' + fmtDM(l.data_retirada) + '. Quando puder, me avisa por aqui. Obrigado!';
}
function pizzaFinanceiro() {
  const F = fatiasMes(mesRef), A = fatiasMes(mesAdj(mesRef, -1));
  let fat = F.cats.map((x) => ({ k: x.k, nome: x.nome, v: x.v, itens: x.itens }));
  if (fat.length > 6) { const resto = fat.slice(5); fat = fat.slice(0, 5).concat([{ k: 'outras', nome: 'Outras despesas', v: resto.reduce((s, x) => s + x.v, 0), itens: [].concat(...resto.map((x) => x.itens)) }]); }
  fat.forEach((x, i) => { x.cor = CORES_PIZZA[i]; x.despesa = true; const a = A.cats.find((y) => y.k === x.k); x.ant = x.k === 'outras' ? null : (a ? a.v : 0); });
  const lucro = F.recebido - F.gastos;
  if (F.recebido <= 0 && F.gastos <= 0 && F.falta <= 0) { pzSel = null; return ''; }
  if (F.falta > 0) fat.unshift({ k: 'falta', nome: 'Falta pagar', v: F.falta, cor: '#EF9F27', ant: A.falta });
  if (lucro > 0) fat.unshift({ k: 'lucro', nome: 'Lucro', v: lucro, cor: 'var(--ok)', ant: A.recebido - A.gastos, bomSobe: true });
  const total = fat.reduce((s, x) => s + x.v, 0);
  if (!fat.some((x) => x.k === pzSel)) pzSel = null;
  const sel = fat.find((x) => x.k === pzSel);
  // fatias desenhadas em SVG: cada uma é um botão
  let a = -Math.PI / 2, svg = '';
  fat.forEach((x) => {
    const a1 = a + x.v / total * Math.PI * 2, m = (a + a1) / 2, on = x === sel;
    const dx = on ? 7 * Math.cos(m) : 0, dy = on ? 7 * Math.sin(m) : 0, fim = fat.length > 1 ? a1 - 0.012 : a1 - 0.0001;
    svg += '<path class="pz-f" data-act="pzSel" data-k="' + esc(x.k) + '" role="button" tabindex="0" aria-pressed="' + on + '" aria-label="' + esc(x.nome + ', ' + money(x.v) + ', ' + Math.round(x.v / total * 100) + '%') + '" d="' + arcoPizza(a, fim, on ? 52 : 56, on ? 97 : 91) + '" fill="' + x.cor + '" opacity="' + (!sel || on ? 1 : 0.3) + '" transform="translate(' + dx.toFixed(2) + ',' + dy.toFixed(2) + ')"></path>';
    a = a1;
  });
  const meio = sel
    ? '<b class="mono">' + money(sel.v) + '</b><span>' + esc(sel.nome) + ' · ' + Math.round(sel.v / total * 100) + '%</span>'
    : (lucro >= 0 ? '<b class="mono">' + money(F.recebido + F.falta) + '</b><span>toque numa fatia</span>' : '<b class="mono c-danger">' + money(-lucro) + '</b><span>de prejuízo</span>');
  let h = '<section class="section"><h2 class="sec">Para onde foi o dinheiro</h2><div class="sheet pizza">' +
    '<div class="pz-w"><svg viewBox="0 0 200 200" class="pz-svg" aria-label="Pizza do mês">' + svg + '</svg><div class="pz-c">' + meio + '</div></div>' +
    '<div class="pz-lg">' + fat.map((x) => '<button class="pz-row' + (x === sel ? ' on' : sel ? ' off' : '') + '" data-act="pzSel" data-k="' + esc(x.k) + '" aria-pressed="' + (x === sel) + '"><i style="background:' + x.cor + '"></i><span class="pz-nm">' + esc(x.nome) + '</span><b class="mono">' + money(x.v) + '</b><span class="pz-pc">' + Math.round(x.v / total * 100) + '%</span></button>').join('') + '</div>';
  if (sel) h += detalheFatia(sel, F, lucro);
  else {
    if (lucro < 0) h += '<p class="help" style="margin:10px 0 0">As despesas passaram do que entrou no mês, por isso não há fatia de lucro.</p>';
    if (F.falta > 0) h += '<p class="help" style="margin:10px 0 0">"Falta pagar" ainda não entrou no caixa: quando o cliente pagar, vira lucro.</p>';
  }
  return h + '</div></section>';
}
function detalheFatia(x, F, lucro) {
  const antNome = mesLabel(mesAdj(mesRef, -1)).split(' ')[0].toLowerCase();
  let cmp = '';
  if (x.ant != null) {
    if (x.k === 'lucro' && x.ant < 0) cmp = '<span class="pz-cmp bom">Em ' + antNome + ' houve prejuízo de ' + money(-x.ant) + '</span>';
    else if (!x.ant) cmp = '<span class="pz-cmp">Não teve em ' + antNome + '</span>';
    else {
      const dif = Math.round((x.v - x.ant) / Math.abs(x.ant) * 100);
      if (dif === 0) cmp = '<span class="pz-cmp">Igual a ' + antNome + '</span>';
      else { const bom = x.bomSobe ? dif > 0 : dif < 0; cmp = '<span class="pz-cmp ' + (bom ? 'bom' : 'ruim') + '">' + (dif > 0 ? '▲' : '▼') + ' ' + Math.abs(dif) + '% em relação a ' + antNome + ' (' + money(x.ant) + ')</span>'; }
    }
  }
  let linhas = '';
  if (x.k === 'lucro') linhas = '<div class="pz-it"><span>Recebido no mês</span><b class="mono">' + money(F.recebido) + '</b></div><div class="pz-it"><span>Despesas do mês</span><b class="mono c-danger">− ' + money(F.gastos) + '</b></div><div class="pz-it"><span><b>Lucro</b></span><b class="mono">' + money(lucro) + '</b></div>';
  else if (x.k === 'falta') linhas = F.devendo.slice().sort((a, b) => pendenteDe(b) - pendenteDe(a)).map((l) => '<div class="pz-it"><button class="pz-ab" data-act="abrirLoc" data-id="' + esc(l.id) + '"><span class="pz-nome">' + esc(l.cliente_nome) + '</span><span class="muted"> · entrega ' + fmtDM(l.data_retirada) + '</span></button><b class="mono">' + money(pendenteDe(l)) + '</b>' +
    (l.cliente_telefone ? '<a class="pz-wa" target="_blank" rel="noopener" href="' + esc(waLink(l.cliente_telefone, msgCobranca(l))) + '" aria-label="Cobrar ' + esc(l.cliente_nome) + ' no WhatsApp">' + ic('whatsapp', 22) + '</a>' : '') + '</div>').join('');
  else linhas = x.itens.slice().sort((a, b) => String(a.data).localeCompare(String(b.data))).map((d) => '<div class="pz-it"><button class="pz-ab" data-act="editDespesa" data-id="' + esc(d.id) + '"><span class="mono">' + fmtDM(d.data) + '</span><span class="muted"> · ' + esc(d.descricao || d.categoria || 'Despesa') + '</span></button><b class="mono">' + money(d.valor) + '</b></div>').join('');
  const dica = x.k === 'falta' ? 'Toque no cliente para abrir a locação, ou no ícone para cobrar no WhatsApp.' : x.k === 'lucro' ? 'Recebido menos as despesas do mês.' : 'Toque numa despesa para editar.';
  return '<div class="pz-det"><div class="pz-det-h"><b>' + esc(x.nome) + '</b><button class="btn btn-ghost btn-sm" data-act="pzSel" data-k="' + esc(x.k) + '">Fechar</button></div>' + cmp + '<div class="pz-lista">' + linhas + '</div><p class="help" style="margin:8px 0 0">' + dica + '</p></div>';
}

/* ================= Carimbo do recibo (preto, com falhas de tinta) ================= */
function sorteio(semente) { let s = 0; String(semente).split('').forEach((c) => { s = (s * 31 + c.charCodeAt(0)) >>> 0; }); s = s || 1234567; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function carimbo(r, esc3) {
  const S = 172, c = S / 2, cv = document.createElement('canvas');
  cv.width = S * esc3; cv.height = S * esc3;
  const g = cv.getContext('2d'); g.scale(esc3, esc3);
  const TINTA = '#1A1814';
  g.translate(c, c); g.rotate(-7 * Math.PI / 180); g.translate(-c, -c);
  g.strokeStyle = TINTA; g.fillStyle = TINTA;
  g.lineWidth = 3.8; g.beginPath(); g.arc(c, c, 80, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.4; g.beginPath(); g.arc(c, c, 57, 0, Math.PI * 2); g.stroke();
  const arco = (txt, raio, fonte, espaco, emCima) => {
    g.font = fonte; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const ls = txt.split('').map((ch) => g.measureText(ch).width + espaco);
    const tot = ls.reduce((a, b) => a + b, 0) - espaco, span = tot / raio;
    let a = emCima ? -Math.PI / 2 - span / 2 : Math.PI / 2 + span / 2;
    txt.split('').forEach((ch, i) => {
      const meio = (ls[i] - espaco) / 2 / raio;
      const ang = emCima ? a + meio : a - meio;
      g.save(); g.translate(c + raio * Math.cos(ang), c + raio * Math.sin(ang)); g.rotate(emCima ? ang + Math.PI / 2 : ang - Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
      a = emCima ? a + ls[i] / raio : a - ls[i] / raio;
    });
  };
  arco("BATALHA'S LOCAÇÕES", 62, '700 12px ' + F_MARCA, 1.3, true);
  arco(String(r.emitido || '').replace(/\//g, ' · '), 74.5, '700 11px ' + F_MARCA, 1.6, false);
  const estrela = (x, y, R0) => { g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? R0 * 0.45 : R0, an = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + rr * Math.cos(an), y + rr * Math.sin(an)); } g.closePath(); g.fill(); };
  estrela(c - 68.5, c, 4.6); estrela(c + 68.5, c, 4.6);
  g.textAlign = 'center'; g.font = '600 9.5px ' + F_MARCA;
  g.save(); g.translate(c, c - 12); const sp = 'R E C I B O'; g.fillText(sp, 0, 0); g.restore();
  g.font = '700 21px ' + F_NOTA; g.fillText('Nº ' + r.numero, c, c + 15);
  // falhas de tinta: pontinhos, riscos e um lado um pouco mais fraco
  const rnd = sorteio('carimbo' + r.numero);
  g.setTransform(esc3, 0, 0, esc3, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 1200; k++) { g.globalAlpha = 0.35 + rnd() * 0.65; g.beginPath(); g.arc(rnd() * S, rnd() * S, 0.25 + rnd() * rnd() * 1.6, 0, Math.PI * 2); g.fill(); }
  for (let k = 0; k < 7; k++) { g.globalAlpha = 0.25 + rnd() * 0.4; g.lineWidth = 0.6 + rnd() * 1.4; g.beginPath(); const x0 = rnd() * S, y0 = rnd() * S; g.moveTo(x0, y0); g.lineTo(x0 + (rnd() - 0.5) * 70, y0 + (rnd() - 0.5) * 18); g.stroke(); }
  const lado = g.createLinearGradient(0, 0, S, S * 0.6); lado.addColorStop(0, 'rgba(0,0,0,0)'); lado.addColorStop(0.65, 'rgba(0,0,0,0)'); lado.addColorStop(1, 'rgba(0,0,0,0.38)');
  g.globalAlpha = 1; g.fillStyle = lado; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  return { cv: cv, S: S };
}

/* ================= Rota do dia (entregas e recolhimentos) ================= */
function rotaDe(locs, d, hoje) {
  const nome = (a, b) => String(a.cliente_nome).localeCompare(String(b.cliente_nome));
  const ent = saemNo(locs, d).sort(nome);
  const rec = voltamNo(locs, d);
  if (d === hoje) locs.forEach((l) => { if (!rec.includes(l) && R.statusLocacao(l, hoje) === 'atrasada') rec.push(l); });
  rec.sort(nome);
  // O que já foi feito desce para o fim da lista.
  const ordem = (feito) => (a, b) => (feito(a) - feito(b));
  ent.sort(ordem((l) => (l.entregue_em ? 1 : 0)));
  rec.sort(ordem((l) => (l.data_devolucao_real ? 1 : 0)));
  return { ent: ent, rec: rec };
}
function linhaRota(l, tipo, hoje, comBotao) {
  const pend = pendenteDe(l);
  const feito = tipo === 'ent' ? !!l.entregue_em : !!l.data_devolucao_real;
  const atrasada = tipo === 'rec' && !feito && R.statusLocacao(l, hoje) === 'atrasada';
  const j = jogosDe(l.itens);
  let notas = '';
  if (atrasada) notas += '<span class="ag-atr">Atrasada desde ' + fmtDM(l.data_devolucao_prevista) + '</span>';
  if (pend > 0) notas += '<span class="ag-atr nw">Falta ' + money(pend).replace(/\s/g, '\u00a0') + '</span>';
  const acao = tipo === 'ent' ? 'Entregue' : 'Recolhido';
  return '<div class="ag-row rota-row' + (feito ? ' feito' : '') + '"><button class="ag-main" data-act="abrirLoc" data-id="' + esc(l.id) + '">' +
    '<span class="ag-q mono' + (j ? '' : ' ag-q0') + '">' + (j || '·') + '</span>' +
    '<span class="grow"><span class="ag-nome">' + esc(l.cliente_nome) + '</span><span class="ag-sub">' + esc(l.endereco || itensResumo(l.itens)) + '</span>' +
    (notas ? '<span class="ag-nota rota-notas">' + notas + '</span>' : '') + '</span></button>' +
    (l.cliente_telefone && (comBotao || tipo === 'ent') ? '<a class="ag-map ag-wa" target="_blank" rel="noopener" data-act="waRota" data-id="' + esc(l.id) + '" data-tipo="' + tipo + '"' + (comBotao ? '' : ' data-vespera="1"') + ' href="' + esc(waLink(l.cliente_telefone, msgRota(l, tipo, !comBotao))) + '" aria-label="' + (comBotao ? 'Avisar ' + esc(l.cliente_nome) + ' no WhatsApp que você está indo ' + (tipo === 'ent' ? 'entregar' : 'recolher') : 'Confirmar com ' + esc(l.cliente_nome) + ' no WhatsApp ' + (tipo === 'ent' ? 'a entrega' : 'o recolhimento') + ' de amanhã') + '">' + ic('whatsapp', 22) + '</a>' : '') +
    (l.endereco ? '<a class="ag-map" target="_blank" rel="noopener" href="' + esc(mapsUrl(l.endereco)) + '" aria-label="Abrir endereço de ' + esc(l.cliente_nome) + ' no ' + MAPAS + '">' + ic('mapMarkerOutline', 22) + '</a>' : '') +
    (comBotao ? botaoRota(l, tipo, feito, acao) : '') + '</div>';
}
/** Mensagens prontas do botão de WhatsApp da rota. Só o primeiro nome, e a saudação muda com a hora. */
function saudacao() { const h = new Date().getHours(); return h < 12 ? 'bom dia' : h < 18 ? 'boa tarde' : 'boa noite'; }
function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }
function msgRota(l, tipo, vespera) {
  const n = primeiroNome(l.cliente_nome), oi = 'Olá' + (n ? ', ' + n : '');
  if (vespera) return tipo === 'ent'
    ? oi + ', ' + saudacao() + '! Tudo bem? Passando para confirmar a entrega dos jogos de mesas amanhã. Tudo certo por aí?'
    : oi + ', ' + saudacao() + '! Tudo bem? Passando para avisar que amanhã vou recolher os jogos de mesas. Tudo certo?';
  return tipo === 'ent'
    ? oi + ', tudo bem? Estou saindo agora para entregar os jogos de mesas. Chego em breve!'
    : oi + ', ' + saudacao() + '! Tudo bem? Estou indo agora recolher os jogos de mesas. Chego em breve!';
}
/** A lista daquela etapa já foi toda conferida (ou a locação não tem itens)? */
function conferido(l, modo) { const ps = pecasDe([l]), m = ((l.conf || {})[modo]) || {}; return ps.every((p) => m[p.chave]); }
function botaoRota(l, tipo, feito, acao) {
  const modo = tipo === 'ent' ? 'carga' : 'volta';
  if (!feito && !conferido(l, modo)) return '<button class="rota-btn conferir" data-act="conferirRota" data-id="' + esc(l.id) + '" data-lista="' + modo + '" aria-label="Conferir ' + (tipo === 'ent' ? 'carga' : 'o que voltou') + ': ' + esc(l.cliente_nome) + '">' + ic('clipboardCheckOutline', 18) + 'Conferir</button>';
  return '<button class="rota-btn" data-act="' + (tipo === 'ent' ? 'marcarEntregue' : 'marcarRecolhido') + '" data-id="' + esc(l.id) + '" aria-pressed="' + feito + '" aria-label="' + acao + ': ' + esc(l.cliente_nome) + '">' + (feito ? ic('check', 18) : '') + acao + '</button>';
}
function contaRota(r) {
  const p = [];
  if (r.ent.length) p.push(r.ent.length === 1 ? '1 Entrega' : r.ent.length + ' Entregas');
  if (r.rec.length) p.push(r.rec.length === 1 ? '1 Recolhimento' : r.rec.length + ' Recolhimentos');
  return p.join(', ');
}
function rotaHoje(locs, hoje) {
  const r = rotaDe(locs, hoje, hoje);
  const total = r.ent.length + r.rec.length;
  const feitos = r.ent.filter((l) => l.entregue_em).length + r.rec.filter((l) => l.data_devolucao_real).length;
  const dt = new Date(hoje + 'T00:00:00');
  let h = '<section class="rota" aria-label="Rota de hoje"><div class="rota-head"><h2 class="rota-tit">Rota de hoje</h2><span class="muted">' + SEMANA_EXT[dt.getDay()] + ', ' + dt.getDate() + ' de ' + MESES[dt.getMonth()] + '</span></div>';
  if (!total) h += '<p class="rota-vazia">Nada para entregar ou recolher hoje.</p>';
  else {
    h += '<button class="mapa-toggle" data-act="exibirMapa" role="switch" aria-checked="' + exibirMapa() + '"><span>' + ic('mapMarkerOutline', 18) + 'Exibir mapa</span><span class="sw" aria-hidden="true"></span></button>';
    h += (visualNovo() ? cartaoProxima(hoje) : '') + (exibirMapa() ? blocoMapaMini(planoRota(hoje)) : '') + cargaDoDia(r) + '<div class="rota-prog" role="status"><b class="mono" data-odo="feitos">' + feitos + '</b> de ' + total + ' feitos</div>';
    if (r.ent.length) h += '<div class="ag-gt">' + ic('trayArrowUp', 18) + 'Entregar</div>' + r.ent.map((l) => linhaRota(l, 'ent', hoje, true)).join('');
    if (r.rec.length) h += '<div class="ag-gt" style="margin-top:12px">' + ic('trayArrowDown', 18) + 'Recolher</div>' + r.rec.map((l) => linhaRota(l, 'rec', hoje, true)).join('');
  }
  const am = addDias(hoje, 1), ra = rotaDe(locs, am, hoje);
  if (ra.ent.length + ra.rec.length) {
    h += '<details class="amanha"><summary><span><b>Amanhã:</b> ' + contaRota(ra) + '</span>' + ic('chevronDown', 20) + '</summary>' +
      (ra.ent.length ? '<div class="ag-gt">' + ic('trayArrowUp', 18) + 'Entregar</div>' + ra.ent.map((l) => linhaRota(l, 'ent', hoje, false)).join('') : '') +
      (ra.rec.length ? '<div class="ag-gt" style="margin-top:10px">' + ic('trayArrowDown', 18) + 'Recolher</div>' + ra.rec.map((l) => linhaRota(l, 'rec', hoje, false)).join('') : '') + '</details>';
  } else h += '<p class="amanha-vazio muted">Amanhã: nada marcado.</p>';
  return h + '</section>';
}

/* ================= Mapa da rota: endereços no mapa, ordem das paradas e caminho pelas ruas ================= */
const CASA_PADRAO = 'Rua Almirante Jaceguais, 50, Isaura Parente, Rio Branco, AC';
const RB_CENTRO = { lat: -9.9747, lng: -67.8100 };
const GEO_V = 3; // versão da busca: resultados "não achei" de versões antigas são buscados de novo
const RB_CAIXA = '-68.35,-9.6,-67.4,-10.35'; // região de Rio Branco, para a busca não achar rua com o mesmo nome em outra cidade
const LS_ROTA = LS_KEY + '-rota';
let mapaSel = null, mapaCam = 'seguir', marcandoId = null;
const LS_MAPA = LS_KEY + '-exibir-mapa';
/* Visual novo (em teste): liga/desliga em Ajustes. A classe v2 no <html> troca cores, formas e fontes. */
const LS_VISUAL = LS_KEY + '-visual';
function visualNovo() { try { return localStorage.getItem(LS_VISUAL) !== '0'; } catch (e) { return true; } }
/** Cartão grande da próxima parada (visual novo): quem, onde, o que levar e o botão para ir. */
function cartaoProxima(hoje) {
  const pl = planoRota(hoje), p = pl.prox; if (!p) return '';
  const l = p.l, ent = p.tipo === 'e', pecas = pecasTxt(pecasDe([l])) || itensResumo(l.itens);
  const pend = pendenteDe(l);
  return '<section class="prox-card" aria-label="Próxima parada"><div class="prox-tag">' + (p.num ? '<span class="pn ' + p.tipo + '">' + p.num + '</span>' : '') + 'Próxima parada · ' + (ent ? 'entregar' : 'recolher') + '</div>' +
    '<button class="prox-main" data-act="abrirLoc" data-id="' + esc(l.id) + '"><span class="prox-nome">' + esc(l.cliente_nome) + '</span>' +
    '<span class="prox-end">' + esc(p.end || 'Sem endereço cadastrado') + '</span>' +
    '<span class="prox-pecas">' + esc(pecas) + (pend > 0 ? ' · <span class="c-danger">falta ' + money(pend) + '</span>' : '') + '</span></button>' +
    '<div class="prox-acoes">' + (p.end ? '<a class="btn btn-primary prox-ir" target="_blank" rel="noopener" href="' + esc(urlIrAte(p)) + '">' + ic('navigation', 20) + 'Ir até lá</a>' : '') +
    (l.cliente_telefone ? '<a class="prox-redondo" target="_blank" rel="noopener" data-act="waRota" data-id="' + esc(l.id) + '" data-tipo="' + (ent ? 'ent' : 'rec') + '" href="' + esc(waLink(l.cliente_telefone, msgRota(l, ent ? 'ent' : 'rec', false))) + '" aria-label="Avisar ' + esc(l.cliente_nome) + ' no WhatsApp">' + ic('whatsapp', 24) + '</a>' : '') + '</div></section>';
}
function exibirMapa() { try { return localStorage.getItem(LS_MAPA) !== '0'; } catch (e) { return true; } }
function cfgCasa() { const c = S.config.find((x) => x.id === 'casa') || {}; return { endereco: (c.endereco || '').trim() || CASA_PADRAO }; }
function chaveGeo(end) { return norm(end).replace(/[.\/#$\[\]~*]/g, ' ').replace(/\s+/g, ' ').trim(); }
function geoDe(end) {
  const g = ((S.config.find((x) => x.id === 'geo') || {}).mapa || {})[chaveGeo(end)];
  if (!g) return null;
  if (g.manual) return g;
  if ((g.v || 1) < GEO_V && (g.lat == null || g.aprox)) return null; // busca de novo com o jeito novo
  return g.lat != null ? g : 'nao';
}
function guardarGeo(end, g) {
  const atualG = S.config.find((x) => x.id === 'geo') || { id: 'geo', mapa: {} };
  const mapa = Object.assign({}, atualG.mapa); mapa[chaveGeo(end)] = Object.assign({ end: end }, g);
  put('config', { id: 'geo', mapa: mapa }); aoMudarDados();
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let geoFila = [], geoAtivo = false, geoTentado = {};
window.addEventListener('online', () => { geoTentado = {}; aoMudarDados(); });
function pedirGeo(end) { const k = chaveGeo(end); if (!k || geoTentado[k]) return; geoTentado[k] = 1; geoFila.push(end); if (!geoAtivo) rodarGeo(); }
async function rodarGeo() {
  geoAtivo = true;
  while (geoFila.length) {
    const end = geoFila.shift(), g = await buscarEndereco(end);
    if (g) guardarGeo(end, g);
    else setTimeout(() => { delete geoTentado[chaveGeo(end)]; aoMudarDados(); }, 30000); // sem internet: tenta de novo daqui a pouco
    await espera(1100); // o serviço pede no máximo 1 busca por segundo
  }
  geoAtivo = false;
}
/** Acha o endereço no mapa. Ordem: OpenStreetMap com o endereço escrito; OpenStreetMap pela rua e número;
    Correios (ViaCEP acha a rua mesmo com o nome um pouco diferente, e a AwesomeAPI dá o ponto do CEP);
    OpenStreetMap só pela rua; e por último o bairro. Devolve {lat,lng,aprox?}, {nao} ou null (sem internet). */
async function buscarEndereco(end) {
  const base = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&accept-language=pt-BR&bounded=1&viewbox=' + RB_CAIXA;
  const tenta = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('busca ' + r.status); const j = await r.json(); return j && j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null; };
  const livre = (q) => base + '&q=' + encodeURIComponent(q + (/rio branco/i.test(q) ? '' : ', Rio Branco, Acre'));
  const porRua = (r) => base + '&street=' + encodeURIComponent(r) + '&city=Rio%20Branco&state=Acre';
  const ehNum = (t) => /^(n[ºo°.]?\s*)?\d+[a-z]?$/i.test(t);
  const partes = end.split(/[,\-–]/).map((t) => t.trim()).filter((t) => t && !/^(rio branco|ac|acre|brasil|\d{5}-?\d{3})$/i.test(t));
  const num = (partes.find(ehNum) || ((partes[0] || '').match(/\d+[a-z]?$/i) || [''])[0]).replace(/\D/g, '');
  const rua = (partes[0] || '').replace(/[\s,]+(n[ºo°.]?\s*)?\d+[a-z]?$/i, '').trim();
  const bairro = partes.slice(1).find((t) => !ehNum(t)) || '';
  const ruas = rua ? [rua, /s$/i.test(rua) ? rua.slice(0, -1) : rua + 's'] : [];
  const passos = [{ f: () => tenta(livre(end)) }];
  ruas.forEach((r) => { if (num) passos.push({ f: () => tenta(porRua(num + ' ' + r)) }); });
  if (rua) passos.push({ f: () => buscarPorCep(rua, num, bairro), aprox: 'rua', semEspera: true });
  ruas.forEach((r) => passos.push({ f: () => tenta(porRua(r)), aprox: 'rua' }));
  if (bairro) passos.push({ f: () => tenta(livre(bairro)), aprox: 'bairro' });
  let falhas = 0;
  for (let i = 0; i < passos.length; i++) {
    if (i && !passos[i].semEspera) await espera(1100); // o OpenStreetMap pede no máximo 1 busca por segundo
    try { const g = await passos[i].f(); if (g) { if (passos[i].aprox) g.aprox = passos[i].aprox; g.v = GEO_V; return g; } }
    catch (e) { falhas++; }
  }
  return falhas === passos.length ? null : { nao: hojeISO(), v: GEO_V };
}
/** Correios: acha os CEPs da rua em Rio Branco, escolhe o trecho certo pelo número e bairro, e pega o ponto do CEP. */
async function buscarPorCep(rua, num, bairro) {
  const nome = rua.replace(/^(rua|r\.|avenida|av\.?|travessa|tv\.?|trav\.?|estrada|ramal|alameda|beco|passagem|conjunto|conj\.?)\s+/i, '').trim();
  if (nome.length < 3) return null;
  const r = await fetch('https://viacep.com.br/ws/AC/Rio%20Branco/' + encodeURIComponent(nome) + '/json/');
  if (!r.ok) throw new Error('viacep ' + r.status);
  const lista = await r.json(); if (!Array.isArray(lista) || !lista.length) return null;
  const n = Number(num) || 0, nb = norm(bairro), nr = norm(nome);
  const cabe = (comp) => {
    if (!n || !comp) return 0; const c = comp.toLowerCase(), ns = (c.match(/\d+/g) || []).map(Number);
    if (/lado par/.test(c) && n % 2) return -1; if (/lado [íi]mpar/.test(c) && !(n % 2)) return -1;
    if (/at[ée]/.test(c) && ns.length) return n <= Math.max(...ns) ? 3 : -1;
    if (/ao fim/.test(c) && ns.length) return n >= Math.min(...ns) ? 3 : -1;
    if (ns.length >= 2) return n >= ns[0] && n <= ns[ns.length - 1] ? 3 : -1;
    return 0;
  };
  const nota = (x) => (nb && norm(x.bairro).indexOf(nb) >= 0 ? 2 : 0) + cabe(x.complemento) + (norm(x.logradouro).replace(/^(rua|avenida|travessa|estrada|ramal|alameda|beco)\s+/, '') === nr ? 1 : 0);
  const melhor = lista.slice().sort((a, b) => nota(b) - nota(a))[0];
  const cep = String(melhor.cep || '').replace(/\D/g, ''); if (cep.length !== 8) return null;
  const c = await (await fetch('https://cep.awesomeapi.com.br/json/' + cep)).json();
  const lat = Number(c && c.lat), lng = Number(c && c.lng);
  return isFinite(lat) && isFinite(lng) && lat && lng ? { lat: lat, lng: lng, cep: cep } : null;
}
const distM = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) * r / 2), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371000; };

/** Paradas de hoje (entregas e recolhimentos) com o lugar no mapa, numeradas na ordem da rota. */
let rotaCache = (function () { try { return JSON.parse(localStorage.getItem(LS_ROTA) || 'null') || {}; } catch (e) { return {}; } })();
let rotaBuscando = '';
function planoRota(hoje) {
  const r = rotaDe(locacoes(), hoje, hoje), ps = [];
  r.ent.forEach((l) => ps.push({ l: l, tipo: 'e', feito: !!l.entregue_em, quando: l.feito_ent_em || '' }));
  r.rec.forEach((l) => ps.push({ l: l, tipo: 'r', feito: !!l.data_devolucao_real, quando: l.feito_rec_em || '' }));
  ps.forEach((p) => {
    p.id = p.tipo + ':' + p.l.id; p.end = String(p.l.endereco || '').trim(); p.nome = p.l.cliente_nome;
    const g = p.end ? geoDe(p.end) : null;
    if (g && g !== 'nao') { p.lat = g.lat; p.lng = g.lng; p.aprox = !!g.aprox; }
    p.sit = !p.end ? 'semEnd' : g === 'nao' ? 'nao' : !g ? 'buscando' : '';
    if (p.sit === 'buscando') pedirGeo(p.end);
  });
  const casaEnd = cfgCasa().endereco, gc = geoDe(casaEnd);
  if (!gc) pedirGeo(casaEnd);
  const casa = gc && gc !== 'nao' ? { lat: gc.lat, lng: gc.lng, end: casaEnd, aprox: gc.aprox } : null, casaNao = gc === 'nao';
  const feitos = ps.filter((p) => p.feito && p.lat != null).sort((a, b) => String(a.quando).localeCompare(String(b.quando)));
  const pend = ps.filter((p) => !p.feito && p.lat != null);
  let ini = feitos.length ? feitos[feitos.length - 1] : casa, primeiro = null;
  if (!ini && pend.length) { primeiro = pend.slice().sort((a, b) => distM(RB_CENTRO, a) - distM(RB_CENTRO, b))[0]; ini = primeiro; } // sem a casa: começa pela parada mais central
  const pendR = primeiro ? pend.filter((p) => p !== primeiro) : pend;
  let ordem = null, caminho = null, km = null, min = null;
  if (ini && pendR.length) {
    const chave = JSON.stringify([[ini.lat, ini.lng], pendR.map((p) => [p.id, p.lat, p.lng])]);
    const c = rotaCache[chave];
    if (c) { ordem = c.ordem; caminho = c.caminho; km = c.km; min = c.min; }
    else if (rotaBuscando !== chave) calcularRota(chave, ini, pendR);
    if (!ordem) { // enquanto o caminho pelas ruas não chega: mais perto em linha reta
      ordem = []; let cur = ini; const resto = pendR.slice();
      while (resto.length) { resto.sort((a, b) => distM(cur, a) - distM(cur, b)); cur = resto.shift(); ordem.push(cur.id); }
      caminho = [[ini.lat, ini.lng]].concat(ordem.map((id) => { const p = pendR.find((x) => x.id === id); return [p.lat, p.lng]; }));
    }
  }
  const pendOrd = (primeiro ? [primeiro] : []).concat(ordem ? ordem.map((id) => pendR.find((p) => p.id === id)).filter(Boolean) : []);
  const semMapa = ps.filter((p) => p.lat == null);
  const lista = feitos.concat(pendOrd, ps.filter((p) => p.feito && p.lat == null), semMapa.filter((p) => !p.feito));
  lista.forEach((p, i) => { p.num = i + 1; });
  const prox = pendOrd[0] || semMapa.find((p) => !p.feito) || null;
  const buscando = ps.filter((p) => p.sit === 'buscando').length, semLugar = ps.filter((p) => !p.feito && (p.sit === 'nao' || p.sit === 'semEnd')).length;
  return { casa: casa, casaNao: casaNao, casaEnd: casaEnd, buscando: buscando, semLugar: semLugar, paradas: lista, pendOrd: pendOrd, feitos: feitos, prox: prox, caminho: caminho, km: km, min: min, total: ps.length, feitosN: ps.filter((p) => p.feito).length };
}
async function calcularRota(chave, ini, pend) {
  rotaBuscando = chave;
  const pts = [ini].concat(pend), coords = pts.map((p) => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';');
  try {
    let ordemIdx = null;
    if (pend.length > 1) { // ordem: sempre a parada mais perto de carro a partir de onde você está
      const t = await (await fetch('https://router.project-osrm.org/table/v1/driving/' + coords + '?annotations=duration')).json();
      if (t && t.durations) {
        ordemIdx = []; let cur = 0; const resto = pend.map((_, i) => i + 1);
        while (resto.length) { resto.sort((a, b) => (t.durations[cur][a] ?? 1e9) - (t.durations[cur][b] ?? 1e9)); cur = resto.shift(); ordemIdx.push(cur); }
      }
    }
    if (!ordemIdx) ordemIdx = pend.map((_, i) => i + 1);
    const seq = [0].concat(ordemIdx).map((i) => pts[i]);
    const rr = await (await fetch('https://router.project-osrm.org/route/v1/driving/' + seq.map((p) => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';') + '?overview=full&geometries=geojson')).json();
    const rota = rr && rr.routes && rr.routes[0];
    if (!rota) throw new Error('sem rota');
    let caminho = rota.geometry.coordinates.map(([ln, la]) => [Number(la.toFixed(6)), Number(ln.toFixed(6))]);
    if (caminho.length > 900) { const passo = Math.ceil(caminho.length / 900); caminho = caminho.filter((_, i) => i % passo === 0 || i === caminho.length - 1); }
    rotaCache = {}; rotaCache[chave] = { ordem: ordemIdx.map((i) => pts[i].id), caminho: caminho, km: rota.distance / 1000, min: rota.duration / 60 };
    try { localStorage.setItem(LS_ROTA, JSON.stringify(rotaCache)); } catch (e) { /* ignora */ }
    aoMudarDados();
  } catch (e) { setTimeout(() => { if (rotaBuscando === chave) rotaBuscando = ''; }, 60000); } // sem internet: fica a ordem em linha reta e tenta de novo depois
}
function kmTxt(pl) { return pl.km == null ? '' : '~' + (pl.km < 10 ? pl.km.toFixed(1).replace('.', ',') : Math.round(pl.km)) + ' km · ' + (pl.min < 60 ? Math.max(1, Math.round(pl.min)) + ' min' : Math.floor(pl.min / 60) + 'h' + String(Math.round(pl.min % 60)).padStart(2, '0')); }
function destinoDe(p) { return p.lat != null ? p.lat.toFixed(6) + ',' + p.lng.toFixed(6) : p.end; }
function urlIrAte(p) {
  const d = encodeURIComponent(destinoDe(p));
  return APPLE ? 'https://maps.apple.com/directions?destination=' + d + '&mode=driving' : 'https://www.google.com/maps/dir/?api=1&destination=' + d + '&travelmode=driving';
}
function urlRotaCompleta(pl) {
  const pts = pl.pendOrd.concat(pl.paradas.filter((p) => !p.feito && p.lat == null && p.end)).map(destinoDe);
  if (!pts.length) return '';
  const dest = encodeURIComponent(pts[pts.length - 1]), meio = pts.slice(0, -1);
  return APPLE
    ? 'https://maps.apple.com/directions?destination=' + dest + meio.map((w) => '&waypoint=' + encodeURIComponent(w)).join('') + '&mode=driving'
    : 'https://www.google.com/maps/dir/?api=1&destination=' + dest + (meio.length ? '&waypoints=' + encodeURIComponent(meio.join('|')) : '') + '&travelmode=driving';
}
function dadosMapa(pl) {
  if (!pl.casa && !pl.casaNao) return null;
  const c = pl.casa || (pl.paradas.find((p) => p.lat != null) || RB_CENTRO);
  return {
    casa: { lat: c.lat, lng: c.lng }, semCasa: !pl.casa,
    paradas: pl.paradas.filter((p) => p.lat != null).map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, tipo: p.tipo, num: p.num, feito: p.feito })),
    proxId: pl.pendOrd[0] ? pl.pendOrd[0].id : null,
    rota: pl.caminho, caminho: pl.caminho, paradasCaminho: pl.pendOrd.map((p) => [p.lat, p.lng]),
  };
}
function numPin(p) { return '<span class="pn ' + (p.feito ? 'f' : p.tipo) + '">' + (p.feito ? ic('check', 15) : p.num) + '</span>'; }
function proxHtml(pl) {
  if (!pl.total) return '';
  if (!pl.prox) return ic('checkCircleOutline', 22) + '<span class="grow">Rota concluída · ' + pl.feitosN + ' de ' + pl.total + ' paradas</span>';
  const p = pl.prox;
  return numPin(p) + '<span class="grow"><span class="mapa-prox-sub">Próxima parada · ' + (p.tipo === 'e' ? 'entregar' : 'recolher') + '</span><br>' + esc(p.nome) + '</span>' + (pl.km != null ? '<b class="mono">' + kmTxt(pl).split(' · ')[0] + '</b>' : '');
}
function blocoMapaMini(pl) {
  return '<button class="mapa-mini" data-act="abrirMapa" aria-label="Abrir o mapa da rota de hoje"><span class="mapa-slot" data-mapa="mini">' + (pl.casa || pl.casaNao ? '' : '<span class="mapa3d-erro">Procurando seu endereço no mapa…</span>') + '</span>' +
    (pl.casaNao ? '<span class="mapa-aviso">' + ic('alertCircleOutline', 18) + 'Não achei sua casa no mapa. Toque para marcar.</span>'
      : pl.buscando ? '<span class="mapa-aviso info">' + ic('mapMarkerOutline', 18) + 'Procurando ' + (pl.buscando === 1 ? '1 endereço' : pl.buscando + ' endereços') + ' no mapa…</span>'
      : pl.semLugar ? '<span class="mapa-aviso">' + ic('alertCircleOutline', 18) + (pl.semLugar === 1 ? '1 parada ficou' : pl.semLugar + ' paradas ficaram') + ' sem lugar no mapa. Toque para marcar.</span>' : '') +
    '<span class="mapa-mini-info"><span class="grow">' + (pl.prox ? 'Próxima: <b>' + pl.prox.num + ' · ' + esc(pl.prox.nome) + '</b>' : 'Rota concluída') + (pl.km != null ? '<span class="muted mono"> · ' + kmTxt(pl) + '</span>' : '') + '</span>' +
    '<span class="mapa-abrir">' + ic('mapMarkerOutline', 18) + 'Abrir mapa</span></span></button>';
}
function sheetMapa(pl) {
  const p = mapaSel && pl.paradas.find((x) => x.id === mapaSel);
  if (!p) {
    const url = urlRotaCompleta(pl);
    return '<div class="mapa-sheet"><div class="mapa-sheet-top">' + ic('homeVariantOutline', 22) + '<span class="grow"><b>Saindo de casa</b><span class="muted">' + esc(pl.casaEnd) + '</span></span></div>' +
      '<p class="muted" style="margin:10px 0 12px;font-size:14px">A ordem vai sempre para a parada mais perto de onde você está. Toque numa bandeira para ver a parada.</p>' +
      (url ? '<a class="btn btn-primary btn-block" target="_blank" rel="noopener" href="' + esc(url) + '">' + ic('mapMarkerOutline', 20) + 'Abrir rota completa no ' + MAPAS + '</a>' : '') + '</div>';
  }
  const l = p.l, tipo = p.tipo === 'e' ? 'ent' : 'rec', acao = p.tipo === 'e' ? 'Entregue' : 'Recolhido';
  return '<div class="mapa-sheet"><div class="mapa-sheet-top">' + numPin(p) + '<span class="grow"><b>' + (p.tipo === 'e' ? 'Entregar · ' : 'Recolher · ') + esc(p.nome) + '</b><span class="muted">' + esc(p.end || 'Sem endereço') + '</span></span>' +
    '<button class="iconbtn" data-act="mapaSel" data-id="" aria-label="Fechar">' + ic('close', 22) + '</button></div>' +
    '<p style="margin:10px 0 12px;font-size:14.5px">' + esc(pecasTxt(pecasDe([l])) || itensResumo(l.itens)) + (p.aprox ? '<br><span class="c-warn" style="font-size:13px">Achei só ' + (p.aprox === 'bairro' ? 'o bairro' : 'a rua, não o número') + '. Se a bandeira estiver no lugar errado, toque em "Corrigir local".</span>' : '') + '</p>' +
    '<div class="mapa-acoes">' +
    '<a class="btn btn-outline" target="_blank" rel="noopener" href="' + esc(urlIrAte(p)) + '">' + ic('mapMarkerOutline', 18) + 'Ir até aqui</a>' +
    (l.cliente_telefone ? '<a class="btn btn-outline" target="_blank" rel="noopener" href="' + esc(waLink(l.cliente_telefone, msgRota(l, tipo, false))) + '">' + ic('whatsapp', 18) + 'Avisar</a>' : '') +
    '</div><div class="rota-row mapa-acao-rota' + (p.feito ? ' feito' : '') + '">' + botaoRota(l, tipo, p.feito, acao) + '</div>' +
    '<button class="btn btn-ghost" data-act="marcarNoMapa" data-id="' + esc(p.id) + '" style="margin-top:6px">' + ic('crosshairsGps', 18) + 'Corrigir local no mapa</button></div>';
}
function listaMapa(pl) {
  return '<div class="mapa-lista">' + pl.paradas.map((p) => {
    const st = p.feito ? 'Feito' : p.sit === 'semEnd' ? 'Sem endereço na locação' : p.sit === 'nao' ? 'Não achei este endereço no mapa' : p.sit === 'buscando' ? 'Procurando no mapa…' : '';
    const marcar = !p.feito && (p.sit === 'nao' || p.sit === 'semEnd' || p.sit === 'buscando') && p.end;
    return '<div class="mapa-item' + (p.feito ? ' feito' : '') + '"><button class="mapa-item-main" data-act="' + (p.lat != null ? 'mapaSel' : 'abrirLoc') + '" data-id="' + esc(p.lat != null ? p.id : p.l.id) + '">' + numPin(p) +
      '<span class="grow"><b>' + (p.tipo === 'e' ? 'Entregar · ' : 'Recolher · ') + esc(p.nome) + '</b><span class="muted">' + esc(p.end || '') + '</span>' + (st ? '<span class="' + (p.sit && !p.feito ? 'c-warn' : 'muted') + ' mapa-st">' + st + '</span>' : '') + '</span></button>' +
      (marcar ? '<button class="btn btn-sm btn-outline" data-act="marcarNoMapa" data-id="' + esc(p.id) + '">Marcar no mapa</button>' : '') + '</div>';
  }).join('') + '</div>';
}
function montarMapa() {
  const el = document.querySelector('[data-mapa]');
  if (!window.Mapa3D) return;
  if (!el) { Mapa3D.soltar(); return; }
  const pl = planoRota(hojeISO()), d = dadosMapa(pl);
  if (!d) return;
  const cheio = el.dataset.mapa === 'cheio';
  Mapa3D.marcar(cheio && !!marcandoId); Mapa3D.camera(cheio ? mapaCam : 'seguir'); Mapa3D.selecionar(cheio ? mapaSel : null);
  Mapa3D.montar(el, d, { modo: cheio ? 'cheio' : 'mini', aoTocar: cheio ? (id) => ACT.mapaSel({ id: id || '' }) : null, aoMarcar: cheio ? marcarAqui : null });
}
function marcarAqui(lat, lng) {
  const id = marcandoId; marcandoId = null;
  if (id === 'casa') guardarGeo(cfgCasa().endereco, { lat: lat, lng: lng, manual: true });
  else { const p = planoRota(hojeISO()).paradas.find((x) => x.id === id); if (p && p.end) guardarGeo(p.end, { lat: lat, lng: lng, manual: true }); }
  rotaBuscando = ''; toast('Local guardado'); render();
}

/* ================= Animação ao salvar ================= */
function celebrar(msg) {
  let o = document.getElementById('salvo');
  if (!o) { o = document.createElement('div'); o.id = 'salvo'; o.setAttribute('aria-hidden', 'true'); document.body.appendChild(o); }
  o.innerHTML = '<div class="salvo-box">' + ic('checkCircleOutline', 52) + '<div>' + esc(msg) + '</div></div>';
  o.className = ''; void o.offsetWidth; o.className = 'on';
  clearTimeout(celebrar.t); celebrar.t = setTimeout(() => { o.className = ''; }, 1300);
  const t = $('#toast'); t.textContent = msg; setTimeout(() => { if (t.textContent === msg && !t.className) t.textContent = ''; }, 1500);
}

/* ================= Telas ================= */
const VIEWS = {};
function fab(act, rotulo) { return '<button class="fab" data-act="' + (act || 'novaLoc') + '" aria-label="' + (rotulo || 'Nova locação') + '">' + ic('plus', 30) + '</button>'; }

/* Instalado = aberto pelo ícone da tela inicial. É o único jeito em que o celular guarda os dados de forma segura. */
const CELULAR = /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const INSTALADO = (function () { try { return navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } })();
VIEWS.instalar = function () {
  const passo = (n, t) => '<li class="passo"><span class="passo-n mono">' + n + '</span><span>' + t + '</span></li>';
  const iphone = APPLE;
  let h = '<div class="card warn-card" style="margin-bottom:20px"><p style="margin:0">Quando o sistema é aberto pelo navegador, numa aba anônima ou dentro de outro app (WhatsApp, Instagram, Claude), o celular pode apagar tudo ao fechar a aba. <b>Pelo ícone da tela inicial os dados ficam guardados.</b></p></div>';
  h += '<h2 class="sec">' + (iphone ? 'No iPhone' : 'No Android') + '</h2><ol class="passos">' +
    (iphone
      ? passo(1, 'Abra <b>netoo8090.github.io/gestor-locacoes2.0</b> no <b>Safari</b>. Se abriu dentro de outro app, toque em "Abrir no Safari" ou copie o endereço e cole no Safari. Não use aba privada.') +
        passo(2, 'Toque no botão <b>Compartilhar</b> ' + ic('exportVariant', 18) + ' (embaixo, no meio da tela).') +
        passo(3, 'Desça a lista e toque em <b>Adicionar à Tela de Início</b>, depois em <b>Adicionar</b>.') +
        passo(4, 'Daqui para frente, abra o sistema <b>só pelo ícone</b> da Batalha\'s na tela inicial.')
      : passo(1, 'Abra <b>netoo8090.github.io/gestor-locacoes2.0</b> no <b>Chrome</b>. Não use aba anônima.') +
        passo(2, 'Toque no menu ⋮ (no canto de cima).') +
        passo(3, 'Toque em <b>Adicionar à tela inicial</b> (ou <b>Instalar app</b>) e confirme.') +
        passo(4, 'Daqui para frente, abra o sistema <b>só pelo ícone</b> da Batalha\'s na tela inicial.')) + '</ol>';
  h += '<h2 class="sec">Já cadastrou coisas por aqui?</h2><p class="muted" style="margin:0 0 12px;font-size:14.5px">' + (iphone ? 'No iPhone, o ícone tem a memória separada do Safari: o que está aqui não aparece lá sozinho. ' : '') +
    'Faça uma cópia de segurança agora e, no ícone, toque na engrenagem e em <b>Restaurar uma cópia</b>.</p>' + btn('Fazer cópia de segurança', 'copiaSeguranca', { cls: 'btn-outline btn-block', icon: 'databaseExportOutline' });
  return { titulo: 'Usar pelo ícone', html: h };
};

VIEWS.backup = function (p) {
  if (!p.fs) p.fs = { inicio: String(cfgNum().inicio), casa: cfgCasa().endereco };
  const prox = proxNumero(real);
  const conta = authUser
    ? '<section class="section"><h2 class="sec">Conta</h2><div class="card">' + ic('cloudCheckOutline', 20) +
      '<p style="margin:8px 0 8px;font-size:14.5px">Conectado como <b>' + esc(authUser.email) + '</b>. Os dados são salvos sozinhos e aparecem em qualquer aparelho em que você entrar com essa conta.</p>' +
      '<p class="' + (nuvemFalha || pendentes() ? 'c-warn' : 'muted') + '" style="margin:0 0 12px;font-weight:600;font-size:14px">' + esc(nuvemFalha || (pendentes() ? pendentes() + ' alteração(ões) guardada(s) neste aparelho, aguardando subir para a nuvem.' : 'Tudo salvo na nuvem.')) + '</p>' +
      btn('Sair da conta', 'sair', { cls: 'btn-outline', icon: 'logout' }) + '</div></section>'
    : '';
  const gCasa = geoDe(cfgCasa().endereco); if (!gCasa) pedirGeo(cfgCasa().endereco);
  const casaH = '<section class="section"><h2 class="sec">Ponto de saída da rota</h2><div class="card"><p style="margin:0 0 4px;font-size:14.5px">De onde a picape sai no mapa da rota.</p>' +
    '<label class="field" style="margin-top:12px"><span>Endereço</span><input class="input" data-f="casa" value="' + esc(p.fs.casa) + '"></label>' +
    '<p class="help" style="margin:0 0 10px">' + (gCasa === 'nao' ? 'Não achei esse endereço no mapa. Toque em Marcar no mapa.' : gCasa ? (gCasa.manual ? 'Marcado no mapa por você.' : gCasa.aprox === 'bairro' ? 'Achei só o bairro. Confira em Marcar no mapa.' : gCasa.aprox ? 'Achei a rua, mas não o número. Confira em Marcar no mapa.' : 'Achado no mapa.') : 'Procurando no mapa…') + '</p>' +
    '<div class="stack">' + btn('Salvar endereço', 'salvarCasa', { cls: 'btn-outline btn-block' }) + btn('Marcar no mapa', 'marcarNoMapa', { cls: 'btn-ghost', icon: 'crosshairsGps' }).replace('data-act="marcarNoMapa"', 'data-act="marcarNoMapa" data-id="casa"') + '</div></div></section>';
  const visH = '<section class="section"><h2 class="sec">Aparência</h2><div class="card"><button class="mapa-toggle" data-act="visualNovo" role="switch" aria-checked="' + visualNovo() + '" style="margin:0"><span>Visual novo (teste)</span><span class="sw" aria-hidden="true"></span></button><p class="help" style="margin:6px 0 0">Cores, formas e fontes novas, com o cartão da próxima parada no Início. Desligue para voltar ao visual de sempre.</p></div></section>';
  const h = conta + visH + casaH + '<section class="section"><h2 class="sec">Numeração das locações</h2><div class="card"><p style="margin:0 0 4px;font-size:14.5px">Toda locação ganha um número quando é criada, e o recibo usa o mesmo. A próxima será a <b class="mono">' + numTxt({ numero: prox }) + '</b>.</p>' +
    '<label class="field" style="margin-top:12px"><span>Começar a contagem em</span><input class="input mono" data-f="inicio" inputmode="numeric" value="' + esc(p.fs.inicio) + '"></label>' +
    '<p class="erro" id="f-erro" role="alert"></p>' + btn('Renumerar todas as locações', 'renumerar', { cls: 'btn-outline btn-block', icon: 'pound' }) +
    '<p class="help" style="margin:8px 0 0">As locações que já existem são numeradas de novo, em ordem de criação, a partir desse número.</p></div></section>' +
    '<section class="section"><h2 class="sec">Cópia de segurança</h2>' + blocoBackup() + '</section>';
  return { titulo: 'Ajustes', html: h };
};

VIEWS.inicio = function () {
  const hoje = hojeISO();
  const prods = produtos(), locs = locacoes();
  const disp = dispDia(prods, locs, hoje, hoje);
  const resumo = R.resumoEstoque(disp);
  const comSt = locs.map((l) => Object.assign({}, l, { status: R.statusLocacao(l, hoje) }));
  const atrasadas = comSt.filter((l) => l.status === 'atrasada');

  let h = '<div class="brand"><h1 class="sr">Batalha\'s Locações, início</h1><img src="__LOGO240__" alt="Batalha\'s Locações" width="56" height="56">' +
    (S === real ? '<button class="iconbtn brand-cfg" data-act="abrirBackup" aria-label="Ajustes' + (copiaAtrasada() ? ' (faça uma cópia de segurança)' : '') + '">' + ic('cogOutline', 24) + (copiaAtrasada() ? '<i class="dot" aria-hidden="true"></i>' : '') + '</button>' : '') + '</div>';
  if (!prods.length) {
    h += '<div class="section">' + vazioBox('Cadastre suas mesas e cadeiras no Estoque para começar a controlar as locações.', 'tableFurniture',
      '<div class="stack" style="width:100%">' + btn('Cadastrar no Estoque', 'novoProduto', { icon: 'plus' }) +
      btn('Restaurar uma cópia de segurança', 'restaurar', { cls: 'btn-outline', icon: 'backupRestore' }) +
      (S === real ? btn('Ver como funciona, com dados de exemplo', 'entrarDemo', { cls: 'btn-ghost', icon: 'flaskOutline' }) : '') + '</div>') + '</div>';
    return { html: h + inputRestaurar() };
  }
  h += rotaHoje(locs, hoje);
  h += '<section class="hero hero-sm" aria-label="Estoque livre hoje"><div class="hero-linha"><div><div class="hero-label">Jogos completos livres hoje</div>' +
    '<div class="hero-sub">1 jogo = 1 mesa + ' + R.CADEIRAS_POR_JOGO + ' cadeiras</div></div><div class="hero-num">' + resumo.jogosCompletos + '</div></div>' +
    stockBar('Cadeiras', faixa(disp, comSt, 'cadeira')) + stockBar('Mesas', faixa(disp, comSt, 'mesa')) + '</section>';
  if (atrasadas.length) {
    h += '<button class="alerta" data-act="verAtrasadas">' + ic('alertCircleOutline', 22) + '<span>' + (atrasadas.length === 1 ? '1 locação atrasada' : atrasadas.length + ' locações atrasadas') + '</span>' + ic('chevronRight', 22) + '</button>';
  }
  h += agenda(prods, locs, hoje);
  h += fab();
  return { html: h };
};

VIEWS.mapaRota = function () {
  const pl = planoRota(hojeISO());
  const chip = (m, t) => '<button class="chip" data-act="mapaCam" data-m="' + m + '" aria-pressed="' + (mapaCam === m) + '">' + t + '</button>';
  let h = '<div class="chips mapa-chips" role="group" aria-label="Câmera do mapa">' + chip('seguir', 'Seguir picape') + chip('geral', 'Visão geral') + '</div>';
  const alvo = marcandoId && (marcandoId === 'casa' ? 'sua casa' : ((pl.paradas.find((p) => p.id === marcandoId) || {}).nome || ''));
  h += '<div class="mapa-wrap"><div class="mapa-slot mapa-cheio" data-mapa="cheio">' + (pl.casa || pl.casaNao ? '' : '<span class="mapa3d-erro">Procurando seu endereço no mapa…</span>') + '</div>' +
    (pl.casaNao && !marcandoId ? '<div class="mapa-marcando">' + ic('alertCircleOutline', 20) + '<span class="grow">Não achei sua casa no mapa</span><button class="btn btn-sm" data-act="marcarNoMapa" data-id="casa">Marcar</button></div>' : '') +
    (pl.total ? '<div class="mapa-prox" id="mapa-prox">' + proxHtml(pl) + '</div>' : '') + '<span class="mapa-attr">© OpenFreeMap · © OpenMapTiles · © OpenStreetMap</span>' +
    (marcandoId ? '<div class="mapa-marcando">' + ic('crosshairsGps', 20) + '<span class="grow">Toque no mapa onde fica ' + esc(alvo) + '</span><button class="btn btn-sm" data-act="cancelarMarcar">Cancelar</button></div>' : '') + '</div>';
  if (!pl.total) h += '<p class="muted" style="margin:16px 0">Nada para entregar ou recolher hoje.</p>';
  else h += '<div id="mapa-sheet">' + sheetMapa(pl) + '</div>' + '<h2 class="sec" style="margin-top:20px">Paradas' + (pl.km != null ? ' <span class="muted mono" style="font-weight:500;font-size:14px">' + kmTxt(pl) + '</span>' : '') + '</h2>' + listaMapa(pl);
  return { titulo: 'Rota de hoje', html: h };
};

VIEWS.locacoes = function () {
  const hoje = hojeISO();
  const comSt = locacoes().map((l) => Object.assign({}, l, { status: R.statusLocacao(l, hoje) }));
  const ordem = { atrasada: 0, ativa: 1, futura: 2, concluida: 3 };
  const cont = { todas: comSt.length };
  comSt.forEach((l) => { cont[l.status] = (cont[l.status] || 0) + 1; });
  const FILTROS = [['todas', 'Todas'], ['atrasada', 'Atrasadas'], ['ativa', 'Ativas'], ['futura', 'Futuras'], ['concluida', 'Concluídas']];
  const lista = (filtroLoc === 'todas' ? comSt : comSt.filter((l) => l.status === filtroLoc))
    .sort((a, b) => ordem[a.status] - ordem[b.status] || a.data_retirada.localeCompare(b.data_retirada));
  let h = '<div class="head"><h1 class="page">Locações</h1></div>' + (produtos().length ? fab() : '');
  h += '<div class="chips" role="group" aria-label="Filtrar locações">' + FILTROS.map((f) => '<button class="chip" data-act="filtro" data-f="' + f[0] + '" aria-pressed="' + (filtroLoc === f[0]) + '">' + f[1] + ' <span class="mono">' + (cont[f[0]] || 0) + '</span></button>').join('') + '</div>';
  if (!lista.length) {
    const lbl = (FILTROS.find((f) => f[0] === filtroLoc) || [, ''])[1].toLowerCase();
    h += vazioBox(filtroLoc === 'todas' ? 'Nenhuma locação cadastrada ainda.' : 'Nenhuma locação ' + lbl + '.', 'calendarMonthOutline',
      filtroLoc === 'todas' ? btn('Registrar a primeira locação', 'novaLoc', { icon: 'plus' }) : '');
  } else h += lista.map((l) => ficha(l, hoje)).join('');
  return { html: h };
};

VIEWS.locacao = function (p) {
  const l = locacoes().find((x) => x.id === p.id);
  if (!l) return naoEncontrado('Locação');
  const hoje = hojeISO();
  const st = R.statusLocacao(l, hoje);
  const pend = pendenteDe(l);
  const pags = S.pagamentos.filter((x) => x.locacao_id === l.id).sort((a, b) => String(a.data).localeCompare(String(b.data)));
  let h = '<div style="margin-bottom:18px"><div class="row-between" style="align-items:flex-start;margin-bottom:6px"><h1 class="page" style="flex:1;min-width:0">' + esc(l.cliente_nome) + '</h1>' + badge(st) + '</div>' +
    '<div style="font-weight:600;font-size:16px" class="' + (st === 'atrasada' ? 'c-danger' : '') + '">' + esc(descreverPrazo(l, st, hoje)) + '</div>' +
    (l.cliente_telefone ? '<div style="margin-top:10px">' + telWa(l.cliente_telefone, l.cliente_nome) + '</div>' : '') + '</div>';
  h += blocoConferencia(l, hoje);
  h += '<div class="sheet" style="margin-bottom:16px">' + linha('Valor total', money(l.valor_total), { mono: 1, forte: 1 }) + linha('Já pago', money(l.valor_pago), { mono: 1 }) +
    linha(pend > 0 ? 'Falta pagar' : 'Situação', pend > 0 ? money(pend) : 'Quitado', { mono: pend > 0, forte: 1, cor: pend > 0 ? 'var(--danger)' : 'var(--ok)' }) + '</div>';
  h += '<div class="stack" style="margin-bottom:24px">' +
    (st !== 'concluida' ? btn('Recolhido', 'devolver', { icon: 'checkCircleOutline', id: l.id }) : '') +
    (pend > 0 ? btn('Registrar pagamento', 'pagar', { icon: 'cashPlus', id: l.id, cls: st !== 'concluida' ? 'btn-outline' : 'btn-primary' }) : '') +
    btn('Gerar recibo', 'gerarRecibo', { icon: 'receiptTextOutline', id: l.id, cls: 'btn-outline' }) + '</div>';
  const jg = jogosDe(l.itens);
  h += '<h2 class="sec">Itens</h2><div class="sheet" style="margin-bottom:20px">' +
    (jg ? '<div class="srow compact"><span class="mono" style="font-size:17px;min-width:40px">' + jg + '</span><span class="grow"><span style="font-size:15.5px">' + (jg === 1 ? 'Jogo completo' : 'Jogos completos') + '</span><span class="sub" style="display:block">' + jg + ' mesa' + (jg > 1 ? 's' : '') + ' + ' + (jg * R.CADEIRAS_POR_JOGO) + ' cadeiras</span></span></div>' : '') +
    avulsosDe(l.itens).map((i) => '<div class="srow compact"><span class="mono" style="font-size:17px;min-width:40px">' + esc(i.quantidade) + '</span><span style="font-size:15.5px">' + esc(i.produto_nome) + '</span></div>').join('') + '</div>';
  h += '<h2 class="sec">Período e cálculo</h2><div class="sheet" style="margin-bottom:20px">' +
    linha('Entrega', fmtBR(l.data_retirada), { mono: 1 }) + (l.entregue_em ? linha('Entregue em', fmtBR(l.entregue_em), { mono: 1 }) : '') + linha('Retirada prevista', fmtBR(l.data_devolucao_prevista), { mono: 1 }) +
    (l.data_devolucao_real ? linha('Retirada em', fmtBR(l.data_devolucao_real), { mono: 1 }) : '') +
    linha('Período', l.dias + ' diária' + (l.dias > 1 ? 's' : '')) + linha('Valor base', money(l.valor_base), { mono: 1 }) + linha('Acréscimo por período', l.percentual_acrescimo + '%', { mono: 1 }) + '</div>';
  if (l.endereco) {
    h += '<h2 class="sec">Endereço do evento</h2>' + enderecoLink(l.endereco) + '<div style="height:20px"></div>';
  }
  if (pags.length) {
    h += '<h2 class="sec">Pagamentos recebidos</h2><div class="sheet" style="margin-bottom:20px">' + pags.map((x) => '<div class="srow" style="justify-content:space-between"><div class="grow"><div class="mono" style="font-size:14.5px">' + fmtBR(x.data) + '</div>' + (x.observacao ? '<div class="sub">' + esc(x.observacao) + '</div>' : '') + '</div><span class="mono c-ok" style="font-size:15.5px">' + money(x.valor) + '</span></div>').join('') + '</div>';
  }
  if (l.observacoes) h += '<h2 class="sec">Observações</h2><div class="card" style="margin-bottom:20px;white-space:pre-line">' + esc(l.observacoes) + '</div>';
  h += '<div class="stack">' + (st === 'concluida' ? btn('Reabrir locação', 'reabrir', { cls: 'btn-outline', icon: 'calendarRefreshOutline', id: l.id }) : '') +
    btn('Editar locação', 'editLoc', { cls: 'btn-outline', icon: 'pencilOutline', id: l.id }) + btn('Excluir locação', 'excluirLoc', { cls: 'btn-danger', icon: 'trashCanOutline', id: l.id }) + '</div>';
  return { titulo: 'Locação ' + numTxt(l), html: h };
};

/* ---------- Recibo ---------- */
const EMPRESA = "Batalha's Locações";
function pad4(n) { return String(n).padStart(4, '0'); }
function dadosRecibo(l) {
  const cj = cfgJogo(), prods = produtos();
  const j = jogosDe(l.itens), av = avulsosDe(l.itens);
  const linhas = [];
  if (j) linhas.push({ txt: nJogos(j), sub: j + (j === 1 ? ' mesa' : ' mesas') + ' + ' + (j * R.CADEIRAS_POR_JOGO) + ' cadeiras', valor: j * cj.preco });
  av.forEach((i) => { const p = prods.find((x) => x.id === i.produto_id); linhas.push({ txt: i.quantidade + 'x ' + i.produto_nome, valor: p ? (Number(p.valor_diaria) || 0) * (Number(i.quantidade) || 0) : null }); });
  const soma = linhas.reduce((s, x) => s + (x.valor == null ? NaN : x.valor), 0);
  const comValores = isFinite(soma) && Math.abs(soma - (Number(l.valor_base) || 0)) < 0.01;
  if (!comValores) linhas.forEach((x) => { x.valor = null; });
  const acres = (Number(l.valor_total) || 0) - (Number(l.valor_base) || 0);
  return {
    numero: pad4(l.numero || l.recibo_numero || 0), cliente: l.cliente_nome || '', tel: fmtTel(l.cliente_telefone), end: l.endereco || '',
    retirada: fmtBR(l.data_retirada), devolucao: fmtBR(l.data_devolucao_prevista), periodo: l.dias + (l.dias > 1 ? ' diárias' : ' diária'),
    linhas: linhas, acrescimo: comValores && acres > 0.004 ? { txt: 'Acréscimo (+' + l.percentual_acrescimo + '%)', valor: acres } : null,
    total: Number(l.valor_total) || 0, emitido: fmtBR(hojeISO()),
  };
}
function textoRecibo(r) {
  const L = ['*' + EMPRESA + '*', 'Recibo nº ' + r.numero, '', 'Cliente: ' + r.cliente];
  if (r.end) L.push('Endereço: ' + r.end);
  L.push('Entrega: ' + r.retirada, 'Retirada: ' + r.devolucao, 'Período: ' + r.periodo, '');
  r.linhas.forEach((x) => L.push(x.txt + (x.sub ? ' (' + x.sub + ')' : '') + (x.valor != null ? ' — ' + money(x.valor) : '')));
  if (r.acrescimo) L.push(r.acrescimo.txt + ' — ' + money(r.acrescimo.valor));
  L.push('', '*Valor total: ' + money(r.total) + '*', '', EMPRESA, 'Emitido em ' + r.emitido);
  return L.join('\n');
}
/** Telefone como botão: um toque abre a conversa no WhatsApp. */
function telWa(tel, nome) {
  if (!tel) return '';
  return '<a class="tel-wa" target="_blank" rel="noopener" href="' + esc(waLink(tel)) + '" aria-label="Abrir conversa com ' + esc(nome || 'o cliente') + ' no WhatsApp, ' + esc(fmtTel(tel)) + '">' + ic('whatsapp', 20) + '<span class="mono">' + esc(fmtTel(tel)) + '</span></a>';
}
function waLink(tel, texto) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d && !(d.startsWith('55') && d.length >= 12)) d = '55' + d;
  return 'https://wa.me/' + d + (texto ? '?text=' + encodeURIComponent(texto) : '');
}
const F_NOTA = '"Courier Prime", "Courier New", monospace', F_MARCA = 'Poppins, "DM Sans", sans-serif';
async function fontesRecibo() {
  if (!document.fonts || !document.fonts.load) return;
  const espera = Promise.all(['400 14px "Courier Prime"', '700 14px "Courier Prime"', '700 18px Poppins', '600 10px Poppins'].map((f) => document.fonts.load(f).catch(() => null)));
  await Promise.race([espera, new Promise((ok) => setTimeout(ok, 2500))]);
}
/** Desenha o recibo num canvas (o mesmo desenho aparece na tela e vai na imagem salva). */
function desenharRecibo(r, semCarimbo) {
  const W = 360, P = 18, ESC = 3; let posCarimbo = null;
  function passo(ctx) {
    let y = 0;
    const cor = (c) => { if (ctx) ctx.fillStyle = c; };
    const fonte = (peso, tam, fam) => { if (ctx) ctx.font = peso + ' ' + tam + 'px ' + (fam || F_NOTA); };
    const medir = (t, peso, tam, fam) => { const m = medidor; m.font = peso + ' ' + tam + 'px ' + (fam || F_NOTA); return m.measureText(t).width; };
    const quebrar = (t, peso, tam, larg) => {
      const palavras = String(t).split(' '); const out = []; let at = '';
      palavras.forEach((w) => { const prova = at ? at + ' ' + w : w; if (medir(prova, peso, tam) <= larg || !at) at = prova; else { out.push(at); at = w; } });
      if (at) out.push(at); return out;
    };
    const texto = (t, x, peso, tam, c, alinhar, fam) => { if (!ctx) return; fonte(peso, tam, fam); cor(c); ctx.textAlign = alinhar || 'left'; ctx.fillText(t, x, y); };
    const tracejado = () => { y += 12; if (ctx) { ctx.strokeStyle = '#CFC9BD'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(P, y); ctx.lineTo(W - P, y); ctx.stroke(); ctx.setLineDash([]); } y += 12; };
    const par = (a, b, opt) => {
      opt = opt || {}; const tam = opt.tam || 13.5, peso = opt.peso || '400', c = opt.cor || '#17140F';
      const largB = b != null ? medir(b, peso, tam) : 0;
      const linhasA = quebrar(a, peso, tam, W - 2 * P - largB - 10);
      linhasA.forEach((ln, i) => { y += tam + 6; texto(ln, P, peso, tam, c); if (i === 0 && b != null) texto(b, W - P, peso, tam, c, 'right'); });
    };
    // cabeçalho
    if (ctx) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, 10000); ctx.fillStyle = '#17140F'; ctx.fillRect(0, 0, W, 54); ctx.fillStyle = '#FCB800'; ctx.fillRect(0, 54, W, 6); }
    y = 34; texto(EMPRESA, P, '700', 18, '#FCB800', 'left', F_MARCA);
    texto('Recibo nº ' + r.numero, W - P, '400', 12, '#FFFFFF', 'right');
    y = 64;
    // cliente
    y += 16; texto('Cliente', P, '400', 12, '#6B665C');
    quebrar(r.cliente, '700', 15.5, W - 2 * P).forEach((ln) => { y += 21; texto(ln, P, '700', 15.5, '#17140F'); });
    if (r.tel) { y += 19; texto(r.tel, P, '400', 13.5, '#6B665C'); }
    if (r.end) quebrar(r.end, '400', 13.5, W - 2 * P).forEach((ln) => { y += 19; texto(ln, P, '400', 13.5, '#6B665C'); });
    tracejado(); y -= 6;
    par('Entrega', r.retirada); par('Retirada', r.devolucao); par('Período', r.periodo);
    tracejado(); y -= 6;
    r.linhas.forEach((x) => { par(x.txt, x.valor != null ? money(x.valor) : null); if (x.sub) { y += 16; texto(x.sub, P, '400', 12, '#6B665C'); } });
    if (r.acrescimo) par(r.acrescimo.txt, money(r.acrescimo.valor), { cor: '#6B665C' });
    y += 14; if (ctx) { ctx.fillStyle = '#17140F'; ctx.fillRect(P, y, W - 2 * P, 2); } y += 8;
    y += 24; texto('Valor total', P, '700', 15, '#17140F'); texto(money(r.total), W - P, '700', 21, '#17140F', 'right');
    // carimbo no lugar da assinatura
    y += 22;
    if (ctx) { const k = carimbo(r, ESC); posCarimbo = { x: (W - k.S) / 2, y: y, S: k.S, cv: k.cv }; if (!semCarimbo) ctx.drawImage(k.cv, (W - k.S) / 2, y, k.S, k.S); }
    y += 172;
    y += 14; texto('Emitido em ' + r.emitido, W / 2, '400', 12, '#6B665C', 'center');
    return y + 24;
  }
  const medidor = document.createElement('canvas').getContext('2d');
  const H = Math.ceil(passo(null));
  const cv = document.createElement('canvas'); cv.width = W * ESC; cv.height = H * ESC;
  const ctx = cv.getContext('2d'); ctx.scale(ESC, ESC); ctx.textBaseline = 'alphabetic';
  passo(ctx);
  cv.carimbo = posCarimbo; cv.larg = W; cv.alt = H;
  return cv;
}
let reciboBlob = null, reciboNome = '';
VIEWS.recibo = function (p) {
  const l = locacoes().find((x) => x.id === p.id);
  if (!l) return naoEncontrado('Recibo');
  const r = dadosRecibo(l), txt = textoRecibo(r);
  const h = '<div class="recibo-wrap"><div class="impressora" aria-hidden="true"></div><div class="papel-caixa"><div class="papel" id="rec-papel"><img id="rec-img" alt="Recibo nº ' + esc(r.numero) + ' de ' + esc(r.cliente) + ', valor total ' + esc(money(r.total)) + '"><img id="rec-carimbo" class="rec-carimbo" alt="" aria-hidden="true"></div></div><div class="loading" id="rec-load">Montando o recibo…</div></div>' +
    '<div class="stack" style="margin-top:16px">' +
    btn('Enviar imagem do recibo', 'enviarRecibo', { icon: 'shareVariant', cls: 'btn-primary', id: 'rec-share' }) +
    btn('Salvar imagem no celular', 'salvarRecibo', { icon: 'trayArrowDown', cls: 'btn-outline' }) +
    '<a class="btn btn-outline" target="_blank" rel="noopener" href="' + esc(waLink(r.tel, txt)) + '">' + ic('whatsapp') + 'Enviar em texto pelo WhatsApp</a>' +
    btn('Copiar texto do recibo', 'copiarRecibo', { cls: 'btn-ghost', icon: 'contentCopy' }) + '</div>' +
    '<p class="help" style="text-align:center;margin-top:10px">' + (r.tel ? 'O WhatsApp abre na conversa com ' + esc(r.cliente) + '.' : 'Esta locação não tem telefone: o WhatsApp vai pedir para você escolher o contato.') + '</p>';
  return {
    titulo: 'Recibo nº ' + r.numero, html: h,
    mount: async () => {
      p.texto = txt; reciboBlob = null;
      reciboNome = 'recibo-' + r.numero + '-' + norm(r.cliente).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png';
      await fontesRecibo();
      const cv = desenharRecibo(r);
      const img = $('#rec-img'); if (!img) return;
      cv.toBlob((b) => { reciboBlob = b; }, 'image/png');
      const ld = $('#rec-load'); if (ld) ld.remove();
      const papel = $('#rec-papel'), car = $('#rec-carimbo'), k = cv.carimbo;
      if (ultimaTr !== 'push' || Mov.reduz() || !papel || !car || !k) { img.src = cv.toDataURL('image/png'); if (car) car.remove(); return; }
      // primeiro o papel sem o carimbo desce da impressora; depois o carimbo bate e fica a imagem completa
      img.src = desenharRecibo(r, true).toDataURL('image/png');
      car.src = k.cv.toDataURL('image/png');
      car.style.left = (k.x / cv.larg * 100) + '%'; car.style.top = (k.y / cv.alt * 100) + '%'; car.style.width = (k.S / cv.larg * 100) + '%';
      await new Promise((ok) => { if (img.complete && img.naturalWidth) ok(); else img.onload = ok; });
      await Mov.imprimir(papel, car);
      if (!img.isConnected) return;
      img.src = cv.toDataURL('image/png'); car.remove();
    },
  };
};

/* ---------- Formulário de locação ---------- */
function initLocForm(id) {
  if (id) {
    const l = S.locacoes.find((x) => x.id === id); if (!l) return null;
    const j = jogosDe(l.itens); const qtd = {};
    avulsosDe(l.itens).forEach((i) => { qtd[i.produto_id] = String((Number(qtd[i.produto_id]) || 0) + (Number(i.quantidade) || 0)); });
    return { id: id, clienteNome: l.cliente_nome || '', telefone: l.cliente_telefone || '', endereco: l.endereco || '',
      jogos: j ? String(j) : '', qtd: qtd,
      retirada: l.data_retirada, devolucao: l.data_devolucao_prevista, valorBase: numInput(l.valor_base), baseAuto: false, sinal: '0', obs: l.observacoes || '' };
  }
  return { id: null, clienteNome: '', telefone: '', endereco: '', jogos: '', qtd: {},
    retirada: hojeISO(), devolucao: '', valorBase: '0', baseAuto: true, sinal: '0', obs: '' };
}
/** Uma linha da lista "O que vai ser alugado": nome, preço, disponibilidade e a quantidade (digita direto). */
function linhaEscolha(chave, nome, detalhe, valor) {
  const n = Number(valor) || 0;
  return '<div class="pick' + (n > 0 ? ' on' : '') + '" id="row-' + chave + '"><div class="grow"><div class="pick-nome">' + esc(nome) + '</div><div class="sub">' + detalhe + '</div><div class="hint" id="h-' + chave + '"></div></div>' +
    '<div class="step"><button type="button" data-act="menos" data-k="' + chave + '" aria-label="Diminuir ' + esc(nome) + '">' + ic('minus', 20) + '</button>' +
    '<input class="mono" data-q="' + chave + '" inputmode="numeric" placeholder="0" value="' + esc(valor || '') + '" aria-label="Quantidade de ' + esc(nome) + '">' +
    '<button type="button" data-act="mais" data-k="' + chave + '" aria-label="Aumentar ' + esc(nome) + '">' + ic('plus', 20) + '</button></div></div>';
}
function escolhaHtml(fs) {
  const cj = cfgJogo();
  let h = '';
  if (cj.ok) h += linhaEscolha('jogos', 'Jogo completo', '1 mesa + ' + R.CADEIRAS_POR_JOGO + ' cadeiras · <span class="mono">' + money(cj.preco) + '</span>/dia', fs.jogos);
  else h += '<div class="pick"><div class="grow"><div class="title">Jogo completo</div><div class="hint">Aparece quando houver no Estoque um item do tipo <b>Mesa</b> e outro do tipo <b>Cadeira</b>. ' + (cj.mesa ? 'Falta marcar a cadeira.' : cj.cadeira ? 'Falta marcar a mesa.' : 'Abra cada item no Estoque e escolha o tipo.') + '</div></div></div>';
  produtos().forEach((p) => { h += linhaEscolha(p.id, p.nome, '<span class="mono">' + money(p.valor_diaria) + '</span>/dia', fs.qtd[p.id]); });
  return h;
}
/** Itens que a locação realmente usa do estoque: jogos viram mesas + cadeiras, mais os avulsos. */
function expandirItens(fs) {
  const prods = produtos(), cj = cfgJogo();
  const j = Math.max(0, Math.floor(Number(fs.jogos) || 0));
  const out = [];
  if (j && cj.ok) {
    out.push({ produto_id: cj.mesa.id, produto_nome: cj.mesa.nome, produto_tipo: 'mesa', quantidade: j, do_jogo: true });
    out.push({ produto_id: cj.cadeira.id, produto_nome: cj.cadeira.nome, produto_tipo: 'cadeira', quantidade: j * R.CADEIRAS_POR_JOGO, do_jogo: true });
  }
  prods.forEach((pr) => {
    const q = Math.max(0, Math.floor(Number(fs.qtd[pr.id]) || 0));
    if (q > 0) out.push({ produto_id: pr.id, produto_nome: pr.nome, produto_tipo: pr.tipo, quantidade: q });
  });
  return out;
}
function somaPorProduto(itens) { const m = {}; itens.forEach((i) => { m[i.produto_id] = (m[i.produto_id] || 0) + (Number(i.quantidade) || 0); }); return Object.keys(m).map((k) => ({ produto_id: k, quantidade: m[k] })); }
function derivados(fs) {
  const prods = produtos(), cj = cfgJogo();
  const ret = fs.retirada, dev = fs.devolucao;
  const datasOk = ret && dev && dev >= ret;
  const dias = datasOk ? R.diasLocacao(ret, dev) : null;
  const j = Math.max(0, Math.floor(Number(fs.jogos) || 0));
  if (fs.baseAuto) {
    const avulsos = prods.reduce((s, p) => s + (Number(p.valor_diaria) || 0) * (Math.max(0, Math.floor(Number(fs.qtd[p.id]) || 0))), 0);
    fs.valorBase = numInput(avulsos + (cj.ok ? j * cj.preco : 0));
    const el = $('#f-base'); if (el && document.activeElement !== el) el.value = fs.valorBase;
  }
  const base = parseNum(fs.valorBase) || 0;
  const pct = dias ? R.percentualAcrescimo(dias) : 0;
  const total = dias ? R.calcularValorTotal(base, dias) : base;
  const set = (sel, t) => { const e = $(sel); if (e) e.textContent = t; };
  set('#f-dias', dias ? dias + ' diária' + (dias > 1 ? 's' : '') : '—');
  set('#f-pct', pct + '%');
  set('#f-total', money(total));
  set('#f-dataerro', ret && dev && dev < ret ? 'A retirada não pode ser antes da entrega.' : '');
  const dispo = datasOk ? R.disponibilidadeProdutos(prods, locacoes(), ret, dev, hojeISO(), fs.id || undefined) : [];
  const uso = {}; // quanto o próprio pedido já usa de cada produto
  expandirItens(fs).forEach((i) => { uso[i.produto_id] = (uso[i.produto_id] || 0) + i.quantidade; });
  const marcar = (chave, n, texto, falta) => {
    const e = $('#h-' + chave); if (e) { e.textContent = texto; e.className = 'hint' + (falta ? ' falta' : ''); }
    const r = $('#row-' + chave); if (r) r.classList.toggle('on', n > 0);
  };
  const qtdDe = (pid) => Math.max(0, Math.floor(Number(fs.qtd[pid]) || 0));
  if (cj.ok) {
    let txt = '', falta = false;
    if (datasOk) {
      const dm = dispo.find((x) => x.id === cj.mesa.id), dc = dispo.find((x) => x.id === cj.cadeira.id);
      const livres = Math.max(0, R.jogosCompletos((dm ? dm.disponivel : 0) - qtdDe(cj.mesa.id), (dc ? dc.disponivel : 0) - qtdDe(cj.cadeira.id)));
      falta = j > livres;
      txt = livres + ' livre' + (livres === 1 ? '' : 's') + ' nessas datas' + (falta ? ' — você pediu mais do que tem' : '');
    }
    marcar('jogos', j, txt, falta);
  }
  prods.forEach((p) => {
    const n = qtdDe(p.id);
    if (!datasOk) return marcar(p.id, n, '', false);
    const d = dispo.find((x) => x.id === p.id);
    const disp = Math.max(0, (d ? d.disponivel : 0) - ((uso[p.id] || 0) - n));
    const falta = n > disp;
    marcar(p.id, n, disp + ' livre' + (disp === 1 ? '' : 's') + ' nessas datas' + (falta ? ' — você pediu mais do que tem' : ''), falta);
  });
  const partes = [];
  if (cj.ok && j) partes.push(nJogos(j));
  prods.forEach((p) => { const n = qtdDe(p.id); if (n) partes.push(n + 'x ' + p.nome); });
  set('#f-resumo', partes.length ? partes.join(' · ') : 'Nada escolhido ainda');
  if (!datasOk) set('#f-dispaviso', 'Escolha a data de retirada para ver quanto está livre.'); else set('#f-dispaviso', '');
  const ml = $('#f-maps');
  if (ml) { const end = fs.endereco.trim(); ml.hidden = !end; if (end) ml.href = mapsUrl(end); }
}
VIEWS.locacaoForm = function (p) {
  const titulo = p.id ? 'Editar locação' : 'Nova locação';
  if (!S.produtos.length) return { titulo: titulo, html: vazioBox('Cadastre pelo menos um item no Estoque antes de criar uma locação.', 'tableFurniture', btn('Cadastrar item', 'novoProduto', { icon: 'plus' })) };
  if (!p.fs) { p.fs = initLocForm(p.id); if (!p.id && p.retirada) p.fs.retirada = p.retirada; }
  if (!p.fs) return naoEncontrado(titulo);
  const fs = p.fs;
  const cj = cfgJogo();
  const pagoAtual = p.id ? pagoDe(p.id) : 0;
  let h = '<form id="form" novalidate>' +
    '<label class="field"><span>Cliente</span><input class="input" data-f="clienteNome" list="lista-clientes" autocomplete="off" placeholder="Nome do cliente" value="' + esc(fs.clienteNome) + '"></label>' +
    '<datalist id="lista-clientes">' + clientes().map((c) => '<option value="' + esc(c.nome) + '"></option>').join('') + '</datalist>' +
    '<label class="field"><span>Telefone</span><input class="input" data-f="telefone" type="tel" inputmode="tel" placeholder="(68) 99999-9999 (opcional)" value="' + esc(fs.telefone) + '"></label>' +
    '<label class="field"><span>Endereço do evento</span><input class="input" data-f="endereco" placeholder="Rua, número, bairro, cidade" value="' + esc(fs.endereco) + '"></label>' +
    '<a class="link" id="f-maps" target="_blank" rel="noopener" href="#" hidden style="margin:-8px 0 14px">' + ic('mapMarkerOutline', 18) + 'Ver no ' + MAPAS + '</a>' +
    '<div class="two"><label class="field"><span>Entrega</span><input class="input" type="date" data-f="retirada" value="' + esc(fs.retirada) + '"></label>' +
    '<label class="field"><span>Retirada prevista</span><input class="input" type="date" data-f="devolucao" value="' + esc(fs.devolucao) + '"></label></div>' +
    '<p class="erro" id="f-dataerro" role="alert"></p>' +
    '<div class="field"><span class="flabel">O que vai ser alugado</span><p class="hint" id="f-dispaviso" style="margin:-2px 0 8px"></p>' +
    '<div class="sheet">' + escolhaHtml(fs) + '<div class="pick-total"><span class="muted">Escolhido</span><span id="f-resumo">Nada escolhido ainda</span></div></div></div>' +
    '<div class="sheet calc"><div class="srow"><span class="muted">Período</span><span class="mono" id="f-dias">—</span></div>' +
    '<div class="srow"><span class="muted">Acréscimo</span><span class="mono" id="f-pct">0%</span></div>' +
    '<div class="srow"><strong>Valor total</strong><span class="mono" style="font-size:20px" id="f-total">R$ 0,00</span></div></div>' +
    '<label class="field"><span>Valor base (R$), antes do acréscimo por período</span><input class="input mono" id="f-base" data-f="valorBase" inputmode="decimal" value="' + esc(fs.valorBase) + '">' +
    '<div class="help">Sugerido pela soma dos jogos e itens. Você pode ajustar.</div></label>' +
    (p.id
      ? '<div class="field"><span class="flabel">Valor pago até agora</span><div class="mono" style="font-size:16px">' + money(pagoAtual) + '</div><div class="help">Para registrar um novo pagamento, use o botão na tela da locação.</div></div>'
      : '<label class="field"><span>Sinal pago agora (R$)</span><input class="input mono" data-f="sinal" inputmode="decimal" placeholder="0,00" value="' + esc(fs.sinal) + '"></label>') +
    '<label class="field"><span>Observações</span><textarea class="input" data-f="obs" placeholder="Detalhes da montagem, ponto de referência…">' + esc(fs.obs) + '</textarea></label>' +
    '<p class="erro" id="f-erro" role="alert"></p>' +
    btn(p.id ? 'Salvar alterações' : 'Salvar locação', 'salvarLoc', { cls: 'btn-primary btn-block' }) + '</form>';
  return { titulo: titulo, html: h, mount: () => derivados(fs) };
};

async function salvarLocacao(forcar) {
  const p = atual().params, fs = p.fs;
  const erro = (m) => { const e = $('#f-erro'); if (e) e.textContent = m; };
  const nome = fs.clienteNome.trim();
  if (!nome) return erro('Informe o nome do cliente.');
  const itensFinal = expandirItens(fs);
  if (!itensFinal.length) return erro('Digite a quantidade de pelo menos um item em “O que vai ser alugado”.');
  if (!fs.retirada) return erro('Informe a data de retirada.');
  if (!fs.devolucao) return erro('Informe a data de retirada prevista.');
  if (fs.devolucao < fs.retirada) return erro('A retirada não pode ser antes da entrega.');
  erro('');
  const prods = produtos();
  if (!forcar) {
    const pedido = somaPorProduto(itensFinal);
    const dispo = R.disponibilidadeProdutos(prods, locacoes(), fs.retirada, fs.devolucao, hojeISO(), fs.id || undefined);
    const problemas = R.validarEstoqueSuficiente(pedido, dispo);
    if (problemas.length) {
      return dialogo({
        titulo: 'Estoque insuficiente',
        texto: 'Você não tem estoque suficiente para essas datas:\n\n' + problemas.map((x) => '• ' + x.produto_nome + ': pedido ' + x.pedido + ', disponível ' + x.disponivel).join('\n') + '\n\nDeseja confirmar mesmo assim?',
        botoes: [{ label: 'Revisar' }, { label: 'Confirmar mesmo assim', cls: 'btn-danger', acao: () => salvarLocacao(true) }],
      });
    }
  }
  const dias = R.diasLocacao(fs.retirada, fs.devolucao);
  const base = parseNum(fs.valorBase) || 0;
  try {
    // cliente: reaproveita pelo nome (sem diferenciar maiúsculas) ou cria um novo
    const tel = fmtTel(fs.telefone), end = fs.endereco.trim();
    let cli = S.clientes.find((c) => norm(c.nome) === norm(nome));
    if (cli) {
      const novo = Object.assign({}, cli);
      let mudou = false;
      if (tel && tel !== (cli.telefone || '')) { novo.telefone = tel; mudou = true; }
      if (end && end !== (cli.endereco || '')) { novo.endereco = end; mudou = true; }
      if (mudou) cli = await put('clientes', novo);
    } else {
      cli = await put('clientes', { nome: nome, telefone: tel, endereco: end, observacoes: '', criado_em: new Date().toISOString() });
    }
    const antigo = fs.id ? S.locacoes.find((x) => x.id === fs.id) : null;
    const loc = Object.assign({}, antigo || {}, {
      id: fs.id || uid(), cliente_id: cli.id, cliente_nome: nome, cliente_telefone: tel, endereco: end,
      itens: itensFinal,
      data_retirada: fs.retirada, data_devolucao_prevista: fs.devolucao, data_devolucao_real: antigo ? antigo.data_devolucao_real || null : null, entregue_em: antigo ? antigo.entregue_em || null : null, conf: antigo && antigo.conf ? antigo.conf : undefined,
      valor_base: base, dias: dias, percentual_acrescimo: R.percentualAcrescimo(dias), valor_total: R.calcularValorTotal(base, dias),
      observacoes: fs.obs.trim(), criado_em: antigo ? antigo.criado_em : new Date().toISOString(),
      numero: antigo && antigo.numero ? antigo.numero : proxNumero(),
    });
    await put('locacoes', loc);
    const sinal = parseNum(fs.sinal) || 0;
    if (!fs.id && sinal > 0) await put('pagamentos', { locacao_id: loc.id, valor: sinal, data: hojeISO(), observacao: 'Sinal na criação da locação', criado_em: new Date().toISOString() });
    voltar(); celebrar(fs.id ? 'Alterações salvas' : 'Locação salva');
  } catch (e) { /* aviso já mostrado */ }
}

VIEWS.pagamentoForm = function (p) {
  const l = locacoes().find((x) => x.id === p.id);
  if (!l) return naoEncontrado('Registrar pagamento');
  const pend = pendenteDe(l);
  if (!p.fs) p.fs = { valor: pend > 0 ? numInput(pend) : '', data: hojeISO(), obs: '', forma: '' };
  const fs = p.fs;
  const h = '<div class="sheet" style="padding:14px;margin-bottom:20px"><div class="title">' + esc(l.cliente_nome) + '</div>' +
    '<div class="row-between" style="margin-top:8px"><span class="sub">Total</span><span class="mono">' + money(l.valor_total) + '</span></div>' +
    '<div class="row-between" style="margin-top:6px"><span class="sub">Falta pagar</span><span class="mono c-danger">' + money(pend) + '</span></div></div>' +
    '<form id="form" novalidate><label class="field"><span>Valor recebido (R$)</span><input class="input mono" data-f="valor" inputmode="decimal" value="' + esc(fs.valor) + '"></label>' +
    '<div class="field"><span>Forma de pagamento</span><div class="chips-wrap" role="group" aria-label="Forma de pagamento">' + FORMAS.map((f) => '<button class="chip" data-act="formaPag" data-v="' + f + '" aria-pressed="' + (fs.forma === f) + '">' + f + '</button>').join('') + '</div></div>' +
    '<label class="field"><span>Data</span><input class="input" type="date" data-f="data" value="' + esc(fs.data) + '"></label>' +
    '<label class="field"><span>Observação</span><input class="input" data-f="obs" placeholder="(opcional)" value="' + esc(fs.obs) + '"></label>' +
    '<p class="erro" id="f-erro" role="alert"></p>' + btn('Registrar pagamento', 'salvarPag', { cls: 'btn-primary btn-block', icon: 'cashPlus' }) + '</form>';
  return { titulo: 'Registrar pagamento', html: h };
};

VIEWS.estoque = function () {
  const hoje = hojeISO();
  const disp = dispDia(produtos(), locacoes(), hoje, hoje);
  const resumo = R.resumoEstoque(disp);
  const TL = { mesa: 'Mesa', cadeira: 'Cadeira', outro: 'Outro item' };
  const TI = { mesa: 'tableFurniture', cadeira: 'seatOutline', outro: 'packageVariantClosed' };
  let h = '<div class="head"><h1 class="page">Estoque</h1>' + btn('Novo item', 'novoProduto', { sm: true, icon: 'plus' }) + '</div>';
  if (!disp.length) {
    return { html: h + vazioBox('Nenhum item cadastrado. Cadastre as mesas, cadeiras e outros itens que você aluga.', 'tableFurniture', btn('Cadastrar primeiro item', 'novoProduto', { icon: 'plus' })) };
  }
  const cj = cfgJogo();
  h += '<div class="sheet" style="margin-bottom:20px"><div class="srow" style="align-items:flex-start"><div class="tipo-ico">' + ic('tableFurniture', 22) + '</div><div class="grow">' +
    '<div class="row-between" style="align-items:baseline"><div class="title">Jogo completo</div><span class="mono" style="font-size:15px">' + money(cj.preco) + '<span class="muted" style="font-family:var(--fText);font-weight:400;font-size:13px">/dia</span></span></div>' +
    '<div class="sub">1 mesa + ' + R.CADEIRAS_POR_JOGO + ' cadeiras' + (cj.ok ? ' · ' + esc(cj.mesa.nome) + ' e ' + esc(cj.cadeira.nome) : '') + '</div>' +
    (cj.ok
      ? '<div class="row-between" style="margin-top:8px"><span class="muted" style="font-size:13.5px"><span class="mono" style="color:var(--ink);font-size:14.5px">' + resumo.jogosCompletos + '</span> jogos livres hoje</span>' + btn('Editar', 'editJogo', { cls: 'btn-ghost', sm: true, icon: 'pencilOutline' }) + '</div>'
      : '<div class="hint" style="margin-top:8px">Cadastre pelo menos uma mesa e uma cadeira para usar jogos completos.</div>') +
    '</div></div></div>';
  h += '<h2 class="sec">Itens do estoque</h2>';
  h += '<div class="sheet">' + disp.map((p) => {
    const total = Number(p.quantidade_total) || 0, uso = Math.max(0, total - p.disponivel);
    return '<div class="srow" style="align-items:flex-start"><div class="tipo-ico">' + ic(TI[p.tipo] || TI.outro, 22) + '</div><div class="grow">' +
      '<div class="title">' + esc(p.nome) + '</div><div class="sub">' + (TL[p.tipo] || 'Item') + ' · <span class="mono">' + money(p.valor_diaria) + '</span> por diária</div>' +
      '<div class="mini-track">' + (p.disponivel > 0 ? '<i style="flex:' + p.disponivel + ';background:var(--primary)"></i>' : '') + (uso > 0 ? '<i style="flex:' + uso + ';background:var(--line)"></i>' : '') + '</div>' +
      '<div class="row-between" style="margin-top:6px"><span class="muted" style="font-size:13.5px"><span class="mono" style="color:var(--ink);font-size:14.5px">' + p.disponivel + '</span> livres de <span class="mono">' + total + '</span></span>' +
      btn('Editar', 'editProduto', { cls: 'btn-ghost', sm: true, icon: 'pencilOutline', id: p.id }) + '</div>' +
      (p.observacoes ? '<div class="sub">' + esc(p.observacoes) + '</div>' : '') + '</div></div>';
  }).join('') + '</div>';
  return { html: h };
};

VIEWS.produtoForm = function (p) {
  const titulo = p.id ? 'Editar item' : 'Novo item';
  if (!p.fs) {
    if (p.id) {
      const x = S.produtos.find((y) => y.id === p.id); if (!x) return naoEncontrado(titulo);
      p.fs = { nome: x.nome, tipo: x.tipo, quantidade: String(x.quantidade_total), valor: numInput(x.valor_diaria), obs: x.observacoes || '' };
    } else p.fs = { nome: '', tipo: 'outro', quantidade: '', valor: '', obs: '', tipoAuto: true };
  }
  const fs = p.fs;
  const TIPOS = [['mesa', 'Mesa', 'tableFurniture'], ['cadeira', 'Cadeira', 'seatOutline'], ['outro', 'Outro', 'packageVariantClosed']];
  const h = '<form id="form" novalidate><label class="field"><span>Nome do item</span><input class="input" data-f="nome" placeholder="Ex.: Mesa retangular, Cadeira plástica" value="' + esc(fs.nome) + '"></label>' +
    '<div class="field"><span class="flabel">Tipo</span><div class="two" role="group" aria-label="Tipo">' + TIPOS.map((t) => '<button class="chip" style="justify-content:center;min-height:48px" data-act="tipo" data-v="' + t[0] + '" aria-pressed="' + (fs.tipo === t[0]) + '">' + ic(t[2], 18) + t[1] + '</button>').join('') + '</div>' +
    '<div class="help" id="tipo-help">' + ajudaTipo(fs.tipo) + '</div></div>' +
    '<div class="two"><label class="field"><span>Quantidade total</span><input class="input mono" data-f="quantidade" inputmode="numeric" placeholder="0" value="' + esc(fs.quantidade) + '"></label>' +
    '<label class="field"><span>Valor por diária (R$)</span><input class="input mono" data-f="valor" inputmode="decimal" placeholder="0,00" value="' + esc(fs.valor) + '"></label></div>' +
    '<label class="field"><span>Observações</span><textarea class="input" data-f="obs" placeholder="Cor, material, estado de conservação…">' + esc(fs.obs) + '</textarea></label>' +
    '<p class="erro" id="f-erro" role="alert"></p><div class="stack">' + btn('Salvar item', 'salvarProduto', { cls: 'btn-primary btn-block' }) +
    (p.id ? btn('Excluir item', 'excluirProduto', { cls: 'btn-danger btn-block', icon: 'trashCanOutline' }) : '') + '</div></form>';
  return { titulo: titulo, html: h };
};

VIEWS.jogoForm = function (p) {
  const cj = cfgJogo();
  if (!cj.ok) return { titulo: 'Jogo completo', html: vazioBox('Cadastre pelo menos uma mesa e uma cadeira no Estoque.', 'tableFurniture', btn('Voltar', 'voltar', { cls: 'btn-outline', sm: true })) };
  if (!p.fs) p.fs = { preco: numInput(cj.preco), mesa_id: cj.mesa.id, cadeira_id: cj.cadeira.id };
  const fs = p.fs;
  const mesas = produtos().filter((x) => x.tipo === 'mesa'), cads = produtos().filter((x) => x.tipo === 'cadeira');
  const sel = (campo, lista, rot) => lista.length > 1
    ? '<label class="field"><span>' + rot + '</span><select class="input" data-f="' + campo + '">' + lista.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === fs[campo] ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join('') + '</select></label>'
    : '';
  const h = '<form id="form" novalidate><label class="field"><span>Preço do jogo por diária (R$)</span><input class="input mono" data-f="preco" inputmode="decimal" value="' + esc(fs.preco) + '">' +
    '<div class="help">Esse valor entra no total quando você coloca jogos completos numa locação. O acréscimo por período continua valendo.</div></label>' +
    sel('mesa_id', mesas, 'Mesa usada no jogo') + sel('cadeira_id', cads, 'Cadeira usada no jogo') +
    '<p class="erro" id="f-erro" role="alert"></p>' + btn('Salvar jogo completo', 'salvarJogo', { cls: 'btn-primary btn-block' }) + '</form>';
  return { titulo: 'Jogo completo', html: h };
};

VIEWS.clientes = function () {
  const locs = locacoes();
  let h = '<div class="head"><h1 class="page">Clientes</h1>' + btn('Novo', 'novoCliente', { sm: true, icon: 'plus' }) + '</div>';
  const cs = clientes();
  if (!cs.length) return { html: h + vazioBox('Nenhum cliente ainda. Eles são cadastrados sozinhos quando você registra uma locação, ou você pode cadastrar agora.', 'accountGroupOutline', btn('Cadastrar cliente', 'novoCliente', { icon: 'plus' })) };
  h += '<div class="sheet">' + cs.map((c) => {
    const lc = locs.filter((l) => norm(l.cliente_nome) === norm(c.nome));
    const pend = lc.reduce((s, l) => s + pendenteDe(l), 0);
    return '<div class="crow"><button class="srow" data-act="abrirCliente" data-id="' + esc(c.id) + '"><div class="grow"><div class="title ellipsis">' + esc(c.nome) + '</div><div class="sub ellipsis">' + (c.telefone ? esc(fmtTel(c.telefone)) + ' · ' : '') + lc.length + ' locaç' + (lc.length === 1 ? 'ão' : 'ões') + '</div></div>' +
      (pend > 0 ? '<div style="text-align:right"><div class="mono c-danger" style="font-size:14.5px">' + money(pend) + '</div><div class="c-danger" style="font-size:12.5px">em aberto</div></div>' : '') +
      '<span class="muted">' + ic('chevronRight', 22) + '</span></button></div>';
  }).join('') + '</div>';
  return { html: h };
};

VIEWS.cliente = function (p) {
  const c = S.clientes.find((x) => x.id === p.id);
  if (!c) return naoEncontrado('Cliente');
  const hoje = hojeISO();
  const lc = locacoes().filter((l) => norm(l.cliente_nome) === norm(c.nome));
  let h = '<h1 class="page">' + esc(c.nome) + '</h1>' +
    (c.telefone ? '<div style="margin-top:10px">' + telWa(c.telefone, c.nome) + '</div>' : '');
  if (c.endereco) h += '<div style="margin-top:14px">' + enderecoLink(c.endereco) + '</div>';
  if (c.observacoes) h += '<div class="card" style="margin-top:14px;white-space:pre-line">' + esc(c.observacoes) + '</div>';
  h += '<section style="margin:22px 0 8px"><h2 class="sec">Histórico de locações</h2>' + (lc.length ? lc.map((l) => ficha(l, hoje)).join('') : vazioBox('Este cliente ainda não tem locações.', 'calendarMonthOutline')) + '</section>';
  h += btn('Editar cliente', 'editCliente', { cls: 'btn-outline btn-block', icon: 'pencilOutline', id: c.id });
  return { titulo: 'Cliente', html: h };
};

VIEWS.clienteForm = function (p) {
  const titulo = p.id ? 'Editar cliente' : 'Novo cliente';
  if (!p.fs) {
    if (p.id) { const c = S.clientes.find((x) => x.id === p.id); if (!c) return naoEncontrado(titulo); p.fs = { nome: c.nome, telefone: c.telefone || '', endereco: c.endereco || '', obs: c.observacoes || '' }; }
    else p.fs = { nome: '', telefone: '', endereco: '', obs: '' };
  }
  const fs = p.fs;
  const h = '<form id="form" novalidate><label class="field"><span>Nome</span><input class="input" data-f="nome" value="' + esc(fs.nome) + '"></label>' +
    '<label class="field"><span>Telefone</span><input class="input" type="tel" inputmode="tel" data-f="telefone" placeholder="(68) 99999-9999" value="' + esc(fs.telefone) + '"></label>' +
    '<label class="field"><span>Endereço</span><input class="input" data-f="endereco" placeholder="Endereço padrão (pode ajustar em cada locação)" value="' + esc(fs.endereco) + '"></label>' +
    '<label class="field"><span>Observações</span><textarea class="input" data-f="obs">' + esc(fs.obs) + '</textarea></label>' +
    '<p class="erro" id="f-erro" role="alert"></p><div class="stack">' + btn('Salvar cliente', 'salvarCliente', { cls: 'btn-primary btn-block' }) +
    (p.id ? btn('Excluir cliente', 'excluirCliente', { cls: 'btn-danger btn-block', icon: 'trashCanOutline' }) : '') + '</div></form>';
  return { titulo: titulo, html: h };
};

VIEWS.financeiro = function () {
  const pag = S.pagamentos.filter((p) => String(p.data).slice(0, 7) === mesRef);
  const desp = S.despesas.filter((d) => String(d.data).slice(0, 7) === mesRef).sort((a, b) => String(a.data).localeCompare(String(b.data)));
  const recebido = pag.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  const gastos = desp.reduce((s, d) => s + (Number(d.valor) || 0), 0);
  const resultado = recebido - gastos;
  const aReceber = locacoes().reduce((s, l) => s + pendenteDe(l), 0);
  // Falta pagar das locações com entrega neste mês
  const faltaMes = locacoes().filter((l) => String(l.data_retirada).slice(0, 7) === mesRef).reduce((s, l) => s + pendenteDe(l), 0);
  const max = Math.max(1, recebido, gastos, faltaMes);
  const barra = (lbl, v, cor) => '<div><div class="row-between" style="align-items:baseline;margin-bottom:6px"><span class="muted" style="font-weight:500;font-size:14px">' + lbl + '</span><span class="mono" style="font-size:16px" data-odo="fin:' + lbl + '">' + money(v) + '</span></div><div class="bar-track"><i style="width:' + (v / max * 100) + '%;background:' + cor + '"></i></div></div>';
  let h = '<div class="head"><h1 class="page">Financeiro</h1></div>' + fab('novaDespesa', 'Nova despesa');
  h += '<div class="monthnav"><button class="iconbtn" data-act="mesAnt" aria-label="Mês anterior">' + ic('chevronLeft', 24) + '</button><strong>' + mesLabel(mesRef) + (mesRef === mesRefAtual() ? ' (atual)' : '') + '</strong><button class="iconbtn" data-act="mesProx" aria-label="Próximo mês">' + ic('chevronRight', 24) + '</button></div>';
  h += '<div class="sheet" style="padding:18px;margin-bottom:16px"><div class="lbl">Resultado do mês</div><div class="mono fin-res' + (resultado < 0 ? ' neg' : resultado > 0 ? ' pos' : '') + '" style="font-size:32px;margin:2px 0 20px;color:' + (resultado < 0 ? 'var(--danger)' : 'var(--ink)') + '"><span data-odo="fin:resultado">' + money(resultado) + '</span></div>' +
    '<div class="bars">' + barra('Recebido', recebido, 'var(--primary)') + barra('Falta pagar', faltaMes, '#EF9F27') + barra('Despesas', gastos, 'var(--danger)') + '</div>' +
    porForma(pag) +
    '<p class="help" style="margin:12px 0 0">Falta pagar: o que os clientes ainda devem das locações com entrega neste mês.</p></div>';
  h += pizzaFinanceiro();
  h += '<div class="sheet" style="margin-bottom:28px"><div class="srow" style="justify-content:space-between"><div class="grow"><div style="font-weight:600">A receber de clientes</div><div class="sub">Soma de todas as locações, não só deste mês</div></div><span class="mono" style="font-size:17px;color:' + (aReceber > 0 ? 'var(--danger)' : 'var(--ink)') + '">' + money(aReceber) + '</span></div></div>';
  h += '<section class="section"><h2 class="sec">Despesas do mês</h2>' + (desp.length
    ? '<div class="sheet">' + desp.map((d) => '<button class="srow" data-act="editDespesa" data-id="' + esc(d.id) + '" style="justify-content:space-between"><div class="grow"><div class="title">' + esc(d.categoria || 'Despesa') + '</div>' + (d.descricao ? '<div class="sub">' + esc(d.descricao) + '</div>' : '') + '<div class="sub mono" style="font-size:12.5px">' + fmtBR(d.data) + '</div></div><span class="mono c-danger" style="font-size:15.5px">' + money(d.valor) + '</span></button>').join('') + '</div>'
    : vazioBox('Nenhuma despesa lançada neste mês.', 'receiptTextOutline', btn('Lançar despesa', 'novaDespesa', { cls: 'btn-outline', sm: true, icon: 'plus' }))) + '</section>';
  return { html: h };
};

VIEWS.despesaForm = function (p) {
  if (!p.fs) {
    const d = p.id ? S.despesas.find((x) => x.id === p.id) : null;
    p.fs = d ? { id: d.id, categoria: d.categoria || '', valor: String(d.valor).replace('.', ','), data: d.data, descricao: d.descricao || '', criado_em: d.criado_em } : { categoria: '', valor: '', data: hojeISO(), descricao: '' };
  }
  const fs = p.fs;
  // sugestões: tudo que você já usou, do mais usado para o menos usado
  const cont = {};
  S.despesas.forEach((d) => { const c = String(d.categoria || '').trim(); if (c) { const k = norm(c); cont[k] = cont[k] || { nome: c, n: 0 }; cont[k].n++; } });
  const usadas = Object.values(cont).sort((a, b) => b.n - a.n).slice(0, 8);
  const h = '<form id="form" novalidate><label class="field"><span>No que gastou</span><input class="input" data-f="categoria" list="lista-gastos" autocomplete="off" placeholder="Ex.: Gasolina, Equipamento" value="' + esc(fs.categoria) + '"></label>' +
    '<datalist id="lista-gastos">' + usadas.map((u) => '<option value="' + esc(u.nome) + '"></option>').join('') + '</datalist>' +
    (usadas.length ? '<div class="chips-wrap" style="margin:-4px 0 16px" role="group" aria-label="Usados antes">' + usadas.map((u) => '<button class="chip" data-act="usarGasto" data-v="' + esc(u.nome) + '" aria-pressed="' + (norm(fs.categoria) === norm(u.nome)) + '">' + esc(u.nome) + '</button>').join('') + '</div>' : '') +
    '<div class="two"><label class="field"><span>Valor (R$)</span><input class="input mono" data-f="valor" inputmode="decimal" placeholder="0,00" value="' + esc(fs.valor) + '"></label>' +
    '<label class="field"><span>Data</span><input class="input" type="date" data-f="data" value="' + esc(fs.data) + '"></label></div>' +
    '<label class="field"><span>Detalhes</span><input class="input" data-f="descricao" placeholder="(opcional)" value="' + esc(fs.descricao) + '"></label>' +
    '<p class="erro" id="f-erro" role="alert"></p>' + btn(fs.id ? 'Salvar alterações' : 'Salvar despesa', 'salvarDespesa', { cls: 'btn-primary btn-block' }) +
    (fs.id ? btn('Excluir despesa', 'excluirDespesa', { cls: 'btn-ghost btn-block c-danger', icon: 'trashCanOutline' }) : '') + '</form>';
  return { titulo: fs.id ? 'Editar despesa' : 'Nova despesa', html: h };
};

/* ================= Ações ================= */
function fsAtual() { return atual().params.fs; }
function mudarQtd(chave, delta) {
  const fs = fsAtual(); if (!fs) return;
  const atualN = Math.max(0, Math.floor(Number(chave === 'jogos' ? fs.jogos : fs.qtd[chave]) || 0));
  const n = Math.max(0, atualN + delta);
  const v = n ? String(n) : '';
  if (chave === 'jogos') fs.jogos = v; else fs.qtd[chave] = v;
  const el = document.querySelector('[data-q="' + chave + '"]'); if (el) el.value = v;
  derivados(fs);
}
function erroForm(m) { const e = $('#f-erro'); if (e) e.textContent = m; }
async function tentar(fn) { try { await fn(); } catch (e) { /* aviso já mostrado */ } }

const ACT = {
  tab: (d) => setTab(d.tab),
  voltar: () => voltar(),
  verAtrasadas: () => { filtroLoc = 'atrasada'; setTab('locacoes'); },
  filtro: (d) => { filtroLoc = d.f; render(); },
  abrirLoc: (d) => ir('locacao', { id: d.id }),
  novaLoc: () => ir('locacaoForm', {}),
  novaLocDia: (d) => ir('locacaoForm', { retirada: d.id }),
  agDia: (d) => { agDia = d.d; agMes = d.d.slice(0, 7); agSem = inicioSemana(d.d); render(); const el = document.querySelector('.dia-det'); if (el && el.getBoundingClientRect().top > window.innerHeight - 120) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  agAnt: () => { if (agVer === 'semana') agSem = addDias(agSem, -7); else agMes = mesAdj(agMes, -1); render(); },
  agProx: () => { if (agVer === 'semana') agSem = addDias(agSem, 7); else agMes = mesAdj(agMes, 1); render(); },
  agHoje: () => { agMes = mesRefAtual(); agDia = null; agSem = inicioSemana(hojeISO()); render(); },
  agVer: () => {
    const sel = agDia || hojeISO();
    if (agVer === 'semana') { agVer = 'mes'; agMes = (agDia || addDias(agSem, 3)).slice(0, 7); }
    else { agVer = 'semana'; agSem = inicioSemana(agDia && agDia.slice(0, 7) === agMes ? sel : (agMes === mesRefAtual() ? hojeISO() : agMes + '-01')); }
    render();
  },
  copiaSeguranca: () => fazerCopia(),
  abrirBackup: () => ir('backup', {}),
  renumerar: () => {
    const n = Math.floor(parseNum(fsAtual().inicio));
    if (!(n >= 1 && n <= 999999)) return erroForm('Escolha um número entre 1 e 999999.');
    const total = real.locacoes.length;
    dialogo({ titulo: 'Renumerar a partir de ' + numTxt({ numero: n }), texto: total ? 'As ' + total + ' locações ficam com números de ' + pad4(n) + ' a ' + pad4(n + total - 1) + '. Recibos já enviados aos clientes continuam com o número antigo.' : 'A primeira locação será a ' + numTxt({ numero: n }) + '.',
      botoes: [{ label: 'Cancelar' }, { label: 'Renumerar', cls: 'btn-primary', acao: () => { renumerarTudo(n); render(); toast('Locações renumeradas a partir de ' + numTxt({ numero: n })); } }] });
  },
  abrirInstalar: () => ir('instalar', {}),
  waRota: (d, el) => { const l = S.locacoes.find((x) => x.id === d.id); if (l && el) el.href = waLink(l.cliente_telefone, msgRota(l, d.tipo, !!d.vespera)); return true; },
  conferir: async (d) => {
    const l = S.locacoes.find((x) => x.id === d.id); if (!l) return;
    const conf = JSON.parse(JSON.stringify(l.conf || {})); const lista = conf[d.lista] || (conf[d.lista] = {});
    const ps = pecasDe([l]), antes = ps.length && ps.every((p) => lista[p.chave]);
    if (lista[d.k]) delete lista[d.k]; else lista[d.k] = true;
    ckNovo = lista[d.k] ? d.id + '|' + d.lista + '|' + d.k : null; ckOnda = !antes && ps.length && ps.every((p) => lista[p.chave]) ? d.id + '|' + d.lista : false;
    const y = window.scrollY; await put('locacoes', Object.assign({}, l, { conf: conf })); render(); window.scrollTo(0, y); ckNovo = null; ckOnda = false;
  },
  formaPag: (d) => { const fs = fsAtual(); fs.forma = fs.forma === d.v ? '' : d.v; document.querySelectorAll('[data-act="formaPag"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === fs.forma))); },
  visualNovo: () => { const on = !visualNovo(); try { localStorage.setItem(LS_VISUAL, on ? '1' : '0'); } catch (e) { /* ignora */ } document.documentElement.classList.toggle('v2', on); const y = window.scrollY; render(); window.scrollTo(0, y); toast(on ? 'Visual novo ligado' : 'Visual de sempre'); },
  exibirMapa: () => { try { localStorage.setItem(LS_MAPA, exibirMapa() ? '0' : '1'); } catch (e) { /* ignora */ } const y = window.scrollY; render(); window.scrollTo(0, y); },
  abrirMapa: () => { mapaSel = null; marcandoId = planoRota(hojeISO()).casaNao ? 'casa' : null; ir('mapaRota'); },
  mapaCam: (d) => { mapaCam = d.m; if (window.Mapa3D) Mapa3D.camera(mapaCam); document.querySelectorAll('[data-act="mapaCam"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === mapaCam))); },
  mapaSel: (d) => {
    mapaSel = d.id && mapaSel !== d.id ? d.id : null; if (window.Mapa3D) Mapa3D.selecionar(mapaSel);
    const el = document.getElementById('mapa-sheet'); if (el) el.innerHTML = sheetMapa(planoRota(hojeISO()));
    const m = document.querySelector('.mapa-wrap'); if (mapaSel && m && m.getBoundingClientRect().top < -40) m.scrollIntoView({ behavior: 'smooth' });
  },
  marcarNoMapa: (d) => { marcandoId = d.id; mapaSel = null; if (atual().view !== 'mapaRota') ir('mapaRota'); else render(true); },
  cancelarMarcar: () => { marcandoId = null; render(); },
  salvarCasa: async () => {
    const v = String((fsAtual() || {}).casa || '').trim();
    await put('config', Object.assign({}, S.config.find((x) => x.id === 'casa') || {}, { id: 'casa', endereco: v || CASA_PADRAO }));
    rotaBuscando = ''; toast('Ponto de saída guardado'); render();
  },
  conferirRota: (d) => {
    const l = S.locacoes.find((x) => x.id === d.id); if (!l) return;
    checklist(l, d.lista, () => null);
  },
  marcarEntregue: async (d) => {
    const l = S.locacoes.find((x) => x.id === d.id); if (!l) return;
    if (l.entregue_em) { await put('locacoes', Object.assign({}, l, { entregue_em: null })); render(); return toast('Entrega desmarcada'); }
    perguntarPagamento(l, 'entrega', async () => {
      const anim = Mov.morfar(document.querySelector('[data-act="marcarEntregue"][data-id="' + CSS.escape(l.id) + '"]'));
      await put('locacoes', Object.assign({}, S.locacoes.find((x) => x.id === l.id) || l, { entregue_em: hojeISO(), feito_ent_em: new Date().toISOString() }));
      await anim; render(); toast('Entrega de ' + l.cliente_nome + ' feita');
    });
  },
  marcarRecolhido: async (d) => {
    const l = S.locacoes.find((x) => x.id === d.id); if (!l) return;
    if (l.data_devolucao_real) { await put('locacoes', Object.assign({}, l, { data_devolucao_real: null })); render(); return toast('Recolhimento desmarcado'); }
    perguntarPagamento(l, 'recolhimento', async () => {
      const anim = Mov.morfar(document.querySelector('[data-act="marcarRecolhido"][data-id="' + CSS.escape(l.id) + '"]'));
      await put('locacoes', Object.assign({}, S.locacoes.find((x) => x.id === l.id) || l, { data_devolucao_real: hojeISO(), feito_rec_em: new Date().toISOString() }));
      await anim; render(); toast('Recolhido: os jogos já contam como livres');
    });
  },
  restaurar: () => { const i = document.getElementById('arq-copia'); if (i) { i.value = ''; i.click(); } },
  editLoc: (d) => ir('locacaoForm', { id: d.id }),
  pagar: (d) => ir('pagamentoForm', { id: d.id }),
  novoProduto: () => ir('produtoForm', {}),
  editProduto: (d) => ir('produtoForm', { id: d.id }),
  novoCliente: () => ir('clienteForm', {}),
  abrirCliente: (d) => ir('cliente', { id: d.id }),
  editCliente: (d) => ir('clienteForm', { id: d.id }),
  novaDespesa: () => ir('despesaForm', {}),
  mesAnt: () => { mesRef = mesAdj(mesRef, -1); render(); },
  mesProx: () => { mesRef = mesAdj(mesRef, 1); render(); },
  entrarDemo: () => { demo = dadosExemplo(); numerarLocacoes(demo); S = demo; setTab('inicio'); toast('Dados de exemplo carregados. Nada é salvo.'); },
  sairDemo: () => { demo = null; S = real; setTab('inicio'); },

  devolver: (d) => dialogo({ titulo: 'Marcar como recolhido', texto: 'Os itens voltam para o estoque a partir de hoje.', botoes: [{ label: 'Cancelar' }, { label: 'Confirmar', cls: 'btn-primary', acao: () => tentar(async () => {
    const l = S.locacoes.find((x) => x.id === d.id); await put('locacoes', Object.assign({}, l, { data_devolucao_real: hojeISO() })); render(); toast('Recolhido: os jogos já contam como livres'); }) }] }),
  reabrir: (d) => dialogo({ titulo: 'Reabrir locação', texto: 'Isso volta a considerar os itens como comprometidos.', botoes: [{ label: 'Cancelar' }, { label: 'Confirmar', cls: 'btn-primary', acao: () => tentar(async () => {
    const l = S.locacoes.find((x) => x.id === d.id); await put('locacoes', Object.assign({}, l, { data_devolucao_real: null })); render(); toast('Locação reaberta'); }) }] }),
  excluirLoc: (d) => dialogo({ titulo: 'Excluir locação', texto: 'Os pagamentos desta locação também serão apagados. Essa ação não pode ser desfeita.', botoes: [{ label: 'Cancelar' }, { label: 'Excluir', cls: 'btn-danger', acao: () => tentar(async () => {
    const pags = S.pagamentos.filter((x) => x.locacao_id === d.id);
    for (const pg of pags) await del('pagamentos', pg.id);
    await del('locacoes', d.id); voltar(); toast('Locação excluída'); }) }] }),

  mais: (d) => mudarQtd(d.k, 1),
  menos: (d) => mudarQtd(d.k, -1),
  salvarLoc: () => salvarLocacao(false),
  editJogo: () => ir('jogoForm', {}),
  gerarRecibo: (d) => tentar(async () => {
    const l = S.locacoes.find((x) => x.id === d.id); if (!l) return;
    if (!l.numero) await put('locacoes', Object.assign({}, l, { numero: proxNumero() }));
    ir('recibo', { id: d.id });
  }),
  enviarRecibo: async () => {
    if (!reciboBlob) return toast('O recibo ainda está sendo montado. Tente de novo em um instante.');
    const f = new File([reciboBlob], reciboNome, { type: 'image/png' });
    if (!podeCompartilhar(f)) { baixar(f, reciboNome); return toast('Este navegador não envia direto. A imagem foi salva para você anexar no WhatsApp.'); }
    try { await navigator.share({ files: [f], title: 'Reservado!' }); }
    catch (e) { if (!(e && e.name === 'AbortError')) toast('Não foi possível enviar. Use "Salvar imagem no celular".'); }
  },
  salvarRecibo: () => {
    if (!reciboBlob) return toast('O recibo ainda está sendo montado. Tente de novo em um instante.');
    baixar(reciboBlob, reciboNome); toast('Recibo salvo em Downloads');
  },
  copiarRecibo: () => {
    const t = atual().params.texto || '';
    try { navigator.clipboard.writeText(t).then(() => toast('Texto do recibo copiado'), () => toast('Não foi possível copiar.')); }
    catch (e) { toast('Não foi possível copiar.'); }
  },
  salvarJogo: () => tentar(async () => {
    const fs = fsAtual(); const v = parseNum(fs.preco);
    if (!(v >= 0) || String(fs.preco).trim() === '') return erroForm('Informe o preço do jogo.');
    await put('config', { id: 'jogo', preco_jogo: v, mesa_id: fs.mesa_id, cadeira_id: fs.cadeira_id });
    voltar(); toast('Jogo completo salvo');
  }),

  salvarPag: () => tentar(async () => {
    const p = atual().params, fs = p.fs; const v = parseNum(fs.valor);
    if (!(v > 0)) return erroForm('Informe um valor maior que zero.');
    if (!fs.data) return erroForm('Informe a data do pagamento.');
    await put('pagamentos', { locacao_id: p.id, valor: v, data: fs.data, forma: fs.forma || '', observacao: fs.obs.trim(), criado_em: new Date().toISOString() });
    voltar(); toast('Pagamento registrado');
  }),

  tipo: (d) => { const fs = fsAtual(); fs.tipo = d.v; fs.tipoAuto = false; render(); },
  salvarProduto: () => tentar(async () => {
    const p = atual().params, fs = p.fs; const nome = fs.nome.trim(); const q = Number(fs.quantidade);
    if (!nome) return erroForm('Informe o nome do item.');
    if (!(q >= 1) || !Number.isInteger(q)) return erroForm('Informe uma quantidade total maior que zero.');
    const antigo = p.id ? S.produtos.find((x) => x.id === p.id) : null;
    await put('produtos', Object.assign({}, antigo || { criado_em: new Date().toISOString() }, { id: p.id || undefined, nome: nome, tipo: fs.tipo, quantidade_total: q, valor_diaria: parseNum(fs.valor) || 0, observacoes: fs.obs.trim() }));
    voltar(); toast('Item salvo');
  }),
  excluirProduto: () => { const p = atual().params; dialogo({ titulo: 'Excluir item', texto: 'Isso não afeta locações já feitas com este item. Deseja continuar?', botoes: [{ label: 'Cancelar' }, { label: 'Excluir', cls: 'btn-danger', acao: () => tentar(async () => { await del('produtos', p.id); voltar(); toast('Item excluído'); }) }] }); },

  salvarCliente: () => tentar(async () => {
    const p = atual().params, fs = p.fs; const nome = fs.nome.trim();
    if (!nome) return erroForm('Informe o nome do cliente.');
    const antigo = p.id ? S.clientes.find((x) => x.id === p.id) : null;
    await put('clientes', Object.assign({}, antigo || { criado_em: new Date().toISOString() }, { id: p.id || undefined, nome: nome, telefone: fmtTel(fs.telefone), endereco: fs.endereco.trim(), observacoes: fs.obs.trim() }));
    voltar(); toast('Cliente salvo');
  }),
  excluirCliente: () => { const p = atual().params; dialogo({ titulo: 'Excluir cliente', texto: 'Isso não apaga as locações já feitas para ele.', botoes: [{ label: 'Cancelar' }, { label: 'Excluir', cls: 'btn-danger', acao: () => tentar(async () => {
    await del('clientes', p.id); pilha = pilha.filter((x) => !(x.view === 'cliente' && x.params.id === p.id)); voltar(); toast('Cliente excluído'); }) }] }); },

  usarGasto: (d) => { fsAtual().categoria = d.v; render(); },
  salvarDespesa: () => tentar(async () => {
    const fs = fsAtual(); const v = parseNum(fs.valor); const cat = fs.categoria.trim();
    if (!cat) return erroForm('Escreva no que você gastou.');
    if (!(v > 0)) return erroForm('Informe um valor maior que zero.');
    if (!fs.data) return erroForm('Informe a data da despesa.');
    const igual = S.despesas.find((d) => norm(d.categoria) === norm(cat));
    await put('despesas', { id: fs.id, categoria: igual ? igual.categoria : cat, valor: v, data: fs.data, descricao: fs.descricao.trim(), criado_em: fs.criado_em || new Date().toISOString() });
    if (String(fs.data).slice(0, 7) !== mesRef) mesRef = String(fs.data).slice(0, 7);
    voltar(); toast(fs.id ? 'Despesa alterada' : 'Despesa salva');
  }),
  editDespesa: (d) => ir('despesaForm', { id: d.id }),
  excluirDespesa: () => {
    const fs = fsAtual();
    dialogo({ titulo: 'Excluir despesa', texto: 'A despesa de ' + money(parseNum(fs.valor)) + ' em ' + fmtBR(fs.data) + ' sai do Financeiro.', botoes: [{ label: 'Cancelar' }, { label: 'Excluir', cls: 'btn-danger', acao: async () => { await del('despesas', fs.id); voltar(); toast('Despesa excluída'); } }] });
  },
  pzSel: (d) => { pzSel = pzSel === d.k ? null : d.k; const y = window.scrollY; render(); window.scrollTo(0, y); },
  entrarNuvem: () => {
    if (!fbAuth) return;
    const email = (loginFs.email || '').trim(), senha = loginFs.senha || '';
    if (!email || !senha) { nuvemErro = 'Preencha o e-mail e a senha.'; render(); return; }
    nuvemErro = ''; nuvemEntrando = true; render();
    fbAuth.signInWithEmailAndPassword(email, senha).catch((e) => { nuvemEntrando = false; nuvemErro = erroLogin(e); render(); });
  },
  sair: () => dialogo({ titulo: 'Sair da conta', texto: 'Para entrar de novo neste aparelho você vai precisar da senha.', botoes: [{ label: 'Cancelar' }, { label: 'Sair', cls: 'btn-danger', acao: () => { if (fbAuth) fbAuth.signOut(); } }] }),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.closest('#dlg')) return;
  const fn = ACT[el.dataset.act];
  if (fn && el.classList.contains('fab') && !Mov.reduz()) { e.preventDefault(); Mov.fabGira(el); setTimeout(() => fn(el.dataset, el), 140); return; }
  if (fn && fn(el.dataset, el) !== true) e.preventDefault(); // true = deixa o link abrir
});
function aoDigitar(e) {
  const el = e.target;
  if (modo === 'login') {
    if (el.dataset.f === 'loginEmail') loginFs.email = el.value;
    else if (el.dataset.f === 'loginSenha') loginFs.senha = el.value;
    return;
  }
  const a = atual(), fs = a.params && a.params.fs;
  if (!fs) return;
  if (el.dataset.f === 'telefone' && e.type === 'change') { const f = fmtTel(el.value); if (f !== el.value) el.value = f; }
  if (el.dataset.f) {
    fs[el.dataset.f] = el.value; if (el.dataset.f === 'valorBase') fs.baseAuto = false;
    if (a.view === 'produtoForm' && el.dataset.f === 'nome' && fs.tipoAuto) {
      fs.tipo = tipoPeloNome(el.value) || 'outro';
      document.querySelectorAll('[data-act="tipo"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === fs.tipo)));
      const hp = document.getElementById('tipo-help'); if (hp) hp.textContent = ajudaTipo(fs.tipo);
    }
  }
  else if (el.dataset.q) { if (el.dataset.q === 'jogos') fs.jogos = el.value.replace(/\D/g, ''); else fs.qtd[el.dataset.q] = el.value.replace(/\D/g, ''); }
  else return;
  if (a.view === 'locacaoForm') {
    if (e.type === 'change' && el.dataset.f === 'clienteNome') {
      const c = S.clientes.find((x) => norm(x.nome) === norm(el.value));
      if (c) {
        if (!fs.telefone && c.telefone) { fs.telefone = c.telefone; const t = document.querySelector('[data-f="telefone"]'); if (t) t.value = c.telefone; }
        if (!fs.endereco && c.endereco) { fs.endereco = c.endereco; const t = document.querySelector('[data-f="endereco"]'); if (t) t.value = c.endereco; }
      }
    }
    derivados(fs);
  }
}
document.addEventListener('input', aoDigitar);
document.addEventListener('change', aoDigitar);
document.addEventListener('change', (e) => { if (e.target.id === 'arq-copia' && e.target.files && e.target.files[0]) lerCopia(e.target.files[0]); });
document.addEventListener('submit', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => { if (modo === 'login' && e.key === 'Enter' && e.target.dataset.f) { e.preventDefault(); ACT.entrarNuvem(); } });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== tab) setTab(h, true); });

/* ================= Diálogo e aviso ================= */
let focoAntes = null;
function dialogo(o) {
  focoAntes = document.activeElement;
  const root = $('#dlg');
  root.innerHTML = '<div class="dlg-bg"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">' + esc(o.titulo) + '</h2><p>' + esc(o.texto) + '</p><div class="dlg-btns">' +
    o.botoes.map((b, i) => '<button class="btn btn-block ' + (b.cls || 'btn-outline') + '" data-dlg="' + i + '">' + esc(b.label) + '</button>').join('') + '</div></div></div>';
  const fechar = () => { Mov.fecharFolha(root); document.removeEventListener('keydown', tecla); if (focoAntes && focoAntes.focus) try { focoAntes.focus(); } catch (e) { /* ignora */ } };
  const tecla = (e) => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', tecla);
  root.querySelector('.dlg-bg').addEventListener('click', (e) => {
    if (e.target.classList.contains('dlg-bg')) return fechar();
    const b = e.target.closest('[data-dlg]'); if (!b) return;
    const bt = o.botoes[Number(b.dataset.dlg)]; fechar(); if (bt.acao) bt.acao();
  });
  const bs = root.querySelectorAll('[data-dlg]'); if (bs.length) bs[bs.length - 1].focus();
}
/** Checklist que abre ao marcar Entregue ou Recolhido. As marcações ficam salvas na locação (as mesmas da tela da locação). */
function checklist(l, modo, confirmar) {
  const ps = pecasDe([l]);
  if (!ps.length) return confirmar(l.conf || {});
  focoAntes = document.activeElement;
  const root = $('#dlg');
  const conf = JSON.parse(JSON.stringify(l.conf || {})); conf[modo] = conf[modo] || {};
  const titulo = modo === 'carga' ? 'Conferir antes de entregar' : 'Conferir o que voltou';
  const fim = modo === 'carga' ? 'Pronto, liberar entrega' : 'Pronto, liberar recolhimento';
  const desenhar = () => {
    const m = conf[modo], n = ps.filter((p) => m[p.chave]).length, tudo = n === ps.length;
    const caixa = root.querySelector('.dlg.chk');
    const html = '<div class="conf-head"><h2 id="dlg-t">' + titulo + '</h2><span class="muted" role="status">' + n + ' de ' + ps.length + '</span></div>' +
      '<p style="margin:0 0 6px">' + esc(l.cliente_nome) + '</p>' +
      ps.map((p, i) => '<button class="conf-it' + (m[p.chave] ? ' on' : '') + (ckNovo === p.chave ? ' novo' : '') + (ckOnda ? ' onda' : '') + '" style="--i:' + i + '" data-ck="' + esc(p.chave) + '" aria-pressed="' + !!m[p.chave] + '">' + caixaCk(m[p.chave]) + '<span class="conf-nm">' + esc(plural(p.nome, p.qtd)) + '</span><span class="conf-q">' + p.qtd + '</span></button>').join('') +
      '<div class="dlg-btns" style="margin-top:14px">' + (tudo ? '<button class="btn btn-block btn-primary" data-x="ok">' + fim + '</button>' : '<button class="btn btn-block btn-outline" data-x="fechar">Fechar e continuar depois</button>') + '</div>';
    // só a primeira vez monta a caixa (com a animação); depois troca só o conteúdo, sem piscar
    if (caixa) caixa.innerHTML = html;
    else root.innerHTML = '<div class="dlg-bg"><div class="dlg chk" role="dialog" aria-modal="true" aria-labelledby="dlg-t">' + html + '</div></div>';
  };
  const fechar = () => { Mov.fecharFolha(root); root.onclick = null; render(); document.removeEventListener('keydown', tecla); if (focoAntes && focoAntes.focus) try { focoAntes.focus(); } catch (e) { /* ignora */ } };
  const tecla = (e) => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', tecla);
  desenhar();
  root.onclick = (e) => {
    if (e.target.classList.contains('dlg-bg')) return fechar();
    const it = e.target.closest('[data-ck]');
    if (it) {
      const m = conf[modo], antes = ps.every((p) => m[p.chave]); if (m[it.dataset.ck]) delete m[it.dataset.ck]; else m[it.dataset.ck] = true;
      put('locacoes', Object.assign({}, S.locacoes.find((x) => x.id === l.id) || l, { conf: conf })).catch(() => null);
      ckNovo = m[it.dataset.ck] ? it.dataset.ck : null; ckOnda = !antes && ps.every((p) => m[p.chave]);
      desenhar(); ckNovo = null; ckOnda = false; const b = root.querySelector('[data-ck="' + CSS.escape(it.dataset.ck) + '"]'); if (b) b.focus();
      return;
    }
    const x = e.target.closest('[data-x]'); if (!x) return;
    fechar(); if (x.dataset.x === 'ok') confirmar(conf);
  };
  const pri = root.querySelector('[data-ck]'); if (pri) pri.focus();
}
/** Caixinha do checklist: o ✓ se desenha quando marca. */
function caixaCk(on) { return '<span class="conf-bx"><svg class="ck-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg></span>'; }
let ckNovo = null, ckOnda = false; // item que acabou de ser marcado (anima o ✓) e se completou agora (onda verde)
const FORMAS = ['Pix', 'Dinheiro', 'Cartão'];
function porForma(pag) {
  if (!pag.some((p) => p.forma)) return '';
  const soma = {}; pag.forEach((p) => { const f = p.forma || 'Sem forma'; soma[f] = (soma[f] || 0) + (Number(p.valor) || 0); });
  const ord = FORMAS.concat(['Sem forma']).filter((f) => soma[f]);
  return '<div class="formas">' + ord.map((f) => '<div><span class="lbl-s">' + f + '</span><b class="mono">' + money(soma[f]) + '</b></div>').join('') + '</div>';
}
/** Se o cliente ainda deve, pergunta se recebeu antes de confirmar a entrega ou o recolhimento. */
function perguntarPagamento(l, etapa, confirmar) {
  const pend = Math.max(0, (Number(l.valor_total) || 0) - pagoDe(l.id));
  if (!(pend > 0)) return confirmar();
  focoAntes = document.activeElement;
  const root = $('#dlg');
  let forma = '';
  root.innerHTML = '<div class="dlg-bg"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">Recebeu o pagamento?</h2>' +
    '<p style="margin:0 0 14px">' + esc(l.cliente_nome) + ' ainda deve <b class="c-danger">' + money(pend) + '</b>.</p>' +
    '<label class="field"><span>Valor recebido agora (R$)</span><input class="input mono" id="rp-valor" inputmode="decimal" value="' + esc(numInput(pend)) + '"></label>' +
    '<div class="field"><span>Forma</span><div class="chips-wrap" role="group" aria-label="Forma de pagamento">' + FORMAS.map((f) => '<button class="chip" data-forma="' + f + '" aria-pressed="false">' + f + '</button>').join('') + '</div></div>' +
    '<p class="erro" id="rp-erro" role="alert"></p>' +
    '<div class="dlg-btns"><button class="btn btn-block btn-ghost" data-x="nao">Não recebi, só confirmar ' + etapa + '</button>' +
    '<button class="btn btn-block btn-primary" data-x="sim">Recebi, confirmar ' + etapa + '</button></div></div></div>';
  const fechar = () => { Mov.fecharFolha(root); root.onclick = null; document.removeEventListener('keydown', tecla); if (focoAntes && focoAntes.focus) try { focoAntes.focus(); } catch (e) { /* ignora */ } };
  const tecla = (e) => { if (e.key === 'Escape') fechar(); };
  document.addEventListener('keydown', tecla);
  root.onclick = async (e) => {
    if (e.target.classList.contains('dlg-bg')) return fechar();
    const fb = e.target.closest('[data-forma]');
    if (fb) { forma = forma === fb.dataset.forma ? '' : fb.dataset.forma; root.querySelectorAll('[data-forma]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.forma === forma))); $('#rp-erro').textContent = ''; return; }
    const x = e.target.closest('[data-x]'); if (!x) return;
    if (x.dataset.x === 'sim') {
      const v = parseNum($('#rp-valor').value);
      if (!(v > 0)) { $('#rp-erro').textContent = 'Informe o valor recebido.'; return; }
      if (!forma) { $('#rp-erro').textContent = 'Escolha a forma: Pix, dinheiro ou cartão.'; return; }
      fechar();
      await put('pagamentos', { locacao_id: l.id, valor: v, data: hojeISO(), forma: forma, observacao: 'Recebido na ' + etapa, criado_em: new Date().toISOString() });
      toast(money(v) + ' recebido no ' + forma);
      return confirmar();
    }
    fechar(); confirmar();
  };
  const i = $('#rp-valor'); if (i) i.focus();
}
let toastT = null;
function toast(m) { const t = $('#toast'); t.textContent = m; t.className = 'toast'; Mov.aviso(t); clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; t.textContent = ''; }, 3200); }

/* ================= Dados de exemplo (só na memória) ================= */
function dadosExemplo() {
  const h = hojeISO(), d = (n) => addDias(h, n);
  const it = (pid, nome, tipo, q) => ({ produto_id: pid, produto_nome: nome, produto_tipo: tipo, quantidade: q });
  const M = 'Mesa plástica quadrada', C = 'Cadeira plástica branca';
  const jm = (n) => Object.assign(it('p1', M, 'mesa', n), { do_jogo: true });
  const jc = (n) => Object.assign(it('p2', C, 'cadeira', n * 4), { do_jogo: true });
  return {
    produtos: [
      { id: 'p1', nome: M, tipo: 'mesa', quantidade_total: 12, valor_diaria: 10, observacoes: '' },
      { id: 'p2', nome: C, tipo: 'cadeira', quantidade_total: 48, valor_diaria: 2.5, observacoes: '' },
      { id: 'p3', nome: 'Toalha de mesa', tipo: 'outro', quantidade_total: 20, valor_diaria: 5, observacoes: 'Brancas e azuis' },
    ],
    clientes: [
      { id: 'c1', nome: 'Maria Souza', telefone: '(68) 99912-3344', endereco: 'Rua Rio Grande do Sul, 120, Centro, Rio Branco', observacoes: '' },
      { id: 'c2', nome: 'João Lima', telefone: '(68) 98877-1020', endereco: '', observacoes: '' },
      { id: 'c3', nome: 'Ana Pereira', telefone: '(68) 99230-5566', endereco: '', observacoes: '' },
      { id: 'c4', nome: 'Carlos Mendes', telefone: '', endereco: '', observacoes: '' },
    ],
    locacoes: [
      { id: 'l1', cliente_id: 'c1', cliente_nome: 'Maria Souza', cliente_telefone: '(68) 99912-3344', endereco: 'Rua Rio Grande do Sul, 120, Centro, Rio Branco', data_retirada: d(-3), data_devolucao_prevista: d(-2), data_devolucao_real: null, valor_base: 48, dias: 1, percentual_acrescimo: 0, valor_total: 48, observacoes: 'Aniversário, montar no quintal', itens: [jm(4), jc(4)] },
      { id: 'l2', cliente_id: 'c2', cliente_nome: 'João Lima', cliente_telefone: '(68) 98877-1020', endereco: '', data_retirada: d(-1), data_devolucao_prevista: d(0), data_devolucao_real: null, valor_base: 36, dias: 1, percentual_acrescimo: 0, valor_total: 36, observacoes: '', itens: [jm(3), jc(3)] },
      { id: 'l3', cliente_id: 'c3', cliente_nome: 'Ana Pereira', cliente_telefone: '(68) 99230-5566', endereco: '', data_retirada: d(4), data_devolucao_prevista: d(6), data_devolucao_real: null, valor_base: 85, dias: 2, percentual_acrescimo: 10, valor_total: 93.5, observacoes: '', itens: [jm(5), jc(5), it('p3', 'Toalha de mesa', 'outro', 5)] },
      { id: 'l4', cliente_id: 'c4', cliente_nome: 'Carlos Mendes', cliente_telefone: '', endereco: '', data_retirada: d(-10), data_devolucao_prevista: d(-8), data_devolucao_real: d(-8), valor_base: 75, dias: 2, percentual_acrescimo: 10, valor_total: 82.5, observacoes: '', itens: [it('p2', C, 'cadeira', 30)] },
    ],
    pagamentos: [
      { id: 'g1', locacao_id: 'l1', valor: 30, data: d(-3), observacao: 'Sinal na criação da locação' },
      { id: 'g2', locacao_id: 'l2', valor: 36, data: d(-1), observacao: 'Pix' },
      { id: 'g3', locacao_id: 'l3', valor: 50, data: d(0), observacao: 'Sinal na criação da locação' },
      { id: 'g4', locacao_id: 'l4', valor: 82.5, data: d(-8), observacao: 'Dinheiro' },
    ],
    config: [],
    despesas: [
      { id: 'd1', categoria: 'Gasolina', valor: 120, data: d(0), descricao: 'Entregas da semana' },
      { id: 'd2', categoria: 'Equipamento', valor: 45, data: d(0), descricao: 'Troca de 3 pés de cadeira' },
    ],
  };
}

/* ================= Início ================= */
function iniciar() {
  const h = location.hash.slice(1); if (TABS.some((t) => t[0] === h)) tab = h;
  carregarLocal(); corrigirTipos(); if (numerarLocacoes(real)) salvarLocal();
  // Pede ao navegador para não apagar os dados sozinho quando faltar espaço.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => null); } catch (e) { /* ignora */ }
  // Funciona sem internet depois da primeira visita.
  try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => null); } catch (e) { /* ignora */ }
  iniciarNuvem();
}
iniciar();
})();
