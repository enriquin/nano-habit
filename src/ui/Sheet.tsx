import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from './theme';
import { useLargeText } from './useLargeText';

export type SheetOption = { label: string; onPress: () => void; selected?: boolean; destructive?: boolean; disabled?: boolean };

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
      {message && <Text color="textMuted" accessibilityLiveRegion="polite">{message}</Text>}
      <ScrollView style={styles.options}>
        {options.map(({ label, onPress, selected, destructive, disabled = false }, i) => (
          <Pressable
            // Dos grupos pueden llamarse igual.
            key={`${i} ${label}`}
            accessibilityRole={selected === undefined ? 'button' : 'radio'}
            accessibilityState={selected === undefined ? { disabled } : { checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              onClose();
              onPress();
            }}
            style={[styles.option, { borderTopColor: colors.divider }]}>
            <Text variant={selected ? 'strong' : 'body'} color={disabled ? 'textDisabled' : destructive ? 'danger' : selected ? 'accentText' : 'text'}>
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </SheetPanel>
  );
}

type PanelProps = { title: string; children: ReactNode; dismissLabel?: string; onClose: () => void; action?: { label: string; onPress: () => void } };

export function SheetPanel(props: PanelProps) {
  return (
    <Modal transparent animationType="slide" onRequestClose={props.onClose}>
      <SheetFrame {...props} />
    </Modal>
  );
}

/** Armazón del panel inferior: fondo, título y botón para cerrar. Llena la ventana o la ruta en que se pone. */
export function SheetFrame({ title, children, dismissLabel = 'Cancelar', onClose, action }: PanelProps) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const large = useLargeText();
  return (
    <>
      <Pressable aria-hidden style={styles.backdrop} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: colors.surface, paddingBottom: bottom + 16 }]}>
        <View style={!large && styles.header}>
          <Text variant="strong" accessibilityRole="header" style={[styles.title, !large && styles.fill]}>
            {title}
          </Text>
          {action && (
            <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.action}>
              <Text variant="strong" color="accentText">
                {action.label}
              </Text>
            </Pressable>
          )}
        </View>
        {children}
        <Pressable accessibilityRole="button" onPress={onClose} style={[styles.dismiss, { backgroundColor: colors.surfaceRaised }]}>
          <Text variant="strong">{dismissLabel}</Text>
        </Pressable>
      </View>
    </>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fill: { flex: 1 },
  title: { fontSize: 18 },
  action: { minHeight: 48, justifyContent: 'center' },
  options: { flexGrow: 0 },
  option: { minHeight: 52, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth },
  dismiss: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
