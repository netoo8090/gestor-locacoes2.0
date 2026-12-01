import React, { useState } from 'react';
import { View, ScrollView, useColorScheme, Alert, TouchableOpacity } from 'react-native';
import { Text, TextInput } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useNavigation } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import { hojeBR, parseDateBR } from '../utils/format';
import Button from '../components/Button';

const CATEGORIAS = ['Transporte', 'Manutenção', 'Compra de material', 'Funcionário', 'Outra'];

export default function DespesaFormScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [categoria, setCategoria] = useState(CATEGORIAS[0]);
  const [valor, setValor] = useState('');
  const [data, setData] = useState(hojeBR());
  const [descricao, setDescricao] = useState('');

  const salvar = async () => {
    const valorNum = Number(valor.replace(',', '.'));
    if (!valorNum || valorNum <= 0) { Alert.alert('Valor inválido', 'Informe um valor maior que zero.'); return; }
    const dataISO = parseDateBR(data);
    if (!dataISO) { Alert.alert('Data inválida', 'Informe a data no formato DD/MM/AAAA.'); return; }
    try {
      await repo.criarDespesa(db, { categoria, valor: valorNum, data: dataISO, descricao: descricao.trim() });
      navigation.goBack();
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível salvar a despesa.');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.formField}>
        <Text style={styles.label}>Categoria</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIAS.map((c) => (
            <TouchableOpacity key={c} onPress={() => setCategoria(c)} style={[styles.chip, categoria === c && styles.chipActive]}>
              <Text style={[styles.chipText, categoria === c && styles.chipTextActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.formField}>
        <Text style={styles.label}>Valor (R$)</Text>
        <TextInput style={styles.input} value={valor} onChangeText={setValor} keyboardType="decimal-pad" placeholder="0,00" placeholderTextColor={colors.inkSoft} />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Data</Text>
        <TextInput style={styles.input} value={data} onChangeText={setData} placeholder="DD/MM/AAAA" placeholderTextColor={colors.inkSoft} keyboardType="number-pad" />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Descrição</Text>
        <TextInput style={[styles.input, styles.textarea]} value={descricao} onChangeText={setDescricao} multiline placeholderTextColor={colors.inkSoft} />
      </View>

      <Button label="Salvar despesa" variant="primary" styles={styles} onPress={salvar} />
    </ScrollView>
  );
}
