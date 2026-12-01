import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './Typo';
import Badge from './Badge';
import { formatMoney, formatDiaMes, descreverPrazo } from '../utils/format';

const STATUS_LABEL = { futura: 'Futura', ativa: 'Ativa', atrasada: 'Atrasada', concluida: 'Concluída' };
const STATUS_TONE = { futura: 'neutral', ativa: 'info', atrasada: 'danger', concluida: 'neutral' };

function itensResumo(itens) {
  return (itens || []).map((i) => `${i.quantidade}x ${i.produto_nome}`).join(' · ');
}

/**
 * Ficha de uma locação, no formato de um romaneio de entrega:
 * em cima quem e o quê; picote tracejado; embaixo quando e quanto.
 */
export default function Ficha({ loc, status, hoje, colors, styles, onPress }) {
  const pendente = Math.max(0, (loc.valor_total || 0) - (loc.valor_pago || 0));
  const prazo = descreverPrazo(loc, status, hoje);
  const prazoCor = status === 'atrasada' ? colors.danger : status === 'ativa' && loc.data_devolucao_prevista === hoje ? colors.warn : colors.ink;

  return (
    <TouchableOpacity
      style={styles.ficha}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`Locação de ${loc.cliente_nome}. ${prazo}.`}
    >
      <View style={styles.fichaTop}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardTitle, { flex: 1 }]} numberOfLines={1}>{loc.cliente_nome}</Text>
          <Badge label={STATUS_LABEL[status]} tone={STATUS_TONE[status]} colors={colors} styles={styles} />
        </View>
        <Text style={styles.cardSub} numberOfLines={2}>{itensResumo(loc.itens)}</Text>
      </View>

      <View>
        <View style={styles.fichaPerfura} />
        <View style={styles.fichaNotchL} />
        <View style={styles.fichaNotchR} />
      </View>

      <View style={styles.fichaBottom}>
        <View style={styles.fichaLine}>
          <Text mono style={{ fontSize: 14, color: colors.inkSoft }}>
            {formatDiaMes(loc.data_retirada)} → {formatDiaMes(loc.data_devolucao_prevista)}
          </Text>
          <Text style={{ fontWeight: '600', fontSize: 14, color: prazoCor }}>{prazo}</Text>
        </View>
        <View style={styles.fichaLine}>
          <Text mono style={{ fontSize: 17, color: colors.ink }}>{formatMoney(loc.valor_total)}</Text>
          {pendente > 0
            ? <Text style={{ fontWeight: '600', fontSize: 14, color: colors.danger }}>Falta {formatMoney(pendente)}</Text>
            : <Text style={{ fontWeight: '600', fontSize: 14, color: colors.ok }}>Pago</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export { STATUS_LABEL, STATUS_TONE };
