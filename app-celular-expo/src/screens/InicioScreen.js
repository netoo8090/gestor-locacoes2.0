import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import * as regras from '../domain/regras';
import { hojeISO, hojeExtenso, formatMoney, mesRefAtual } from '../utils/format';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';
import Ficha from '../components/Ficha';
import StockBar from '../components/StockBar';

/** Soma, por tipo de produto, a quantidade que está em locações atrasadas. */
function quantidadeAtrasada(locacoesComStatus, tipo) {
  let total = 0;
  locacoesComStatus.forEach((l) => {
    if (l.status !== 'atrasada') return;
    (l.itens || []).forEach((i) => { if (i.produto_tipo === tipo) total += Number(i.quantidade) || 0; });
  });
  return total;
}

/** Monta os números da faixa de estoque de um tipo (mesa/cadeira). */
function faixaDoTipo(produtosComDisp, locacoesComStatus, tipo) {
  const doTipo = produtosComDisp.filter((p) => p.tipo === tipo);
  const total = doTipo.reduce((s, p) => s + (Number(p.quantidade_total) || 0), 0);
  const livres = doTipo.reduce((s, p) => s + p.disponivel, 0);
  const comprometido = Math.max(0, total - livres);
  const atrasadas = Math.min(comprometido, quantidadeAtrasada(locacoesComStatus, tipo));
  return { total, livres, atrasadas, noPrazo: comprometido - atrasadas };
}

