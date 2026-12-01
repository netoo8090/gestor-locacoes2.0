const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** Hoje no formato ISO 'YYYY-MM-DD', em fuso local. */
export function hojeISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function hojeBR() {
  return formatDateISOtoBR(hojeISO());
}

export function hojeExtenso() {
  const d = new Date();
  return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
}

/** Converte 'DD/MM/AAAA' digitado pelo usuário para 'YYYY-MM-DD', ou null se inválido. */
export function parseDateBR(str) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((str || '').trim());
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const dia = Number(dd), mes = Number(mm);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const iso = `${yyyy}-${mm}-${dd}`;
  const teste = new Date(iso + 'T00:00:00');
  if (isNaN(teste.getTime())) return null;
  // valida dia dentro do mês (evita 31/02 virar 03/03, por exemplo)
  if (teste.getDate() !== dia || teste.getMonth() + 1 !== mes) return null;
  return iso;
}

/** Converte 'YYYY-MM-DD' para 'DD/MM/AAAA' para exibição. */
export function formatDateISOtoBR(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatMoney(n) {
  const valor = Number(n) || 0;
  return 'R$ ' + valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function mesRefAtual() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

export function mesRefAdjacente(mesRef, delta) {
  const [y, m] = mesRef.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

export function mesRefLabel(mesRef) {
  const [y, m] = mesRef.split('-').map(Number);
  return MESES[m - 1].toUpperCase() + ' ' + y;
}

export function mesRefEhAtual(mesRef) {
  return mesRef === mesRefAtual();
}

/** Dias inteiros entre duas datas ISO (b - a). */
export function diasEntre(aISO, bISO) {
  const a = new Date(aISO + 'T00:00:00');
  const b = new Date(bISO + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}

function umDia(n) {
  return n === 1 ? '1 dia' : n + ' dias';
}

/**
 * Frase curta sobre o prazo da locação, para o dono bater o olho:
 * "Devolve hoje", "Atrasada há 3 dias", "Retira amanhã"...
 * `status` vem de regras.statusLocacao.
 */
export function descreverPrazo(loc, status, hojeISO_) {
  if (status === 'concluida') return 'Devolvida em ' + formatDateISOtoBR(loc.data_devolucao_real);
  if (status === 'atrasada') return 'Atrasada há ' + umDia(diasEntre(loc.data_devolucao_prevista, hojeISO_));
  if (status === 'futura') {
    const n = diasEntre(hojeISO_, loc.data_retirada);
    return n === 1 ? 'Retira amanhã' : 'Retira em ' + umDia(n);
  }
  const n = diasEntre(hojeISO_, loc.data_devolucao_prevista);
  if (n === 0) return 'Devolve hoje';
  return n === 1 ? 'Devolve amanhã' : 'Devolve em ' + umDia(n);
}

/** 'YYYY-MM-DD' -> 'DD/MM' (para espaços curtos). */
export function formatDiaMes(iso) {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}
