import React from 'react';
import { TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from './Typo';

/**
 * variant: 'primary' | 'outline' | 'danger' | 'ghost'. size: 'normal' | 'small'.
 * icon: nome de um ícone MaterialCommunityIcons (ex.: 'plus'), opcional.
 */
export default function Button({ label, onPress, variant = 'primary', size = 'normal', styles, disabled, icon, iconColor }) {
  const variantStyle = {
    primary: styles.btnPrimary,
    outline: styles.btnOutline,
    danger: styles.btnDanger,
    ghost: styles.btnGhost,
  }[variant];
  const textVariantStyle = {
    primary: styles.btnTextPrimary,
    outline: styles.btnTextOutline,
    danger: styles.btnTextDanger,
    ghost: styles.btnTextGhost,
  }[variant];
  const cor = iconColor || (StyleCor(textVariantStyle));
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.btn, variantStyle, size === 'small' && styles.btnSmall, disabled && { opacity: 0.5 }]}
      activeOpacity={0.75}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={size === 'small' ? 18 : 20} color={cor} /> : null}
      <Text style={[styles.btnText, textVariantStyle, size === 'small' && styles.btnTextSmall]}>{label}</Text>
    </TouchableOpacity>
  );
}

function StyleCor(s) {
  return (s && s.color) || '#000';
}
