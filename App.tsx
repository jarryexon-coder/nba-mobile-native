import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text } from 'react-native';
import { FeatureScreen } from './src/screens/FeatureScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ToolGroupScreen } from './src/screens/ToolGroupScreen';
import { colors } from './src/theme';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { hasPlanAccess } from './src/services/accessControl';

const Tabs = createBottomTabNavigator(); const Stack = createNativeStackNavigator();
const tabIcons: Record<string, string> = { MLB: 'sports-baseball', NFL: 'sports-football', NBA: 'sports-basketball', NCAA: 'school', Super: 'bolt', Settings: 'settings' };
function TabsNavigator() {
  const { profile, loading } = useAuth();
  const hasSuperStats = hasPlanAccess(profile, 'superstats');
  const canUse = (plan: 'mlb' | 'nfl' | 'nba' | 'ncaa') => hasSuperStats || hasPlanAccess(profile, plan);
  return <Tabs.Navigator screenOptions={({ route }) => ({ headerShown: false, tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 65, paddingTop: 5 }, tabBarLabelStyle: { fontSize: 9, fontWeight: '700' }, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted, tabBarIcon: ({ color, size }) => <MaterialIcons name={tabIcons[route.name] as never} color={color} size={size} /> })}>
    {!loading && canUse('mlb') ? <Tabs.Screen name="MLB">{props => <ToolGroupScreen {...props} groupId="mlb"/>}</Tabs.Screen> : null}
    {!loading && canUse('nfl') ? <Tabs.Screen name="NFL">{props => <ToolGroupScreen {...props} groupId="nfl"/>}</Tabs.Screen> : null}
    {!loading && canUse('nba') ? <Tabs.Screen name="NBA">{props => <ToolGroupScreen {...props} groupId="nba"/>}</Tabs.Screen> : null}
    {!loading && canUse('ncaa') ? <Tabs.Screen name="NCAA">{props => <ToolGroupScreen {...props} groupId="ncaa"/>}</Tabs.Screen> : null}
    {!loading && hasSuperStats ? <Tabs.Screen name="Super">{props => <ToolGroupScreen {...props} groupId="supercharged"/>}</Tabs.Screen> : null}
    <Tabs.Screen name="Settings">{props => <ToolGroupScreen {...props} groupId="settings"/>}</Tabs.Screen>
  </Tabs.Navigator>;
}
export default function App() {
  return <AuthProvider><NavigationContainer theme={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary } }}>
    <StatusBar style="light"/><Stack.Navigator initialRouteName="Login" screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Account', headerShown: false }}/>
      <Stack.Screen name="Main" component={TabsNavigator} options={{ headerShown: false }}/><Stack.Screen name="Feature" component={FeatureScreen} options={({ navigation }) => ({ title: 'Sports Analytics', headerBackVisible: false, headerLeft: () => <Pressable accessibilityRole="button" accessibilityLabel="Return to main tabs" hitSlop={10} onPress={() => navigation.popToTop()} style={styles.mainButton}><MaterialIcons name="chevron-left" size={31} color={colors.text}/><Text style={styles.mainButtonText}>Main</Text></Pressable> })}/>
    </Stack.Navigator>
  </NavigationContainer></AuthProvider>;
}

const styles = StyleSheet.create({
  mainButton: { flexDirection: 'row', alignItems: 'center', marginLeft: -10, paddingRight: 10 },
  mainButtonText: { color: colors.text, fontSize: 17 },
});
