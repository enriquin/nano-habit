import { Tabs, useSegments } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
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
  // La barra tiene una altura fija: el texto crece solo hasta donde cabe.
  const labelSize = 11 * Math.min(useWindowDimensions().fontScale, 1.4);
  // El panel de un grupo deja ver Hoy detrás, pero TalkBack no debe poder salirse del panel.
  const covered = useSegments()[0] === 'group';
  return (
    <View style={styles.fill} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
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
          tabBarAllowFontScaling: false,
          tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: labelSize },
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
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
