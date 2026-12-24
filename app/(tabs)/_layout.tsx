import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/ui/Icon';
import type { UiIconKey } from '@/ui/icons';
import { fonts, useTheme } from '@/ui/theme';

const tabs: { name: string; title: string; icon: UiIconKey }[] = [
  { name: 'index', title: 'Hoy', icon: 'calendar' },
  { name: 'stats', title: 'Estadísticas', icon: 'chart' },
  { name: 'settings', title: 'Ajustes', icon: 'sliders' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { 
          height: 62 + bottom,
          paddingTop: 6,
          backgroundColor: colors.tabBar,
          borderTopColor: colors.divider,
        },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
      }}>
      {tabs.map(({ name, title, icon }, index) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: `${title}, pestaña ${index + 1} de ${tabs.length}`,
            tabBarIcon: ({ color }) => <Icon name={icon} color={color} strokeWidth={1.8} />,
          }}
        />
      ))}
    </Tabs>
  );
}
