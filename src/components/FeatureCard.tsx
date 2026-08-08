import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feature } from '../data/features';
import { colors } from '../theme';

export function FeatureCard({ feature, onPress, locked = false }: { feature: Feature; onPress: () => void; locked?: boolean }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
    <View style={[styles.icon, { backgroundColor: feature.accent }]}><MaterialIcons name={feature.icon as never} size={22} color="#fff" /></View>
    <View style={styles.copy}><Text style={styles.title}>{feature.title}</Text><Text style={styles.description}>{feature.description}</Text></View>
    <MaterialIcons name={locked ? 'lock' : 'chevron-right'} size={locked ? 19 : 23} color={locked ? '#F2C56D' : colors.muted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14, backgroundColor: colors.surface },
  pressed: { opacity: 0.75 }, icon: { width: 43, height: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 4 }, title: { color: colors.text, fontSize: 16, fontWeight: '700' }, description: { color: colors.muted, fontSize: 12, lineHeight: 17 },
});
