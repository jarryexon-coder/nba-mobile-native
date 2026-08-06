import { Text, View, StyleSheet, Switch } from 'react-native';
import { useState } from 'react';
import { Screen } from '../components/Screen';
import { colors } from '../theme';

export function SettingsScreen() {
  const [notifications, setNotifications] = useState(true);
  return <Screen><Text style={styles.heading}>Settings</Text><View style={styles.card}><View><Text style={styles.label}>Live alerts</Text><Text style={styles.note}>Score changes and injury updates</Text></View><Switch value={notifications} onValueChange={setNotifications} trackColor={{ true: colors.primary }}/></View><View style={styles.card}><View><Text style={styles.label}>Appearance</Text><Text style={styles.note}>Dark mode is enabled</Text></View></View><Text style={styles.footer}>Sports Analytics Mobile · v1.0.0</Text></Screen>;
}
const styles = StyleSheet.create({ heading:{color:colors.text,fontSize:28,fontWeight:'800'}, card:{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:16,padding:16,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}, label:{color:colors.text,fontWeight:'700',fontSize:16}, note:{color:colors.muted,fontSize:13,marginTop:4}, footer:{color:colors.muted,textAlign:'center',marginTop:16,fontSize:12} });
