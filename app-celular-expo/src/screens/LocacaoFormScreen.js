import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, TouchableOpacity, useColorScheme, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TextInput } from '../components/Typo';
import { Picker } from '@react-native-picker/picker';
import { useSQLiteContext } from 'expo-sqlite';
import { useNavigation, useRoute } from '@react-navigation/native';

import { getColors } from '../theme/theme';
import { createSharedStyles } from '../theme/sharedStyles';
import * as repo from '../db/repo';
import * as regras from '../domain/regras';
import { hojeISO, hojeBR, parseDateBR, formatDateISOtoBR, formatMoney } from '../utils/format';
import Button from '../components/Button';

export default function LocacaoFormScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const route = useRoute();
  const locacaoId = route.params?.locacaoId || null;
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  const styles = createSharedStyles(colors);

  const [carregando, setCarregando] = useState(true);
  const [produtos, setProdutos] = useState([]);
  const [locacoes, setLocacoes] = useState([]);
  const [clientes, setClientes] = useState([]);

  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [endereco, setEndereco] = useState('');
  const [itens, setItens] = useState([{ produto_id: null, quantidade: '1' }]);
  const [dataRetirada, setDataRetirada] = useState(hojeBR());
  const [dataDevolucao, setDataDevolucao] = useState('');
  const [valorBase, setValorBase] = useState('0');
  const [valorBaseAuto, setValorBaseAuto] = useState(true);
  const [valorPagoInicial, setValorPagoInicial] = useState('0');
  const [valorPagoAtual, setValorPagoAtual] = useState(0);
  const [observacoes, setObservacoes] = useState('');

  useEffect(() => {
    (async () => {
      const [p, l, c] = await Promise.all([repo.listarProdutos(db), repo.listarLocacoes(db), repo.listarClientes(db)]);
      setProdutos(p);
      setLocacoes(l);
      setClientes(c);

      if (locacaoId) {
        const loc = await repo.buscarLocacao(db, locacaoId);
        if (loc) {
          setClienteNome(loc.cliente_nome || '');
          setClienteTelefone(loc.cliente_telefone || '');
          setEndereco(loc.endereco || '');
          setItens((loc.itens || []).map((i) => ({ produto_id: i.produto_id, quantidade: String(i.quantidade) })));
          setDataRetirada(formatDateISOtoBR(loc.data_retirada));
          setDataDevolucao(formatDateISOtoBR(loc.data_devolucao_prevista));
          setValorBase(String(loc.valor_base));
          setValorBaseAuto(false);
          setValorPagoAtual(loc.valor_pago || 0);
          setObservacoes(loc.observacoes || '');
        }
      } else if (p.length > 0) {
        setItens([{ produto_id: p[0].id, quantidade: '1' }]);
      }
      setCarregando(false);
    })();
  }, [locacaoId, db]);

  const mesaUnica = useMemo(() => {
    const mesas = produtos.filter((p) => p.tipo === 'mesa');
    return mesas.length === 1 ? mesas[0] : null;
  }, [produtos]);
  const cadeiraUnica = useMemo(() => {
    const cadeiras = produtos.filter((p) => p.tipo === 'cadeira');
    return cadeiras.length === 1 ? cadeiras[0] : null;
  }, [produtos]);

  const dataRetiradaISO = parseDateBR(dataRetirada);
  const dataDevolucaoISO = parseDateBR(dataDevolucao);
  const dias = dataRetiradaISO && dataDevolucaoISO && dataDevolucaoISO >= dataRetiradaISO ? regras.diasLocacao(dataRetiradaISO, dataDevolucaoISO) : null;
  const percentual = dias ? regras.percentualAcrescimo(dias) : 0;
  const valorBaseNum = Number(valorBase.replace(',', '.')) || 0;
  const valorTotal = dias ? regras.calcularValorTotal(valorBaseNum, dias) : valorBaseNum;

  // sugestão automática de valor base = soma (valor diária do produto x quantidade)
  useEffect(() => {
    if (!valorBaseAuto) return;
    const soma = itens.reduce((s, item) => {
      const produto = produtos.find((p) => p.id === item.produto_id);
      const qtd = Number(item.quantidade) || 0;
      return s + (produto ? produto.valor_diaria * qtd : 0);
    }, 0);
    setValorBase(String(Math.round(soma * 100) / 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens, produtos, valorBaseAuto]);

  const disponibilidadePeriodo = useMemo(() => {
    if (!dataRetiradaISO || !dataDevolucaoISO) return [];
    return regras.disponibilidadeProdutos(produtos, locacoes, dataRetiradaISO, dataDevolucaoISO, hojeISO(), locacaoId || undefined);
  }, [produtos, locacoes, dataRetiradaISO, dataDevolucaoISO, locacaoId]);

  function atualizarItem(idx, campo, valor) {
    setItens((prev) => prev.map((it, i) => (i === idx ? { ...it, [campo]: valor } : it)));
  }
  function adicionarItem() {
    setItens((prev) => [...prev, { produto_id: produtos[0]?.id || null, quantidade: '1' }]);
  }
  function removerItem(idx) {
    setItens((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }
  function adicionarJogoCompleto() {
    if (!mesaUnica || !cadeiraUnica) return;
    setItens((prev) => {
      const copia = prev.map((it) => ({ ...it }));
      const idxMesa = copia.findIndex((it) => it.produto_id === mesaUnica.id);
      const idxCadeira = copia.findIndex((it) => it.produto_id === cadeiraUnica.id);
      if (idxMesa >= 0) copia[idxMesa].quantidade = String((Number(copia[idxMesa].quantidade) || 0) + 1);
      else copia.push({ produto_id: mesaUnica.id, quantidade: '1' });
      if (idxCadeira >= 0) copia[idxCadeira].quantidade = String((Number(copia[idxCadeira].quantidade) || 0) + regras.CADEIRAS_POR_JOGO);
      else copia.push({ produto_id: cadeiraUnica.id, quantidade: String(regras.CADEIRAS_POR_JOGO) });
      // remove linhas em branco (produto_id null) que ficaram sem uso
      return copia.filter((it) => it.produto_id != null);
    });
  }

  function hintDisponibilidade(item) {
    if (!dataRetiradaISO || !dataDevolucaoISO || !item.produto_id) return null;
    const produto = disponibilidadePeriodo.find((p) => p.id === item.produto_id);
    if (!produto) return null;
    const pedido = Number(item.quantidade) || 0;
    const falta = pedido > produto.disponivel;
    return { texto: `${produto.disponivel} disponíveis nessas datas${falta ? ' — quantidade pedida é maior que o disponível' : ''}`, falta };
  }

  async function salvar() {
    const nome = clienteNome.trim();
    if (!nome) { Alert.alert('Falta o cliente', 'Informe o nome do cliente.'); return; }

    const itensValidos = itens.filter((it) => it.produto_id && Number(it.quantidade) > 0);
    if (itensValidos.length === 0) { Alert.alert('Falta o produto', 'Adicione pelo menos uma mesa, cadeira ou outro item.'); return; }

    if (!dataRetiradaISO) { Alert.alert('Data inválida', 'Informe a data de retirada no formato DD/MM/AAAA.'); return; }
    if (!dataDevolucaoISO) { Alert.alert('Data inválida', 'Informe a data de devolução prevista no formato DD/MM/AAAA.'); return; }
    if (dataDevolucaoISO < dataRetiradaISO) { Alert.alert('Datas inválidas', 'A devolução não pode ser antes da retirada.'); return; }

    const itensPedido = itensValidos.map((it) => ({ produto_id: it.produto_id, quantidade: Number(it.quantidade) }));
    const disponibilidadeFinal = regras.disponibilidadeProdutos(produtos, locacoes, dataRetiradaISO, dataDevolucaoISO, hojeISO(), locacaoId || undefined);
    const problemas = regras.validarEstoqueSuficiente(itensPedido, disponibilidadeFinal);

    const continuar = () => finalizarSalvar(itensValidos);

    if (problemas.length > 0) {
      const detalhes = problemas.map((p) => `• ${p.produto_nome}: pedido ${p.pedido}, disponível ${p.disponivel}`).join('\n');
      Alert.alert(
        'Estoque insuficiente',
        `Você não tem estoque suficiente para essas datas:\n\n${detalhes}\n\nDeseja confirmar mesmo assim?`,
        [
          { text: 'Revisar', style: 'cancel' },
          { text: 'Confirmar mesmo assim', style: 'destructive', onPress: continuar },
        ]
      );
      return;
    }
    await continuar();
  }

  async function finalizarSalvar(itensValidos) {
    const diasFinal = regras.diasLocacao(dataRetiradaISO, dataDevolucaoISO);
    const percentualFinal = regras.percentualAcrescimo(diasFinal);
    const totalFinal = regras.calcularValorTotal(valorBaseNum, diasFinal);

    let clienteIdFinal = null;
    const existente = await repo.buscarClientePorNome(db, clienteNome);
    if (existente) {
      clienteIdFinal = existente.id;
      const atualizacoes = {};
      if (clienteTelefone.trim() && clienteTelefone.trim() !== (existente.telefone || '')) atualizacoes.telefone = clienteTelefone.trim();
      if (endereco.trim() && endereco.trim() !== (existente.endereco || '')) atualizacoes.endereco = endereco.trim();
      if (Object.keys(atualizacoes).length > 0) {
        await repo.atualizarCliente(db, existente.id, { nome: existente.nome, telefone: existente.telefone, endereco: existente.endereco, observacoes: existente.observacoes, ...atualizacoes });
      }
    } else {
      clienteIdFinal = await repo.criarCliente(db, { nome: clienteNome.trim(), telefone: clienteTelefone.trim(), endereco: endereco.trim(), observacoes: '' });
    }

    const itensComNome = itensValidos.map((it) => {
      const produto = produtos.find((p) => p.id === it.produto_id);
      return { produto_id: it.produto_id, produto_nome: produto ? produto.nome : 'Item', produto_tipo: produto ? produto.tipo : 'outro', quantidade: Number(it.quantidade) };
    });

    const payload = {
      cliente_id: clienteIdFinal,
      cliente_nome: clienteNome.trim(),
      cliente_telefone: clienteTelefone.trim(),
      endereco: endereco.trim(),
      itens: itensComNome,
      data_retirada: dataRetiradaISO,
      data_devolucao_prevista: dataDevolucaoISO,
      valor_base: valorBaseNum,
      dias: diasFinal,
      percentual_acrescimo: percentualFinal,
      valor_total: totalFinal,
      valor_pago: locacaoId ? undefined : Number(valorPagoInicial.replace(',', '.')) || 0,
      observacoes: observacoes.trim(),
    };

    try {
      if (locacaoId) await repo.atualizarLocacao(db, locacaoId, payload);
      else await repo.criarLocacao(db, payload);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Erro ao salvar', 'Não foi possível salvar a locação. Tente novamente.');
    }
  }

  if (carregando) return null;

  if (produtos.length === 0) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={{ color: colors.inkSoft }}>Cadastre pelo menos um produto no Estoque antes de criar uma locação.</Text>
        <View style={{ height: 12 }} />
        <Button label="Ir para Estoque" variant="primary" styles={styles} onPress={() => navigation.navigate('Tabs', { screen: 'Estoque' })} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.formField}>
        <Text style={styles.label}>Cliente</Text>
        <TextInput style={styles.input} value={clienteNome} onChangeText={setClienteNome} placeholder="Nome do cliente" placeholderTextColor={colors.inkSoft} />
      </View>
      <View style={styles.row2}>
        <View style={[styles.formField, styles.flex1]}>
          <Text style={styles.label}>Telefone</Text>
          <TextInput style={styles.input} value={clienteTelefone} onChangeText={setClienteTelefone} placeholder="(opcional)" placeholderTextColor={colors.inkSoft} keyboardType="phone-pad" />
        </View>
      </View>
      <View style={styles.formField}>
        <Text style={styles.label}>Endereço do evento</Text>
        <TextInput style={styles.input} value={endereco} onChangeText={setEndereco} placeholder="Rua, número, bairro, cidade" placeholderTextColor={colors.inkSoft} />
      </View>

      <View style={styles.formField}>
        <Text style={styles.label}>Itens</Text>
        {itens.map((item, idx) => {
          const hint = hintDisponibilidade(item);
          return (
            <View key={idx}>
              <View style={styles.itemRow}>
                <View style={styles.pickerWrap}>
                  <Picker selectedValue={item.produto_id} onValueChange={(v) => atualizarItem(idx, 'produto_id', v)} style={{ color: colors.ink }}>
                    {produtos.map((p) => (
                      <Picker.Item key={p.id} label={p.nome} value={p.id} />
                    ))}
                  </Picker>
                </View>
                <TextInput
                  style={[styles.input, { width: 64, textAlign: 'center' }]}
                  value={item.quantidade}
                  onChangeText={(v) => atualizarItem(idx, 'quantidade', v)}
                  keyboardType="number-pad"
                />
                {itens.length > 1 ? (
                  <TouchableOpacity onPress={() => removerItem(idx)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Remover item">
                    <MaterialCommunityIcons name="close" size={22} color={colors.inkSoft} />
                  </TouchableOpacity>
                ) : <View style={{ width: 44 }} />}
              </View>
              {hint ? <Text style={hint.falta ? styles.hintWarn : styles.hintOk}>{hint.texto}</Text> : null}
            </View>
          );
        })}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
          <Button label="Adicionar item" icon="plus" variant="ghost" size="small" styles={styles} onPress={adicionarItem} />
          {mesaUnica && cadeiraUnica ? (
            <Button label={`1 jogo completo (1 mesa + ${regras.CADEIRAS_POR_JOGO} cadeiras)`} icon="plus" variant="ghost" size="small" styles={styles} onPress={adicionarJogoCompleto} />
          ) : null}
        </View>
      </View>

      <View style={styles.row2}>
        <View style={[styles.formField, styles.flex1]}>
          <Text style={styles.label}>Retirada</Text>
          <TextInput style={styles.input} value={dataRetirada} onChangeText={setDataRetirada} placeholder="DD/MM/AAAA" placeholderTextColor={colors.inkSoft} keyboardType="number-pad" />
        </View>
        <View style={[styles.formField, styles.flex1]}>
          <Text style={styles.label}>Devolução prevista</Text>
          <TextInput style={styles.input} value={dataDevolucao} onChangeText={setDataDevolucao} placeholder="DD/MM/AAAA" placeholderTextColor={colors.inkSoft} keyboardType="number-pad" />
        </View>
      </View>

      <View style={[styles.card, { marginBottom: 16 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.cardSub}>Período</Text>
          <Text mono style={{ color: colors.ink }}>{dias ? `${dias} diária${dias > 1 ? 's' : ''}` : '—'}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={styles.cardSub}>Acréscimo</Text>
          <Text mono style={{ color: colors.ink }}>{percentual}%</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Valor total</Text>
          <Text mono style={{ color: colors.ink, fontSize: 20 }}>{formatMoney(valorTotal)}</Text>
        </View>
      </View>

      <View style={styles.formField}>
        <Text style={styles.label}>Valor base (R$) — antes do acréscimo por período</Text>
        <TextInput
          style={styles.input}
          value={valorBase}
          onChangeText={(v) => { setValorBase(v); setValorBaseAuto(false); }}
          keyboardType="decimal-pad"
        />
        <Text style={{ fontSize: 13, color: colors.inkSoft, marginTop: 6 }}>Sugerido automaticamente pela soma das diárias dos itens — você pode ajustar.</Text>
      </View>

      {locacaoId ? (
        <View style={styles.formField}>
          <Text style={styles.label}>Valor pago até agora</Text>
          <Text style={{ fontSize: 15, color: colors.ink, fontWeight: '600' }}>{formatMoney(valorPagoAtual)}</Text>
          <Text style={{ fontSize: 13, color: colors.inkSoft, marginTop: 6 }}>Para registrar um novo pagamento, use o botão na tela da locação.</Text>
        </View>
      ) : (
        <View style={styles.formField}>
          <Text style={styles.label}>Sinal pago agora (R$)</Text>
          <TextInput style={styles.input} value={valorPagoInicial} onChangeText={setValorPagoInicial} keyboardType="decimal-pad" placeholder="0,00" placeholderTextColor={colors.inkSoft} />
        </View>
      )}

      <View style={styles.formField}>
        <Text style={styles.label}>Observações</Text>
        <TextInput style={[styles.input, styles.textarea]} value={observacoes} onChangeText={setObservacoes} multiline placeholder="Detalhes da montagem, ponto de referência..." placeholderTextColor={colors.inkSoft} />
      </View>

      <Button label={locacaoId ? 'Salvar alterações' : 'Salvar locação'} variant="primary" styles={styles} onPress={salvar} />
    </ScrollView>
  );
}
