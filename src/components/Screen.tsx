import { Children, PropsWithChildren, ReactElement } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshControlProps, ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export function Screen({ children, scroll = true, refreshControl }: PropsWithChildren<{ scroll?: boolean; refreshControl?: ReactElement<RefreshControlProps> }>) {
  // Native views cannot render bare strings or numbers. Filtering them here also
  // protects every screen from whitespace nodes introduced around JSX children.
  const contentChildren = Children.toArray(children).filter(child => typeof child !== 'string' && typeof child !== 'number');
  const content = <View style={styles.content}>{contentChildren}</View>;
  return <SafeAreaView style={styles.safe} edges={['top']}>{scroll ? <ScrollView contentContainerStyle={styles.scroll} refreshControl={refreshControl}>{content}</ScrollView> : content}</SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: 112 },
  content: { padding: 20, gap: 18 },
});
