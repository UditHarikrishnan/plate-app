import React from 'react';
import { View, Text, Pressable, StyleSheet, TextInput } from 'react-native';
import { colors, radius, shadow } from '../theme';

export function Card({ style, dark, children }) {
  return <View style={[styles.card, dark && styles.dark, style]}>{children}</View>;
}

export function Title({ children, size = 34, style }) {
  return <Text style={[styles.title, { fontSize: size }, style]}>{children}</Text>;
}

export function Muted({ children, style, dark }) {
  return <Text style={[styles.muted, dark && { color: '#a1a1a7' }, style]}>{children}</Text>;
}

export function Bar({ value, goal, color = colors.ink, track = colors.line }) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <View style={[styles.track, { backgroundColor: track }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Chip({ label, active, onPress, style }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[styles.chip, active && styles.chipOn, style]}
    >
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, kind = 'dark', style, disabled }) {
  const bg = kind === 'red' ? colors.red : kind === 'light' ? colors.card : colors.ink;
  const fg = kind === 'light' ? colors.ink : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        kind === 'light' && styles.btnLight,
        style,
      ]}
    >
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, style, ...props }) {
  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.faint} style={styles.input} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, ...shadow },
  dark: { backgroundColor: colors.ink },
  title: { fontWeight: '900', color: colors.ink, letterSpacing: -0.8 },
  muted: { color: colors.muted, fontSize: 14 },
  track: { height: 6, borderRadius: 99, overflow: 'hidden', marginTop: 6 },
  fill: { height: '100%', borderRadius: 99 },
  chip: {
    minHeight: 38, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center',
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontWeight: '600', fontSize: 14, color: colors.ink },
  btn: { minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnLight: { borderWidth: 1, borderColor: colors.line },
  btnText: { fontWeight: '700', fontSize: 16 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  input: {
    minHeight: 48, borderRadius: radius.sm, backgroundColor: colors.card, borderWidth: 1,
    borderColor: colors.line, paddingHorizontal: 14, fontSize: 16, color: colors.ink,
  },
});
