import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export type BarDatum = { label: string; value: number; color?: string; valueLabel?: string };

const safe = (value: number | undefined) => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const concise = (value: number) => Math.abs(value % 1) < .001 ? String(value) : value.toFixed(1);

/** Native, dependency-free comparison bars for compact data cards. */
export function ProjectionBars({ line, projection }: { line: number; projection: number }) {
  const safeLine = safe(line); const safeProjection = safe(projection); const maximum = Math.max(safeLine, safeProjection, 1);
  return <View style={styles.compare} accessibilityLabel={`Projection ${concise(safeProjection)} compared with line ${concise(safeLine)}`}>
    <Bar label="LINE" value={safeLine} maximum={maximum} color="#7E91B7" />
    <Bar label="PROJ." value={safeProjection} maximum={maximum} color="#6C8CFF" />
  </View>;
}

export function MiniBarChart({ title, data }: { title: string; data: BarDatum[] }) {
  const usable = data.filter(item => Number.isFinite(item.value) && item.value >= 0).slice(0, 5);
  if (!usable.length) return null;
  const maximum = Math.max(...usable.map(item => item.value), 1);
  return <View style={styles.chart}><Text style={styles.title}>{title}</Text><View style={styles.rows}>{usable.map(item => <Bar key={item.label} label={item.label} value={item.value} maximum={maximum} color={item.color ?? '#6C8CFF'} valueLabel={item.valueLabel}/>)}</View></View>;
}

export function SignalSplit({ over, under }: { over: number; under: number }) {
  const total = Math.max(over + under, 1); const overWidth = `${(over / total) * 100}%` as `${number}%`;
  return <View style={styles.splitCard}><View style={styles.splitLabels}><Text style={[styles.splitLabel, { color: '#65E4B8' }]}>OVERS {over}</Text><Text style={[styles.splitLabel, { color: '#FF9BA7' }]}>UNDERS {under}</Text></View><View style={styles.splitTrack}><View style={[styles.overSegment, { width: overWidth }]} /></View></View>;
}

function Bar({ label, value, maximum, color, valueLabel }: { label: string; value: number; maximum: number; color: string; valueLabel?: string }) {
  const width = `${Math.max(4, Math.min(100, (value / maximum) * 100))}%` as `${number}%`;
  return <View style={styles.row}><Text style={styles.label} numberOfLines={1}>{label}</Text><View style={styles.track}><View style={[styles.fill, { width, backgroundColor: color }]} /></View><Text style={styles.value}>{valueLabel ?? concise(value)}</Text></View>;
}

const styles = StyleSheet.create({
  compare: { gap: 6, padding: 10, backgroundColor: '#101B30', borderRadius: 10 },
  chart: { gap: 9, padding: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 15 },
  title: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: .8 },
  rows: { gap: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, label: { color: colors.muted, width: 60, fontSize: 9, fontWeight: '800' }, track: { height: 7, flex: 1, overflow: 'hidden', backgroundColor: '#1D2D49', borderRadius: 4 }, fill: { height: '100%', borderRadius: 4 }, value: { color: colors.text, width: 42, textAlign: 'right', fontSize: 10, fontWeight: '800' },
  splitCard: { gap: 6, padding: 11, backgroundColor: '#101B30', borderRadius: 11 }, splitLabels: { flexDirection: 'row', justifyContent: 'space-between' }, splitLabel: { fontSize: 10, fontWeight: '800' }, splitTrack: { height: 8, borderRadius: 5, overflow: 'hidden', backgroundColor: '#542D3A' }, overSegment: { height: '100%', backgroundColor: '#2EAA80', borderRadius: 5 },
});
