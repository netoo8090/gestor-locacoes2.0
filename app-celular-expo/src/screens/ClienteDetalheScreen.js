import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, Linking, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import * as regras from '../domain/regras';
import { hojeISO } from '../utils/format';
import Ficha from '../components/Ficha';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';

export default function ClienteDetalheScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const route = useRoute();
  const clienteId = route.params?.clienteId;
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [cliente, setCliente] = useState(null);
  const [locacoes, setLocacoes] = useState([]);

  const carregar = useCallback(async () => {
    const [c, todas] = await Promise.all([repo.buscarCliente(db, clienteId), repo.listarLocacoes(db)]);
    setCliente(c);
    setLocacoes(todas.filter((l) => (l.cliente_nome || '').trim().toLowerCase() === (c?.nome || '').trim().toLowerCase()));
  }, [db, clienteId]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  if (!cliente) return null;

  const hoje = hojeISO();
  const abrirMaps = () => {
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cliente.endereco)}`).catch(() => Alert.alert('Não foi possível abrir o Maps.'));
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.h1}>{cliente.nome}</Text>
      {cliente.telefone ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
          <MaterialCommunityIcons name="phone-outline" size={18} color={colors.inkSoft} />
          <Text mono style={{ color: colors.inkSoft, fontSize: 14.5 }}>{cliente.telefone}</Text>
        </View>
      ) : null}

      {cliente.endereco ? (
        <TouchableOpacity onPress={abrirMaps} style={[styles.card, { marginTop: 14 }]}>
          <Text style={{ color: colors.ink }}>{cliente.endereco}</Text>
          <View style={styles.linkRow}>
            <MaterialCommunityIcons name="map-marker-outline" size={18} color={colors.primaryInk} />
            <Text style={styles.linkText}>Abrir no Maps</Text>
          </View>
        </TouchableOpacity>
      ) : null}

      {cliente.observacoes ? (
        <View style={[styles.card, { marginTop: 14 }]}>
          <Text style={{ color: colors.ink }}>{cliente.observacoes}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: 22 }}>
        <Text style={styles.h2}>Histórico de locações</Text>
        {locacoes.length === 0 ? (
          <EmptyState text="Este cliente ainda não tem locações." icon="calendar-month-outline" color={colors.inkSoft} styles={styles} />
        ) : (
          locacoes
            .sort((a, b) => b.data_retirada.localeCompare(a.data_retirada))
            .map((loc) => {
              const status = regras.statusLocacao(loc, hoje);
              return (
                <Ficha key={loc.id} loc={loc} status={status} hoje={hoje} colors={colors} styles={styles}
                  onPress={() => navigation.navigate('LocacaoDetalhe', { locacaoId: loc.id })} />
              );
            })
        )}
      </View>

      <View style={{ marginTop: 8 }}>
        <Button label="Editar cliente" variant="outline" styles={styles} onPress={() => navigation.navigate('ClienteForm', { clienteId: cliente.id })} />
      </View>
    </ScrollView>
  );
}
