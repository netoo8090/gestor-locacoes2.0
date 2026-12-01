import React from 'react';
import { View } from 'react-native';
import { Text } from './Typo';

/**
 * Compara duas ou três quantias do mês em barras horizontais.
 * itens: [{ label, value, color }]. Todas as barras usam a mesma escala,
 * então dá para comparar o tamanho de uma com o da outra.
 */
export default function BarrasMes({ itens, colors, formatValue }) {
  const max = Math.max(1, ...itens.map((i) => Math.max(0, i.value)));
  return (
    <View style={{ gap: 16 }}>
      {itens.map((i, idx) => (
        <View key={idx}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <Text style={{ fontWeight: '500', fontSize: 14, color: colors.inkSoft }}>{i.label}</Text>
            <Text mono style={{ fontSize: 16, color: colors.ink }}>{formatValue(i.value)}</Text>
          </View>
          <View style={{ height: 12, borderRadius: 3, backgroundColor: colors.neutralSoft, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(0, i.value) / max * 100}%`, height: 12, backgroundColor: i.color }} />
          </View>
        </View>
      ))}
    </View>
  );
}
