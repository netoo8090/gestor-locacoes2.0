import { StyleSheet } from 'react-native';
import { radius, radiusFicha, radiusPanel, spacing, fonts } from './theme';

export function createSharedStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.paper },
    content: { padding: spacing.lg, paddingBottom: spacing.xl * 2.5 },

    // ---- Títulos ----
    h1: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -0.6, color: colors.ink },
    h2: { fontFamily: fonts.displaySemi, fontSize: 16, letterSpacing: -0.2, color: colors.ink, marginBottom: spacing.sm + 2 },
    pageDate: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.inkSoft, marginBottom: 2 },
    sectionHead: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    section: { marginBottom: spacing.xl },

    // ---- Cartão genérico (detalhes, formulários) ----
    card: {
      backgroundColor: colors.paperCard, borderWidth: 1, borderColor: colors.line,
      borderRadius: radiusPanel, padding: spacing.md, marginBottom: spacing.sm + 2,
    },
    cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
    cardTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.ink },
    cardSub: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.inkSoft, marginTop: 2 },
    cardObs: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.inkSoft, marginTop: 8 },
    cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    cardMoney: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      marginTop: 8, flexWrap: 'wrap', gap: 6,
    },

    // ---- Painel com linhas finas (listas sem "cartão para tudo") ----
    sheet: {
      backgroundColor: colors.paperCard, borderWidth: 1, borderColor: colors.line,
      borderRadius: radiusPanel, overflow: 'hidden',
    },
    sheetRow: {
      paddingHorizontal: spacing.md, paddingVertical: 13, minHeight: 56,
      flexDirection: 'row', alignItems: 'center', gap: 12,
    },
    sheetRowBorder: { borderTopWidth: 1, borderTopColor: colors.line },
    sheetCols: { flexDirection: 'row' },
    sheetCol: { flex: 1, padding: spacing.md },
    sheetColBorder: { borderLeftWidth: 1, borderLeftColor: colors.line },

    // ---- Ficha de locação (parece um romaneio de entrega) ----
    ficha: {
      backgroundColor: colors.paperCard, borderRadius: radiusFicha, marginBottom: 12,
      borderWidth: 1, borderColor: colors.line,
    },
    fichaTop: { padding: spacing.md, paddingBottom: 12 },
    fichaPerfura: { height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, marginHorizontal: 14 },
    fichaNotchL: {
      position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: 9,
      backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
    },
    fichaNotchR: {
      position: 'absolute', right: -9, top: -9, width: 18, height: 18, borderRadius: 9,
      backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
    },
    fichaBottom: { padding: spacing.md, paddingTop: 12, gap: 6 },
    fichaLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },

    // ---- Destaque da tela inicial ----
    heroBanner: {
      backgroundColor: colors.night, borderRadius: radiusFicha + 2, padding: spacing.lg,
      marginBottom: spacing.md,
    },
    heroLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.nightSoft },
    heroNum: { fontFamily: fonts.display, fontSize: 72, lineHeight: 80, letterSpacing: -2, color: colors.signal },
    heroSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.nightSoft, marginTop: 2 },

    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg },
    statCard: {
      flexGrow: 1, flexBasis: '47%', backgroundColor: colors.paperCard, borderWidth: 1,
      borderColor: colors.line, borderRadius: radiusPanel, padding: spacing.md,
    },
    statCardAlert: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
    statNum: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.5, color: colors.ink },
    statNumAlert: { color: colors.danger },
    statLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.inkSoft, marginTop: 2 },

    // ---- Selo de status: ponto + palavra ----
    badge: {
      alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6,
      paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
    },
    badgeDot: { width: 7, height: 7, borderRadius: 4 },
    badgeText: { fontFamily: fonts.semibold, fontSize: 12.5 },

    // ---- Filtros ----
    chipsRow: { flexDirection: 'row', gap: 8, paddingBottom: spacing.md, paddingRight: spacing.lg },
    chip: {
      flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40,
      borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paperCard,
      paddingHorizontal: 14, borderRadius: 20,
    },
    chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
    chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.inkSoft },
    chipTextActive: { color: colors.paper },
    chipCount: { fontFamily: fonts.mono, fontSize: 12.5, color: colors.inkSoft },
    chipCountActive: { color: colors.paper, opacity: 0.8 },

    // ---- Botões ----
    btn: {
      borderRadius: radius, minHeight: 48, paddingHorizontal: 18,
      alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
    },
    btnSmall: { minHeight: 40, paddingHorizontal: 14 },
    btnPrimary: { backgroundColor: colors.primary },
    btnOutline: { backgroundColor: colors.paperCard, borderWidth: 1, borderColor: colors.line },
    btnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger },
    btnGhost: { backgroundColor: 'transparent', paddingHorizontal: 6 },
    btnText: { fontFamily: fonts.semibold, fontSize: 15 },
    btnTextPrimary: { color: '#FFFFFF' },
    btnTextOutline: { color: colors.ink },
    btnTextDanger: { color: colors.danger },
    btnTextGhost: { color: colors.primaryInk },
    btnTextSmall: { fontSize: 14 },

    emptyState: {
      borderWidth: 1.5, borderColor: colors.line, borderStyle: 'dashed', borderRadius: radiusPanel,
      padding: spacing.lg, alignItems: 'center', gap: 8,
    },
    emptyStateText: { fontFamily: fonts.regular, color: colors.inkSoft, fontSize: 14.5, textAlign: 'center' },

    // ---- Formulários ----
    formField: { marginBottom: spacing.md },
    label: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.ink, marginBottom: 6 },
    input: {
      borderWidth: 1, borderColor: colors.line, borderRadius: radius, paddingHorizontal: 14,
      minHeight: 48, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 16,
      color: colors.ink, backgroundColor: colors.paperCard,
    },
    textarea: { minHeight: 84, textAlignVertical: 'top' },
    row2: { flexDirection: 'row', gap: 12 },
    flex1: { flex: 1 },

    itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    pickerWrap: {
      flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius, minHeight: 48,
      backgroundColor: colors.paperCard, overflow: 'hidden', justifyContent: 'center',
    },

    hintOk: { fontFamily: fonts.regular, color: colors.inkSoft, fontSize: 13, marginTop: 2 },
    hintWarn: { fontFamily: fonts.semibold, color: colors.danger, fontSize: 13, marginTop: 2 },

    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    linkText: { fontFamily: fonts.semibold, color: colors.primaryInk, fontSize: 14.5 },

    footerBar: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingTop: spacing.md, paddingBottom: spacing.lg, paddingHorizontal: spacing.lg,
      borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.paper,
    },

    monthNav: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: spacing.lg,
    },
    monthNavBtn: {
      width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line,
      alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paperCard,
    },
    monthLabel: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.ink },
  });
}
