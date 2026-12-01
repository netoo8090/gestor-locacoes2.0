import React from 'react';
import { View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from './Typo';

/** Estado vazio: sempre diz o que fazer a seguir (action é um elemento opcional, ex.: um Button). */
export default function EmptyState({ text, styles, icon, color, action }) {
  return (
    <View style={styles.emptyState}>
      {icon ? <MaterialCommunityIcons name={icon} size={26} color={color || '#8A96A3'} /> : null}
      <Text style={styles.emptyStateText}>{text}</Text>
      {action || null}
    </View>
  );
}
