import React from 'react';
import { View } from 'react-native';
import { Text } from './Typo';

/**
 * Selo de status: ponto + palavra (nunca só a cor).
 * tone: 'ok' | 'info' | 'warn' | 'danger' | 'neutral'
 * Apelidos antigos: forest -> info, amber -> warn, brick -> danger.
 */
const ALIAS = { forest: 'info', amber: 'warn', brick: 'danger' };

export default function Badge({ label, tone = 'neutral', colors, styles }) {
  const t = ALIAS[tone] || tone;
  const bg = { ok: colors.okSoft, info: colors.primarySoft, warn: colors.warnSoft, danger: colors.dangerSoft, neutral: colors.neutralSoft }[t];
  const fg = { ok: colors.ok, info: colors.primaryInk, warn: colors.warn, danger: colors.danger, neutral: colors.inkSoft }[t];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: fg }]} />
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}
