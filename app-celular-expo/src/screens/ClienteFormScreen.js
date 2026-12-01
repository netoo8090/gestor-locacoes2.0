import React, { useEffect, useState } from 'react';
import { View, ScrollView, useColorScheme, Alert } from 'react-native';
import { Text, TextInput } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useNavigation, useRoute } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import Button from '../components/Button';

export default function ClienteFormScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const route = useRoute();
  const clienteId = route.params?.clienteId || null;
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [endereco, setEndereco] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [carregando, setCarregando] = useState(!!clienteId);

  useEffect(() => {
    if (!clienteId) return;
    (async () => {
      const c = await repo.buscarCliente(db, clienteId);
      if (c) {
        setNome(c.nome);
        setTelefone(c.telefone || '');
        setEndereco(c.endereco || '');
        setObservacoes(c.observacoes || '');
      }
      setCarregando(false);
    })();
  }, [clienteId, db]);

  const salvar = async () => {
    const nomeOk = nome.trim();
    if (!nomeOk) { Alert.alert('Falta o nome', 'Informe o nome do cliente.'); return; }
    const dados = { nome: nomeOk, telefone: telefone.trim(), endereco: endereco.trim(), observacoes: observacoes.trim() };
    try {
      if (clienteId) await repo.atualizarCliente(db, clienteId, dados);
      else await repo.criarCliente(db, dados);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Erro ao salvar', 'Não foi possível salvar o cliente.');
    }
  };

  const excluir = () => {
    Alert.alert('Excluir cliente', 'Isso não apaga as locações já feitas para ele.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => { await repo.excluirCliente(db, clienteId); navigation.goBack(); } },
    ]);
  };

  if (carregando) return null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.formField}>
        <Text style={styles.label}>Nome</Text>
        <TextInput style={styles.input} value={nome} onChangeText={setNome} placeholderTextColor={colors.inkSoft} />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Telefone</Text>
        <TextInput style={styles.input} value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" placeholderTextColor={colors.inkSoft} />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Endereço</Text>
        <TextInput style={styles.input} value={endereco} onChangeText={setEndereco} placeholder="Endereço padrão (pode ajustar em cada locação)" placeholderTextColor={colors.inkSoft} />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Observações</Text>
        <TextInput style={[styles.input, styles.textarea]} value={observacoes} onChangeText={setObservacoes} multiline placeholderTextColor={colors.inkSoft} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        {clienteId ? <Button label="Excluir" variant="danger" styles={styles} onPress={excluir} /> : <View />}
        <Button label="Salvar" variant="primary" styles={styles} onPress={salvar} />
      </View>
    </ScrollView>
  );
}
