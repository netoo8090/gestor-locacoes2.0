import React, { useCallback, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, RefreshControl } from 'react-native';
import { Text } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import * as regras from '../domain/regras';
import { hojeISO } from '../utils/format';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';
import Ficha from '../components/Ficha';

const FILTROS = ['todas', 'atrasada', 'ativa', 'futura', 'concluida'];
const FILTRO_LABEL = { todas: 'Todas', futura: 'Futuras', ativa: 'Ativas', atrasada: 'Atrasadas', concluida: 'Concluídas' };

export default function LocacoesScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [locacoes, setLocacoes] = useState([]);
  const [filtro, setFiltro] = useState('todas');
  const [refreshing, setRefreshing] = useState(false);

  const carregar = useCallback(async () => {
    setLocacoes(await repo.listarLocacoes(db));
  }, [db]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));
  const onRefresh = async () => { setRefreshing(true); await carregar(); setRefreshing(false); };

  const hoje = hojeISO();
  const comStatus = locacoes.map((l) => ({ ...l, status: regras.statusLocacao(l, hoje) }));
  const ordem = { atrasada: 0, ativa: 1, futura: 2, concluida: 3 };
  const contagem = { todas: comStatus.length };
  comStatus.forEach((l) => { contagem[l.status] = (contagem[l.status] || 0) + 1; });
  const lista = (filtro === 'todas' ? comStatus : comStatus.filter((l) => l.status === filtro))
    .sort((a, b) => ordem[a.status] - ordem[b.status] || a.data_retirada.localeCompare(b.data_retirada));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryInk} />}
    >
      <View style={styles.sectionHead}>
        <Text style={styles.h1}>Locações</Text>
        <Button label="Nova" icon="plus" styles={styles} size="small" onPress={() => navigation.navigate('LocacaoForm')} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={[styles.chipsRow, { paddingLeft: 20 }]}>
        {FILTROS.map((f) => {
          const ativo = filtro === f;
          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFiltro(f)}
              style={[styles.chip, ativo && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
            >
              <Text style={[styles.chipText, ativo && styles.chipTextActive]}>{FILTRO_LABEL[f]}</Text>
              <Text mono style={[styles.chipCount, ativo && styles.chipCountActive]}>{contagem[f] || 0}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {lista.length === 0 ? (
        <EmptyState
          text={filtro === 'todas' ? 'Nenhuma locação cadastrada ainda.' : `Nenhuma locação ${FILTRO_LABEL[filtro].toLowerCase()}.`}
          icon="calendar-month-outline"
          color={colors.inkSoft}
          styles={styles}
          action={filtro === 'todas' ? <Button label="Registrar a primeira locação" icon="plus" styles={styles} onPress={() => navigation.navigate('LocacaoForm')} /> : null}
        />
      ) : (
        lista.map((loc) => (
          <Ficha
            key={loc.id}
            loc={loc}
            status={loc.status}
            hoje={hoje}
            colors={colors}
            styles={styles}
            onPress={() => navigation.navigate('LocacaoDetalhe', { locacaoId: loc.id })}
          />
        ))
      )}
    </ScrollView>
  );
}
