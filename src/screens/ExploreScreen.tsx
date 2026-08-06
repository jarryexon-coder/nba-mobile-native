import { useMemo, useState } from 'react';
import { Text, TextInput, View, StyleSheet } from 'react-native';
import { Screen } from '../components/Screen';
import { FeatureCard } from '../components/FeatureCard';
import { features } from '../data/features';
import { colors } from '../theme';

export function ExploreScreen({ navigation }: any) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => features.filter(f => (f.title + ' ' + f.category).toLowerCase().includes(query.toLowerCase())), [query]);
  return <Screen><Text style={styles.heading}>Explore tools</Text><Text style={styles.subheading}>Every web feature has a mobile-ready destination here.</Text><TextInput value={query} onChangeText={setQuery} placeholder="Search tools" placeholderTextColor={colors.muted} style={styles.input}/><View style={styles.list}>{results.map(feature => <FeatureCard key={feature.id} feature={feature} onPress={() => navigation.navigate('Feature', { id: feature.id })}/>)}</View></Screen>;
}
const styles = StyleSheet.create({ heading: { color: colors.text, fontSize: 28, fontWeight: '800' }, subheading: { color: colors.muted, lineHeight: 20 }, input: { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 13, padding: 14, fontSize: 16, marginTop: 4 }, list: { gap: 11 } });
