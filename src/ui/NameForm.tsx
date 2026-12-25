import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MAX_USER_NAME_LENGTH } from '@/domain/settings';

import { Button } from './Button';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { fonts, useTheme } from './theme';

type Props = {
  initial?: string;
  submitLabel: string;
  onSubmit: (name: string) => void;
  /** Con `onCancel` se está editando; sin él es la bienvenida, que ofrece seguir sin nombre. */
  onCancel?: () => void;
};

/** Pregunta el nombre para el saludo de Hoy, al estrenar la app y desde Ajustes. */
export function NameForm({ initial = '', submitLabel, onSubmit, onCancel }: Props) {
  const { colors } = useTheme();
  const [name, setName] = useState(initial);
  const trimmed = name.trim();
  // Al editar se puede dejar vacío para quitar el nombre.
  const ready = trimmed.length > 0 || onCancel !== undefined;

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        {onCancel && (
          <View style={styles.header}>
            <IconButton icon="close" label="Cancelar" onPress={onCancel} />
          </View>
        )}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text variant="heading">¿Cómo te llamas?</Text>
          <Text color="textMuted">Es solo para saludarte y no se envía a nadie.</Text>
          <TextInput
            accessibilityLabel="Tu nombre"
            value={name}
            onChangeText={setName}
            onSubmitEditing={() => ready && onSubmit(trimmed)}
            maxLength={MAX_USER_NAME_LENGTH}
            placeholder="Por ejemplo, Fernando"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="words"
            autoComplete="given-name"
            autoCorrect={false}
            returnKeyType="done"
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          />
          <Text variant="caption" color="textMuted" style={styles.count}>
            {name.length} de {MAX_USER_NAME_LENGTH}
          </Text>
        </ScrollView>
        <View style={styles.footer}>
          <Button title={submitLabel} disabled={!ready} onPress={() => onSubmit(trimmed)} />
          {!onCancel && <Button kind="secondary" title="Seguir sin nombre" onPress={() => onSubmit('')} />}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingLeft: 8, paddingTop: 8 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 24, gap: 12 },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 8 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 4, fontFamily: fonts.medium, fontSize: 16 },
  count: { textAlign: 'right' },
});
