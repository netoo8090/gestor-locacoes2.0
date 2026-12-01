import React, { useCallback, useState } from 'react';
import { View, ScrollView, useColorScheme, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import * as regras from '../domain/regras';
import { hojeISO, formatMoney } from '../utils/format';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';

const TIPO_LABEL = { mesa: 'Mesa', cadeira: 'Cadeira', outro: 'Outro item' };
const TIPO_ICON = { mesa: 'table-furniture', cadeira: 'seat-outline', outro: 'package-variant-closed' };

export default function EstoqueScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [produtos, setProdutos] = useState([]);
  const [locacoes, setLocacoes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const carregar = useCallback(async () => {
    const [p, l] = await Promise.all([repo.listarProdutos(db), repo.listarLocacoes(db)]);
    setProdutos(p);
    setLocacoes(l);
  }, [db]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const onRefresh = async () => { setRefreshing(true); await carregar(); setRefreshing(false); };

  const hoje = hojeISO();
  const disponibilidade = regras.disponibilidadeProdutos(produtos, locacoes, hoje, hoje, hoje);
  const resumo = regras.resumoEstoque(disponibilidade);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryInk} />}
    >
      <View style={styles.sectionHead}>
        <Text style={styles.h1}>Estoque</Text>
        <Button label="Novo item" icon="plus" styles={styles} size="small" onPress={() => navigation.navigate('ProdutoForm')} />
      </View>

      {disponibilidade.length > 0 ? (
        <View style={[styles.sheet, styles.sheetCols, { marginBottom: 20 }]}>
          <View style={styles.sheetCol}>
            <Text style={styles.statLabel}>Jogos completos livres</Text>
            <Text style={[styles.statNum, { fontSize: 30, marginTop: 2 }]}>{resumo.jogosCompletos}</Text>
          </View>
          <View style={[styles.sheetCol, styles.sheetColBorder, { justifyContent: 'center' }]}>
            <Text style={styles.cardSub}>1 jogo = 1 mesa + {regras.CADEIRAS_POR_JOGO} cadeiras</Text>
            <Text style={{ fontSize: 13.5, color: colors.ink, marginTop: 4 }}>
              {resumo.mesasDisponiveis} mesas e {resumo.cadeirasDisponiveis} cadeiras livres
            </Text>
          </View>
        </View>
      ) : null}

      {disponibilidade.length === 0 ? (
        <EmptyState
          text="Nenhum item cadastrado. Cadastre as mesas, cadeiras e outros itens que você aluga."
          icon="table-furniture"
          color={colors.inkSoft}
          styles={styles}
          action={<Button label="Cadastrar primeiro item" icon="plus" styles={styles} onPress={() => navigation.navigate('ProdutoForm')} />}
        />
      ) : (
        <View style={styles.sheet}>
          {disponibilidade.map((p, idx) => {
            const total = Number(p.quantidade_total) || 0;
            const emUso = Math.max(0, total - p.disponivel);
            return (
              <View key={p.id} style={[styles.sheetRow, idx > 0 && styles.sheetRowBorder, { alignItems: 'flex-start' }]}>
                <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name={TIPO_ICON[p.tipo] || TIPO_ICON.outro} size={22} color={colors.primaryInk} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{p.nome}</Text>
                  <Text style={styles.cardSub}>
                    {TIPO_LABEL[p.tipo] || 'Item'} · <Text mono style={{ fontSize: 13, color: colors.inkSoft }}>{formatMoney(p.valor_diaria)}</Text> por diária
                  </Text>
                  <View style={{ height: 8, borderRadius: 2, backgroundColor: colors.neutralSoft, overflow: 'hidden', flexDirection: 'row', marginTop: 10 }}>
                    {total > 0 && p.disponivel > 0 ? <View style={{ flex: p.disponivel, backgroundColor: colors.primary }} /> : null}
                    {emUso > 0 ? <View style={{ flex: emUso, backgroundColor: colors.line }} /> : null}
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <Text style={{ fontSize: 13.5, color: colors.inkSoft }}><Text mono style={{ fontSize: 14.5, color: colors.ink }}>{p.disponivel}</Text> livres de <Text mono style={{ fontSize: 13.5, color: colors.inkSoft }}>{total}</Text></Text>
                    <Button label="Editar" icon="pencil-outline" variant="ghost" size="small" styles={styles} onPress={() => navigation.navigate('ProdutoForm', { produtoId: p.id })} />
                  </View>
                  {p.observacoes ? <Text style={styles.cardObs}>{p.observacoes}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
