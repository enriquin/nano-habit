import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from './theme';

export type SheetOption = { label: string; onPress: () => void; selected?: boolean; destructive?: boolean };

export type SheetContent = {
  title: string;
  message?: string;
  options?: SheetOption[];
  /** Texto del botón que cierra sin hacer nada. */
  dismissLabel?: string;
};

/** Panel inferior para elegir una opción, confirmar o informar. Se cierra al elegir. */
export function Sheet({ content, onClose }: { content: SheetContent | null; onClose: () => void }) {
  const { colors } = useTheme();
  if (!content) return null;
  const { title, message, options = [], dismissLabel } = content;

  return (
    <SheetPanel title={title} dismissLabel={dismissLabel} onClose={onClose}>
      {message && <Text color="textMuted">{message}</Text>}
      <ScrollView style={styles.options}>
        {options.map(({ label, onPress, selected, destructive }) => (
          <Pressable
            key={label}
            accessibilityRole={selected === undefined ? 'button' : 'radio'}
            accessibilityState={selected === undefined ? undefined : { checked: selected }}
            onPress={() => {
              onClose();
              onPress();
            }}
            style={[styles.option, { borderTopColor: colors.divider }]}>
            <Text variant={selected ? 'strong' : 'body'} color={destructive ? 'danger' : selected ? 'accentText' : 'text'}>
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </SheetPanel>
  );
}

type PanelProps = { title: string; children: ReactNode; dismissLabel?: string; onClose: () => void };

/** Armazón del panel inferior: fondo, título y botón para cerrar. */
export function SheetPanel({ title, children, dismissLabel = 'Cancelar', onClose }: PanelProps) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable aria-hidden style={styles.backdrop} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: colors.surface, paddingBottom: bottom + 16 }]}>
        <Text variant="strong" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {children}
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.dismiss, { backgroundColor: colors.surfaceRaised }]}>
          <Text variant="strong">{dismissLabel}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  panel: {
    marginTop: 'auto',
    maxHeight: '85%',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 12,
  },
  title: { fontSize: 18 },
  options: { flexGrow: 0 },
  option: { minHeight: 52, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth },
  dismiss: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
