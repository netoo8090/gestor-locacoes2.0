import React from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet } from 'react-native';
import { fonts } from '../theme/theme';

/**
 * Text e TextInput com as fontes do app.
 *
 * Em React Native, fontes personalizadas não aceitam `fontWeight`: cada peso é
 * uma família diferente. Estes componentes leem o `fontWeight` do estilo e
 * escolhem a família certa, então as telas continuam escrevendo
 * `fontWeight: '600'` normalmente.
 *
 * Props extras:
 *  - mono: usa DM Mono (valores, datas, quantidades, para os dígitos alinharem)
 *  - display: usa Sora (títulos e números grandes)
 */
function familiaPara(peso, mono, display) {
  const p = String(peso || '400');
  if (mono) return fonts.mono;
  if (display) return p === '600' || p === '500' ? fonts.displaySemi : fonts.display;
  if (p === '700' || p === 'bold' || p === '800' || p === '900') return fonts.bold;
  if (p === '600') return fonts.semibold;
  if (p === '500') return fonts.medium;
  return fonts.regular;
}

function aplicar(style, mono, display) {
  const flat = StyleSheet.flatten(style) || {};
  const { fontWeight, ...resto } = flat;
  // Se a família já foi escolhida no estilo, só tira o fontWeight (com fonte
  // personalizada ele causaria negrito sintético no Android).
  if (flat.fontFamily) return resto;
  return [resto, { fontFamily: familiaPara(fontWeight, mono, display) }];
}

export const Text = React.forwardRef(function Text({ style, mono, display, ...props }, ref) {
  return <RNText ref={ref} {...props} style={aplicar(style, mono, display)} />;
});

export const TextInput = React.forwardRef(function TextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} {...props} style={aplicar(style, false, false)} />;
});

export default Text;
