import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import { mesRefAtual, mesRefAdjacente, mesRefLabel, mesRefEhAtual, formatMoney, formatDateISOtoBR } from '../utils/format';
import BarrasMes from '../components/BarrasMes';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';

function capitalizar(s) {
  const t = (s || '').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function FinanceiroScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [mesRef, setMesRef] = useState(mesRefAtual());
  const [pagamentos, setPagamentos] = useState([]);
  const [despesas, setDespesas] = useState([]);
  const [todasLocacoes, setTodasLocacoes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const carregar = useCallback(async () => {
    const [pg, d, locs] = await Promise.all([
      repo.listarPagamentosPorMes(db, mesRef),
      repo.listarDespesasPorMes(db, mesRef),
      repo.listarLocacoes(db),
    ]);
    setPagamentos(pg);
    setDespesas(d);
    setTodasLocacoes(locs);
  }, [db, mesRef]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));
  const onRefresh = async () => { setRefreshing(true); await carregar(); setRefreshing(false); };

  const recebido = pagamentos.reduce((s, p) => s + p.valor, 0);
  const despesasTotal = despesas.reduce((s, d) => s + d.valor, 0);
  const resultado = recebido - despesasTotal;
  // "a receber" é um retrato de agora (não fica preso ao mês)
  const aReceber = todasLocacoes.reduce((s, l) => s + Math.max(0, (l.valor_total || 0) - (l.valor_pago || 0)), 0);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryInk} />}
    >
      <View style={styles.sectionHead}>
        <Text style={styles.h1}>Financeiro</Text>
        <Button label="Despesa" icon="plus" styles={styles} size="small" onPress={() => navigation.navigate('DespesaForm')} />
      </View>

      <View style={styles.monthNav}>
        <TouchableOpacity style={styles.monthNavBtn} onPress={() => setMesRef(mesRefAdjacente(mesRef, -1))} accessibilityRole="button" accessibilityLabel="Mês anterior">
          <MaterialCommunityIcons name="chevron-left" size={24} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.monthLabel}>{capitalizar(mesRefLabel(mesRef))}{mesRefEhAtual(mesRef) ? ' (atual)' : ''}</Text>
        <TouchableOpacity style={styles.monthNavBtn} onPress={() => setMesRef(mesRefAdjacente(mesRef, 1))} accessibilityRole="button" accessibilityLabel="Próximo mês">
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.ink} />
        </TouchableOpacity>
      </View>

      <View style={[styles.sheet, { padding: 18, marginBottom: 16 }]}>
        <Text style={styles.statLabel}>Resultado do mês</Text>
        <Text mono style={{ fontSize: 32, color: resultado < 0 ? colors.danger : colors.ink, marginTop: 2, marginBottom: 20 }}>{formatMoney(resultado)}</Text>
        <BarrasMes
          colors={colors}
          formatValue={formatMoney}
          itens={[
            { label: 'Recebido', value: recebido, color: colors.primary },
            { label: 'Despesas', value: despesasTotal, color: colors.danger },
          ]}
        />
      </View>

      <View style={[styles.sheet, { marginBottom: 28 }]}>
        <View style={[styles.sheetRow, { justifyContent: 'space-between' }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', fontSize: 15, color: colors.ink }}>A receber de clientes</Text>
            <Text style={styles.cardSub}>Soma de todas as locações, não só deste mês</Text>
          </View>
          <Text mono style={{ fontSize: 17, color: aReceber > 0 ? colors.danger : colors.ink }}>{formatMoney(aReceber)}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.h2}>Despesas do mês</Text>
        {despesas.length === 0 ? (
          <EmptyState
            text="Nenhuma despesa lançada neste mês."
            icon="receipt-text-outline"
            color={colors.inkSoft}
            styles={styles}
            action={<Button label="Lançar despesa" icon="plus" variant="outline" size="small" styles={styles} onPress={() => navigation.navigate('DespesaForm')} />}
          />
        ) : (
          <View style={styles.sheet}>
            {despesas.map((d, idx) => (
              <View key={d.id} style={[styles.sheetRow, idx > 0 && styles.sheetRowBorder, { justifyContent: 'space-between' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{d.categoria || 'Despesa'}</Text>
                  {d.descricao ? <Text style={styles.cardSub}>{d.descricao}</Text> : null}
                  <Text mono style={[styles.cardSub, { fontSize: 12.5 }]}>{formatDateISOtoBR(d.data)}</Text>
                </View>
                <Text mono style={{ color: colors.danger, fontSize: 15.5 }}>{formatMoney(d.valor)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