export default function InicioScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [produtos, setProdutos] = useState([]);
  const [locacoes, setLocacoes] = useState([]);
  const [despesasMes, setDespesasMes] = useState([]);
  const [pagamentosMes, setPagamentosMes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const carregar = useCallback(async () => {
    const mesAtual = mesRefAtual();
    const [p, l, d, pg] = await Promise.all([
      repo.listarProdutos(db),
      repo.listarLocacoes(db),
      repo.listarDespesasPorMes(db, mesAtual),
      repo.listarPagamentosPorMes(db, mesAtual),
    ]);
    setProdutos(p);
    setLocacoes(l);
    setDespesasMes(d);
    setPagamentosMes(pg);
  }, [db]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const onRefresh = async () => {
    setRefreshing(true);
    await carregar();
    setRefreshing(false);
  };

  const hoje = hojeISO();
  const disponibilidadeAgora = regras.disponibilidadeProdutos(produtos, locacoes, hoje, hoje, hoje);
  const resumo = regras.resumoEstoque(disponibilidadeAgora);

  const locacoesComStatus = locacoes.map((l) => ({ ...l, status: regras.statusLocacao(l, hoje) }));
  const futuras = locacoesComStatus.filter((l) => l.status === 'futura').sort((a, b) => a.data_retirada.localeCompare(b.data_retirada));
  const atrasadas = locacoesComStatus.filter((l) => l.status === 'atrasada');
  const devolucoesHojeOuAtrasadas = locacoesComStatus
    .filter((l) => (l.status === 'atrasada') || (l.status === 'ativa' && l.data_devolucao_prevista === hoje))
    .sort((a, b) => a.data_devolucao_prevista.localeCompare(b.data_devolucao_prevista));

  const aReceber = locacoes.reduce((s, l) => s + Math.max(0, (l.valor_total || 0) - (l.valor_pago || 0)), 0);
  const recebidoMes = pagamentosMes.reduce((s, p) => s + p.valor, 0);
  const despesasMesTotal = despesasMes.reduce((s, d) => s + d.valor, 0);
  const caixaMes = recebidoMes - despesasMesTotal;

  const semProdutos = produtos.length === 0;
  const faixaCadeiras = faixaDoTipo(disponibilidadeAgora, locacoesComStatus, 'cadeira');
  const faixaMesas = faixaDoTipo(disponibilidadeAgora, locacoesComStatus, 'mesa');

  const abrir = (loc) => navigation.navigate('LocacaoDetalhe', { locacaoId: loc.id });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryInk} />}
    >
      <View style={{ marginBottom: 16 }}>
        <Text style={styles.pageDate}>{hojeExtenso()}</Text>
        <Text style={styles.h1}>Início</Text>
      </View>

      {semProdutos ? (
        <View style={{ marginBottom: 20 }}>
          <EmptyState
            styles={styles}
            icon="table-furniture"
            color={colors.inkSoft}
            text="Cadastre suas mesas e cadeiras no Estoque para começar a controlar as locações."
            action={<Button label="Cadastrar no Estoque" icon="plus" styles={styles} onPress={() => navigation.navigate('Estoque')} />}
          />
        </View>
      ) : (
        <View style={styles.heroBanner}>
          <Text style={styles.heroLabel}>Jogos completos livres hoje</Text>
          <Text style={styles.heroNum} accessibilityLabel={`${resumo.jogosCompletos} jogos completos livres hoje`}>{resumo.jogosCompletos}</Text>
          <Text style={styles.heroSub}>1 jogo = 1 mesa + {regras.CADEIRAS_POR_JOGO} cadeiras</Text>
          <StockBar titulo="Cadeiras" {...faixaCadeiras} colors={colors} sobreEscuro />
          <StockBar titulo="Mesas" {...faixaMesas} colors={colors} sobreEscuro />
        </View>
      )}

      {atrasadas.length > 0 ? (
        <TouchableOpacity
          onPress={() => navigation.navigate('Locacoes')}
          activeOpacity={0.8}
          accessibilityRole="button"
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52,
            backgroundColor: colors.dangerSoft, borderRadius: 12, paddingHorizontal: 14, marginBottom: 12,
          }}
        >
          <MaterialCommunityIcons name="alert-circle-outline" size={22} color={colors.danger} />
          <Text style={{ flex: 1, color: colors.danger, fontWeight: '600', fontSize: 15 }}>
            {atrasadas.length === 1 ? '1 locação atrasada' : `${atrasadas.length} locações atrasadas`}
          </Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.danger} />
        </TouchableOpacity>
      ) : null}

      <View style={[styles.sheet, styles.sheetCols, { marginBottom: 28 }]}>
        <View style={styles.sheetCol}>
          <Text style={styles.statLabel}>A receber</Text>
          <Text mono style={{ fontSize: 19, color: aReceber > 0 ? colors.danger : colors.ink, marginTop: 4 }}>{formatMoney(aReceber)}</Text>
          <Text style={[styles.cardSub, { fontSize: 12.5 }]}>de todas as locações</Text>
        </View>
        <View style={[styles.sheetCol, styles.sheetColBorder]}>
          <Text style={styles.statLabel}>Caixa do mês</Text>
          <Text mono style={{ fontSize: 19, color: caixaMes < 0 ? colors.danger : colors.ink, marginTop: 4 }}>{formatMoney(caixaMes)}</Text>
          <Text style={[styles.cardSub, { fontSize: 12.5 }]}>recebido − despesas</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.h2}>Devolvem hoje ou estão atrasadas</Text>
        {devolucoesHojeOuAtrasadas.length === 0 ? (
          <EmptyState text="Nenhuma devolução pendente hoje." icon="check-circle-outline" color={colors.ok} styles={styles} />
        ) : (
          devolucoesHojeOuAtrasadas.map((loc) => (
            <Ficha key={loc.id} loc={loc} status={loc.status} hoje={hoje} colors={colors} styles={styles} onPress={() => abrir(loc)} />
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.h2}>Próximas retiradas</Text>
        {futuras.length === 0 ? (
          <EmptyState
            text="Nenhuma retirada agendada."
            icon="calendar-month-outline"
            color={colors.inkSoft}
            styles={styles}
            action={<Button label="Nova locação" icon="plus" variant="outline" size="small" styles={styles} onPress={() => navigation.navigate('LocacaoForm')} />}
          />
        ) : (
          futuras.slice(0, 5).map((loc) => (
            <Ficha key={loc.id} loc={loc} status={loc.status} hoje={hoje} colors={colors} styles={styles} onPress={() => abrir(loc)} />
          ))
        )}
      </View>
    </ScrollView>
  );
}
