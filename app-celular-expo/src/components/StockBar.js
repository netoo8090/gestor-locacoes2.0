import React from 'react';
import { View } from 'react-native';
import { Text } from './Typo';

/**
 * Faixa de estoque de um tipo de produto: livres | alugadas no prazo | atrasadas.
 * Cada trecho tem largura proporcional ao total e os números aparecem em
 * texto (a cor não é a única informação).
 *
 * `sobreEscuro`: usa as cores pensadas para o bloco azul-noite da tela inicial.
 */
export default function StockBar({ titulo, livres, noPrazo, atrasadas, total, colors, sobreEscuro }) {
  const totalReal = total != null ? total : livres + noPrazo + atrasadas;
  const cLivres = sobreEscuro ? colors.signal : colors.primary;
  const cAlug = sobreEscuro ? 'rgba(255,255,255,0.38)' : colors.line;
  const cAtr = sobreEscuro ? '#FF8A7E' : colors.danger;
  const texto = sobreEscuro ? colors.nightText : colors.ink;
  const suave = sobreEscuro ? colors.nightSoft : colors.inkSoft;
  const trilho = sobreEscuro ? 'rgba(255,255,255,0.14)' : colors.neutralSoft;

  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 7 }}>
        <Text style={{ fontWeight: '600', fontSize: 15, color: texto }}>{titulo}</Text>
        <Text style={{ fontSize: 13.5, color: suave }}>
          <Text mono style={{ color: texto, fontSize: 15 }}>{livres}</Text> livres de <Text mono style={{ color: suave, fontSize: 13.5 }}>{totalReal}</Text>
        </Text>
      </View>
      <View style={{ height: 12, borderRadius: 3, overflow: 'hidden', flexDirection: 'row', backgroundColor: trilho, gap: 2 }}>
        {livres > 0 ? <View style={{ flex: livres, backgroundColor: cLivres }} /> : null}
        {noPrazo > 0 ? <View style={{ flex: noPrazo, backgroundColor: cAlug }} /> : null}
        {atrasadas > 0 ? <View style={{ flex: atrasadas, backgroundColor: cAtr }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 14, marginTop: 7, flexWrap: 'wrap' }}>
        <Legenda cor={cLivres} texto={`${livres} livres`} suave={suave} />
        <Legenda cor={cAlug} texto={`${noPrazo} alugadas`} suave={suave} />
        {atrasadas > 0 ? <Legenda cor={cAtr} texto={`${atrasadas} atrasadas`} suave={suave} /> : null}
      </View>
    </View>
  );
}

function Legenda({ cor, texto, suave }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: cor }} />
      <Text style={{ fontSize: 12.5, color: suave }}>{texto}</Text>
    </View>
  );
}
