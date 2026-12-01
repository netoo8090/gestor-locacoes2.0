import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, Alert, Linking } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import * as regras from '../domain/regras';
import { hojeISO, formatMoney, formatDateISOtoBR, descreverPrazo } from '../utils/format';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { STATUS_LABEL, STATUS_TONE } from '../components/Ficha';

/** Uma linha "rótulo ........ valor" dentro de um painel. */
function Linha({ label, valor, mono, forte, cor, colors, styles, primeira }) {
  return (
    <View style={[styles.sheetRow, !primeira && styles.sheetRowBorder, { minHeight: 48, paddingVertical: 10, justifyContent: 'space-between' }]}>
      <Text style={{ color: colors.inkSoft, fontSize: 14.5 }}>{label}</Text>
      <Text mono={mono} style={{ color: cor || colors.ink, fontWeight: forte ? '700' : '500', fontSize: forte ? 17 : 14.5, flexShrink: 1, textAlign: 'right' }}>{valor}</Text>
    </View>
  );
}

export default function LocacaoDetalheScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const route = useRoute();
  const locacaoId = route.params?.locacaoId;
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [loc, setLoc] = useState(null);
  const [pagamentos, setPagamentos] = useState([]);

  const carregar = useCallback(async () => {
    const [l, pg] = await Promise.all([repo.buscarLocacao(db, locacaoId), repo.listarPagamentosPorLocacao(db, locacaoId)]);
    setLoc(l);
    setPagamentos(pg);
  }, [db, locacaoId]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  if (!loc) return null;

  const hoje = hojeISO();
  const status = regras.statusLocacao(loc, hoje);
  const pendente = Math.max(0, (loc.valor_total || 0) - (loc.valor_pago || 0));
  const prazo = descreverPrazo(loc, status, hoje);

  const abrirMaps = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc.endereco)}`;
    Linking.openURL(url).catch(() => Alert.alert('Não foi possível abrir o Maps.'));
  };

  const marcarDevolvida = () => {
    Alert.alert('Marcar como devolvida', 'Isso libera os itens no estoque a partir de hoje.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', onPress: async () => { await repo.marcarDevolvida(db, loc.id, hoje); carregar(); } },
    ]);
  };
  const reabrir = () => {
    Alert.alert('Reabrir locação', 'Isso volta a considerar os itens como comprometidos.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', onPress: async () => { await repo.reabrirLocacao(db, loc.id); carregar(); } },
    ]);
  };
  const excluir = () => {
    Alert.alert('Excluir locação', 'Essa ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await repo.excluirLocacao(db, loc.id); navigation.goBack(); } },
    ]);
  };

  const prazoCor = status === 'atrasada' ? colors.danger : colors.ink;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Quem e quando */}
      <View style={{ marginBottom: 18 }}>
        <View style={[styles.sectionHead, { marginBottom: 6, alignItems: 'flex-start', gap: 10 }]}>
          <Text style={[styles.h1, { flex: 1 }]}>{loc.cliente_nome}</Text>
          <Badge label={STATUS_LABEL[status]} tone={STATUS_TONE[status]} colors={colors} styles={styles} />
        </View>
        <Text style={{ fontWeight: '600', fontSize: 16, color: prazoCor }}>{prazo}</Text>
        {loc.cliente_telefone ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <MaterialCommunityIcons name="phone-outline" size={18} color={colors.inkSoft} />
            <Text mono style={{ color: colors.inkSoft, fontSize: 14.5 }}>{loc.cliente_telefone}</Text>
          </View>
        ) : null}
      </View>

      {/* Dinheiro: o que mais importa fica logo no começo */}
      <View style={[styles.sheet, { marginBottom: 16 }]}>
        <Linha primeira label="Valor total" valor={formatMoney(loc.valor_total)} mono forte colors={colors} styles={styles} />
        <Linha label="Já pago" valor={formatMoney(loc.valor_pago)} mono colors={colors} styles={styles} />
        <Linha
          label={pendente > 0 ? 'Falta pagar' : 'Situação'}
          valor={pendente > 0 ? formatMoney(pendente) : 'Quitado'}
          mono={pendente > 0}
          forte
          cor={pendente > 0 ? colors.danger : colors.ok}
          colors={colors}
          styles={styles}
        />
      </View>

      <View style={{ gap: 10, marginBottom: 24 }}>
        {status !== 'concluida' ? (
          <Button label="Marcar como devolvida" icon="check-circle-outline" variant="primary" styles={styles} onPress={marcarDevolvida} />
        ) : null}
        {pendente > 0 ? (
          <Button label="Registrar pagamento" icon="cash-plus" variant={status !== 'concluida' ? 'outline' : 'primary'} styles={styles} onPress={() => navigation.navigate('PagamentoForm', { locacaoId: loc.id })} />
        ) : null}
      </View>

      {/* Itens */}
      <Text style={styles.h2}>Itens</Text>
      <View style={[styles.sheet, { marginBottom: 20 }]}>
        {(loc.itens || []).map((i, idx) => (
          <View key={i.id} style={[styles.sheetRow, idx > 0 && styles.sheetRowBorder, { minHeight: 48, paddingVertical: 10 }]}>
            <Text mono style={{ fontSize: 17, color: colors.ink, minWidth: 40 }}>{i.quantidade}</Text>
            <Text style={{ fontSize: 15.5, color: colors.ink, flex: 1 }}>{i.produto_nome}</Text>
          </View>
        ))}
      </View>

      {/* Datas e como o valor foi calculado */}
      <Text style={styles.h2}>Período e cálculo</Text>
      <View style={[styles.sheet, { marginBottom: 20 }]}>
        <Linha primeira label="Retirada" valor={formatDateISOtoBR(loc.data_retirada)} mono colors={colors} styles={styles} />
        <Linha label="Devolução prevista" valor={formatDateISOtoBR(loc.data_devolucao_prevista)} mono colors={colors} styles={styles} />
        {loc.data_devolucao_real ? <Linha label="Devolvida em" valor={formatDateISOtoBR(loc.data_devolucao_real)} mono colors={colors} styles={styles} /> : null}
        <Linha label="Período" valor={`${loc.dias} diária${loc.dias > 1 ? 's' : ''}`} colors={colors} styles={styles} />
        <Linha label="Valor base" valor={formatMoney(loc.valor_base)} mono colors={colors} styles={styles} />
        <Linha label="Acréscimo por período" valor={`${loc.percentual_acrescimo}%`} mono colors={colors} styles={styles} />
      </View>

      {loc.endereco ? (
        <>
          <Text style={styles.h2}>Endereço do evento</Text>
          <TouchableOpacity onPress={abrirMaps} style={[styles.card, { marginBottom: 20 }]} accessibilityRole="button" activeOpacity={0.8}>
            <Text style={{ color: colors.ink, fontSize: 15.5 }}>{loc.endereco}</Text>
            <View style={styles.linkRow}>
              <MaterialCommunityIcons name="map-marker-outline" size={18} color={colors.primaryInk} />
              <Text style={styles.linkText}>Abrir no Maps</Text>
            </View>
          </TouchableOpacity>
        </>
      ) : null}

      {pagamentos.length > 0 ? (
        <>
          <Text style={styles.h2}>Pagamentos recebidos</Text>
          <View style={[styles.sheet, { marginBottom: 20 }]}>
            {pagamentos.map((p, idx) => (
              <View key={p.id} style={[styles.sheetRow, idx > 0 && styles.sheetRowBorder, { minHeight: 52, paddingVertical: 10, justifyContent: 'space-between' }]}>
                <View style={{ flex: 1 }}>
                  <Text mono style={{ color: colors.ink, fontSize: 14.5 }}>{formatDateISOtoBR(p.data)}</Text>
                  {p.observacao ? <Text style={styles.cardSub}>{p.observacao}</Text> : null}
                </View>
                <Text mono style={{ color: colors.ok, fontSize: 15.5 }}>{formatMoney(p.valor)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {loc.observacoes ? (
        <>
          <Text style={styles.h2}>Observações</Text>
          <View style={[styles.card, { marginBottom: 20 }]}>
            <Text style={{ color: colors.ink, fontSize: 15 }}>{loc.observacoes}</Text>
          </View>
        </>
      ) : null}

      <View style={{ gap: 10 }}>
        {status === 'concluida' ? (
          <Button label="Reabrir locação" icon="calendar-month-outline" variant="outline" styles={styles} onPress={reabrir} />
        ) : null}
        <Button label="Editar locação" icon="pencil-outline" variant="outline" styles={styles} onPress={() => navigation.navigate('LocacaoForm', { locacaoId: loc.id })} />
        <Button label="Excluir locação" icon="trash-can-outline" variant="danger" styles={styles} onPress={excluir} />
      </View>
    </ScrollView>
  );
}
