import React, { useEffect, useState } from 'react';
import { View, useColorScheme, Alert } from 'react-native';
import { Text, TextInput } from '../components/Typo';
import { useSQLiteContext } from 'expo-sqlite';
import { useNavigation, useRoute } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import { hojeBR, parseDateBR, formatMoney } from '../utils/format';
import Button from '../components/Button';

export default function PagamentoFormScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const route = useRoute();
  const locacaoId = route.params?.locacaoId;
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [locacao, setLocacao] = useState(null);
  const [valor, setValor] = useState('');
  const [data, setData] = useState(hojeBR());
  const [observacao, setObservacao] = useState('');

  useEffect(() => {
    (async () => {
      const loc = await repo.buscarLocacao(db, locacaoId);
      setLocacao(loc);
      const pendente = Math.max(0, (loc?.valor_total || 0) - (loc?.valor_pago || 0));
      setValor(pendente > 0 ? String(pendente) : '');
    })();
  }, [locacaoId, db]);

  if (!locacao) return null;

  const pendente = Math.max(0, (locacao.valor_total || 0) - (locacao.valor_pago || 0));

  async function salvar() {
    const valorNum = Number(valor.replace(',', '.'));
    if (!valorNum || valorNum <= 0) { Alert.alert('Valor inválido', 'Informe um valor maior que zero.'); return; }
    const dataISO = parseDateBR(data);
    if (!dataISO) { Alert.alert('Data inválida', 'Informe a data no formato DD/MM/AAAA.'); return; }
    try {
      await repo.registrarPagamento(db, locacaoId, valorNum, dataISO, observacao.trim());
      navigation.goBack();
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível registrar o pagamento.');
    }
  }

  return (
    <View style={[styles.screen, styles.content]}>
      <View style={[styles.sheet, { padding: 14, marginBottom: 20 }]}>
        <Text style={styles.cardTitle}>{locacao.cliente_nome}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <Text style={styles.cardSub}>Total</Text>
          <Text mono style={{ color: colors.ink, fontSize: 14.5 }}>{formatMoney(locacao.valor_total)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={styles.cardSub}>Falta pagar</Text>
          <Text mono style={{ color: colors.danger, fontSize: 14.5 }}>{formatMoney(pendente)}</Text>
        </View>
      </View>

      <View style={styles.formField}>
        <Text style={styles.label}>Valor recebido (R$)</Text>
        <TextInput style={styles.input} value={valor} onChangeText={setValor} keyboardType="decimal-pad" autoFocus />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Data</Text>
        <TextInput style={styles.input} value={data} onChangeText={setData} placeholder="DD/MM/AAAA" placeholderTextColor={colors.inkSoft} keyboardType="number-pad" />
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Observação</Text>
        <TextInput style={styles.input} value={observacao} onChangeText={setObservacao} placeholder="Ex.: Pix, dinheiro..." placeholderTextColor={colors.inkSoft} />
      </View>

      <Button label="Registrar pagamento" icon="cash-plus" variant="primary" styles={styles} onPress={salvar} />
    </View>
  );
}
