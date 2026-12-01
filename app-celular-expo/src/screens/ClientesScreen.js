import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import { formatMoney } from '../utils/format';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';

export default function ClientesScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [clientes, setClientes] = useState([]);
  const [locacoes, setLocacoes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const carregar = useCallback(async () => {
    const [c, l] = await Promise.all([repo.listarClientes(db), repo.listarLocacoes(db)]);
    setClientes(c);
    setLocacoes(l);
  }, [db]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));
  const onRefresh = async () => { setRefreshing(true); await carregar(); setRefreshing(false); };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryInk} />}
    >
      <View style={styles.sectionHead}>
        <Text style={styles.h1}>Clientes</Text>
        <Button label="Novo" icon="plus" styles={styles} size="small" onPress={() => navigation.navigate('ClienteForm')} />
      </View>

      {clientes.length === 0 ? (
        <EmptyState
          text="Nenhum cliente ainda. Eles são cadastrados sozinhos quando você registra uma locação, ou você pode cadastrar agora."
          icon="account-group-outline"
          color={colors.inkSoft}
          styles={styles}
          action={<Button label="Cadastrar cliente" icon="plus" styles={styles} onPress={() => navigation.navigate('ClienteForm')} />}
        />
      ) : (
        <View style={styles.sheet}>
          {clientes.map((c, idx) => {
            const locacoesCliente = locacoes.filter((l) => (l.cliente_nome || '').trim().toLowerCase() === (c.nome || '').trim().toLowerCase());
            const pendente = locacoesCliente.reduce((s, l) => s + Math.max(0, (l.valor_total || 0) - (l.valor_pago || 0)), 0);
            const n = locacoesCliente.length;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.sheetRow, idx > 0 && styles.sheetRowBorder]}
                onPress={() => navigation.navigate('ClienteDetalhe', { clienteId: c.id })}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{c.nome}</Text>
                  <Text style={styles.cardSub} numberOfLines={1}>
                    {c.telefone ? c.telefone + ' · ' : ''}{n} locaç{n === 1 ? 'ão' : 'ões'}
                  </Text>
                </View>
                {pendente > 0 ? (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text mono style={{ fontSize: 14.5, color: colors.danger }}>{formatMoney(pendente)}</Text>
                    <Text style={{ fontSize: 12.5, color: colors.danger }}>em aberto</Text>
                  </View>
                ) : null}
                <MaterialCommunityIcons name="chevron-right" size={22} color={colors.inkSoft} />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
