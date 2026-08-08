import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { FeatureScreen } from './src/screens/FeatureScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ToolGroupScreen } from './src/screens/ToolGroupScreen';
import { colors } from './src/theme';
import { AuthProvider } from './src/contexts/AuthContext';

const Tabs = createBottomTabNavigator(); const Stack = createNativeStackNavigator();
const tabIcons: Record<string, string> = { MLB: 'sports-baseball', NFL: 'sports-football', NBA: 'sports-basketball', NCAA: 'school', Super: 'bolt', Settings: 'settings' };
function TabsNavigator() {
  return <Tabs.Navigator screenOptions={({ route }) => ({ headerShown: false, tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 65, paddingTop: 5 }, tabBarLabelStyle: { fontSize: 9, fontWeight: '700' }, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted, tabBarIcon: ({ color, size }) => <MaterialIcons name={tabIcons[route.name] as never} color={color} size={size} /> })}>
    <Tabs.Screen name="MLB">{props => <ToolGroupScreen {...props} groupId="mlb"/>}</Tabs.Screen>
    <Tabs.Screen name="NFL">{props => <ToolGroupScreen {...props} groupId="nfl"/>}</Tabs.Screen>
    <Tabs.Screen name="NBA">{props => <ToolGroupScreen {...props} groupId="nba"/>}</Tabs.Screen>
    <Tabs.Screen name="NCAA">{props => <ToolGroupScreen {...props} groupId="ncaa"/>}</Tabs.Screen>
    <Tabs.Screen name="Super">{props => <ToolGroupScreen {...props} groupId="supercharged"/>}</Tabs.Screen>
    <Tabs.Screen name="Settings">{props => <ToolGroupScreen {...props} groupId="settings"/>}</Tabs.Screen>
  </Tabs.Navigator>;
}
export default function App() {
  return <AuthProvider><NavigationContainer theme={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary } }}>
    <StatusBar style="light"/><Stack.Navigator initialRouteName="Login" screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Account', headerShown: false }}/>
      <Stack.Screen name="Main" component={TabsNavigator} options={{ headerShown: false }}/><Stack.Screen name="Feature" component={FeatureScreen} options={{ title: 'Sports Analytics' }}/>
    </Stack.Navigator>
  </NavigationContainer></AuthProvider>;
}
