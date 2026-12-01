import React, { useEffect, useState } from 'react';
import { View, ScrollView, useColorScheme, Alert, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TextInput } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useNavigation, useRoute } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import Button from '../components/Button';

const TIPOS = [
  { value: 'mesa', label: 'Mesa', icon: 'table-furniture' },
  { value: 'cadeira', label: 'Cadeira', icon: 'seat-outline' },
  { value: 'outro', label: 'Outro', icon: 'package-variant-closed' },
];

export default function ProdutoFormScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const route = useRoute();
  const produtoId = route.params?.produtoId || null;
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('mesa');
  const [quantidade, setQuantidade] = useState('');
  const [valorDiaria, setValorDiaria] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [carregando, setCarregando] = useState(!!produtoId);

  useEffect(() => {
    if (!produtoId) return;
    (async () => {
      const p = await repo.buscarProduto(db, produtoId);
      if (p) {
        setNome(p.nome);
        setTipo(p.tipo);
        setQuantidade(String(p.quantidade_total));
        setValorDiaria(String(p.valor_diaria));
        setObservacoes(p.observacoes || '');
      }
      setCarregando(false);
    })();
  }, [produtoId, db]);

  const salvar = async () => {
    const nomeOk = nome.trim();
    const qtd = Number(quantidade);
    if (!nomeOk) { Alert.alert('Falta o nome', 'Informe o nome do produto.'); return; }
    if (!qtd || qtd < 1) { Alert.alert('Quantidade inválida', 'Informe uma quantidade total maior que zero.'); return; }
    const dados = {
      nome: nomeOk,
      tipo,
      quantidade_total: qtd,
      valor_diaria: Number(String(valorDiaria).replace(',', '.')) || 0,
      observacoes: observacoes.trim(),
    };
    try {
      if (produtoId) await repo.atualizarProduto(db, produtoId, dados);
      else await repo.criarProduto(db, dados);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Erro ao salvar', 'Não foi possível salvar o produto. Tente novamente.');
    }
  };

  const excluir = () => {
    Alert.alert('Excluir produto', 'Isso não afeta locações já feitas com este produto. Deseja continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await repo.excluirProduto(db, produtoId); navigation.goBack(); } },
    ]);
  };

  if (carregando) return null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.formField}>
        <Text style={styles.label}>Nome do produto</Text>
        <TextInput style={styles.input} value={nome} onChangeText={setNome} placeholder="Ex.: Mesa retangular, Cadeira plástica" placeholderTextColor={colors.inkSoft} />
      </View>

      <View style={styles.formField}>
        <Text style={styles.label}>Tipo</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {TIPOS.map((t) => (
            <TouchableOpacity
              key={t.value}
              onPress={() => setTipo(t.value)}
              style={[styles.chip, tipo === t.value && styles.chipActive, { flex: 1, justifyContent: 'center' }]}
              accessibilityRole="button"
              accessibilityState={{ selected: tipo === t.value }}
            >
              <MaterialCommunityIcons name={t.icon} size={18} color={tipo === t.value ? colors.paper : colors.inkSoft} />
              <Text style={[styles.chipText, tipo === t.value && styles.chipTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {(tipo === 'mesa' || tipo === 'cadeira') && (
          <Text style={{ fontSize: 13, color: colors.inkSoft, marginTop: 8 }}>
            Produtos do tipo {tipo === 'mesa' ? 'mesa' : 'cadeira'} entram automaticamente no cálculo de jogos completos.
          </Text>
        )}
      </View>

      <View style={styles.row2}>
        <View style={[styles.formField, styles.flex1]}>
          <Text style={styles.label}>Quantidade total</Text>
          <TextInput style={styles.input} value={quantidade} onChangeText={setQuantidade} keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.inkSoft} />
        </View>
        <View style={[styles.formField, styles.flex1]}>
          <Text style={styles.label}>Valor por diária (R$)</Text>
          <TextInput style={styles.input} value={valorDiaria} onChangeText={setValorDiaria} keyboardType="decimal-pad" placeholder="0,00" placeholderTextColor={colors.inkSoft} />
        </View>
      </View>

      <View style={styles.formField}>
        <Text style={styles.label}>Observações</Text>
        <TextInput style={[styles.input, styles.textarea]} value={observacoes} onChangeText={setObservacoes} placeholder="Cor, material, estado de conservação..." placeholderTextColor={colors.inkSoft} multiline />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        {produtoId ? <Button label="Excluir" icon="trash-can-outline" variant="danger" styles={styles} onPress={excluir} /> : <View />}
        <Button label="Salvar" variant="primary" styles={styles} onPress={salvar} />
      </View>
    </ScrollView>
  );
}
