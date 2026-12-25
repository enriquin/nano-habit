import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from './Button';
import { Text } from './Text';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './theme';

type Props = { error: Error; onRetry: () => void };

/** Sustituye a toda la app cuando algo falla. No puede usar el repositorio: quizá no se haya abierto. */
export function ErrorScreen(props: Props) {
  return (
    <ThemeProvider>
      <Content {...props} />
    </ThemeProvider>
  );
}

function Content({ error, onRetry }: Props) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text variant="heading">Algo ha fallado</Text>
        <Text color="textMuted">
          Este fallo no borra tus hábitos ni tus marcas. Vuelve a intentarlo y, si se repite, cierra la app y ábrela de nuevo.
        </Text>
        {__DEV__ && <Text variant="small">{error.message}</Text>}
        <Button title="Volver a intentarlo" onPress={onRetry} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center' },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, gap: 16 },
});
