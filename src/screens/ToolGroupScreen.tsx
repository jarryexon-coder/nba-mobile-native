import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, Text, View } from 'react-native';
import { FeatureCard } from '../components/FeatureCard';
import { Screen } from '../components/Screen';
import { features } from '../data/features';
import { tabGroups, TabGroup } from '../data/tabGroups';
import { colors } from '../theme';

export function ToolGroupScreen({ navigation, groupId }: { navigation: any; groupId: TabGroup['id'] }) {
  const group = tabGroups[groupId];
  const groupFeatures = group.featureIds.map(id => features.find(feature => feature.id === id)).filter(Boolean);
  return <Screen>
    <View style={styles.header}><View style={styles.icon}><MaterialIcons name={group.icon as never} size={25} color="#fff"/></View><View style={styles.copy}><Text style={styles.heading}>{group.title}</Text><Text style={styles.subheading}>{group.subtitle}</Text></View></View>
    <Text style={styles.count}>{groupFeatures.length} TOOLS</Text>
    <View style={styles.list}>{groupFeatures.map(feature => <FeatureCard key={feature!.id} feature={feature!} onPress={() => navigation.navigate('Feature', { id: feature!.id })}/>)}</View>
  </Screen>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 13, alignItems: 'center' }, icon: { width: 48, height: 48, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, gap: 4 }, heading: { color: colors.text, fontSize: 27, fontWeight: '800' }, subheading: { color: colors.muted, fontSize: 13, lineHeight: 19 }, count: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 }, list: { gap: 11 },
});
