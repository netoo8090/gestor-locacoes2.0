/**
 * Sistema visual do Gestor de Locações.
 *
 * Ideia: o dono do negócio olha o celular em pé, muitas vezes na rua e sob sol.
 * Por isso: fundo frio e claro (sem creme), texto escuro com contraste alto,
 * um azul-cobalto como cor de ação e um amarelo de fita de sinalização que
 * aparece só no número que importa (jogos livres). Vermelho = atraso/dívida.
 *
 * Os nomes antigos (forest, brick, amber...) continuam existindo como apelidos
 * para não quebrar telas que ainda os usem.
 */

const LIGHT = {
  paper: '#EDF0F4',        // fundo das telas
  paperCard: '#FFFFFF',    // superfícies
  ink: '#121A23',          // texto principal
  inkSoft: '#566270',      // texto secundário (5,3:1 sobre o fundo)
  line: '#D9DEE5',         // linhas e bordas

  primary: '#1B3FB8',      // ações (texto branco por cima: 8,5:1)
  primarySoft: '#E1E8FB',
  primaryInk: '#1B3FB8',   // cor para texto/ícone ativo sobre fundo claro

  night: '#102158',        // bloco de destaque (hero)
  nightText: '#FFFFFF',
  nightSoft: 'rgba(255,255,255,0.72)',
  signal: '#FFC83D',       // amarelo de fita de sinalização
  onSignal: '#2A2000',

  ok: '#13743F',
  okSoft: '#DDF1E5',
  warn: '#8A5600',
  warnSoft: '#FFEFC2',
  danger: '#B3261E',
  dangerSoft: '#FBE3E0',
  neutralSoft: '#E4E8EE',
};

const DARK = {
  paper: '#0C1218',
  paperCard: '#151D27',
  ink: '#E8EDF3',
  inkSoft: '#9AA7B6',
  line: '#26313F',

  primary: '#3F66E6',
  primarySoft: '#1B2A55',
  primaryInk: '#8DA9FF',

  night: '#16275F',
  nightText: '#FFFFFF',
  nightSoft: 'rgba(255,255,255,0.72)',
  signal: '#FFC83D',
  onSignal: '#2A2000',

  ok: '#5FD393',
  okSoft: '#14301F',
  warn: '#F2C46B',
  warnSoft: '#35280F',
  danger: '#FF8A7E',
  dangerSoft: '#3A1D1A',
  neutralSoft: '#222C39',
};

function withAliases(c) {
  return {
    ...c,
    forest: c.primaryInk,
    forestSoft: c.primarySoft,
    amber: c.warn,
    amberSoft: c.warnSoft,
    brick: c.danger,
    brickSoft: c.dangerSoft,
  };
}

export function getColors(scheme) {
  return withAliases(scheme === 'dark' ? DARK : LIGHT);
}

export const spacing = { xs: 4, sm: 8, md: 14, lg: 20, xl: 28 };

// Raios diferentes para papéis diferentes (não é "tudo igual redondo").
export const radius = 10;          // campos e botões
export const radiusFicha = 14;     // fichas de locação
export const radiusPanel = 12;     // painéis

/** Famílias de fonte (carregadas em App.js). Sora = títulos; DM Sans = texto; DM Mono = números. */
export const fonts = {
  display: 'Sora_700Bold',
  displaySemi: 'Sora_600SemiBold',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  mono: 'DMMono_500Medium',
  monoRegular: 'DMMono_400Regular',
};
