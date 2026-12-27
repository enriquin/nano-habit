import { ScrollView, StyleSheet, View } from 'react-native';

import type { ReleaseNote } from '@/domain/releases';

import { SheetPanel } from './Sheet';
import { Text } from './Text';

/** Panel con las novedades. Si se ha saltado alguna versión, las enseña todas. */
export function ReleaseNotes({ notes, onClose }: { notes: ReleaseNote[]; onClose: () => void }) {
  if (notes.length === 0) return null;
  return (
    <SheetPanel title={`Novedades de la versión ${notes[0].version}`} dismissLabel="Entendido" onClose={onClose}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {notes.map(({ version, changes }, index) => (
          <View key={version} style={styles.release}>
            {index > 0 && <Text variant="label" color="textMuted">{`Versión ${version}`}</Text>}
            {changes.map((change) => (
              <View key={change} style={styles.change}>
                <Text aria-hidden color="accentText">
                  •
                </Text>
                <Text style={styles.text}>{change}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SheetPanel>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  content: { gap: 18, paddingBottom: 6 },
  release: { gap: 10 },
  change: { flexDirection: 'row', gap: 10 },
  text: { flex: 1, lineHeight: 21 },
});
