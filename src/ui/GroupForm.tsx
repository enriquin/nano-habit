import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isValidGroupName, type Group, type GroupDraft } from '@/domain/groups';
import type { Habit } from '@/domain/habit';

import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { ColorPicker, IconPicker, NameInput } from './IdentityFields';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';

type Props = {
  title: string;
  submitLabel: string;
  initial: GroupDraft;
  /** Hábitos que se pueden incluir, con los que ya están en otro grupo. */
  habits: Habit[];
  groups: Group[];
  groupId: number | null;
  members: number[];
  onSubmit: (draft: GroupDraft, members: number[]) => void;
  onCancel: () => void;
  onDelete?: () => void;
};

export function GroupForm({ title, submitLabel, initial, habits, groups, groupId, members, onSubmit, onCancel, onDelete }: Props) {
  const { colors, scheme } = useTheme();
  const [draft, setDraft] = useState(initial);
  const [included, setIncluded] = useState(members);
  // Uno que ya existe se puede quedar vacío: quizá tiene todos sus hábitos archivados.
  const missing = groupId === null && included.length === 0;
  const update = (changes: Partial<GroupDraft>) => setDraft((current) => ({ ...current, ...changes }));

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={styles.header}>
          <IconButton icon="close" label="Cancelar" onPress={onCancel} />
          <Text variant="strong" accessibilityRole="header" style={styles.fill}>
            {title}
          </Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.group}>
            <Text variant="label" color="textMuted">
              Nombre
            </Text>
            <NameInput value={draft.name} placeholder="Por ejemplo, Medicamentos" onChange={(name) => update({ name })} />
          </View>
          <IconPicker icon={draft.icon} color={draft.color} onChange={(icon) => update({ icon })} />
          <ColorPicker color={draft.color} onChange={(color) => update({ color })} />
          <View style={styles.group}>
            <Text variant="label" color="textMuted">
              ¿Qué hábitos incluye?
            </Text>
            <Card style={styles.habits}>
              {habits.map(({ id, name, icon, color, groupId: current }, i) => {
                const checked = included.includes(id);
                const other = current === groupId ? undefined : groups.find((group) => group.id === current);
                const ink = inkFor(color, scheme);
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={other ? `${name}, ahora en ${other.name}` : name}
                    accessibilityState={{ checked }}
                    onPress={() => setIncluded(checked ? included.filter((item) => item !== id) : [...included, id])}
                    style={[styles.habit, i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
                    <Icon name={icon} color={ink} />
                    <View style={styles.fill}>
                      <Text variant="strong">{name}</Text>
                      {other && (
                        <Text variant="caption" color="textMuted">
                          Ahora en {other.name}
                        </Text>
                      )}
                    </View>
                    <View style={[styles.check, checked ? { backgroundColor: color, borderColor: ink } : { borderColor: colors.textDisabled }]}>
                      {checked && <Icon name="check" size={16} strokeWidth={3} color={colors.onAccent} />}
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          </View>
          {onDelete && <Button kind="plain" title="Eliminar grupo" onPress={onDelete} />}
        </ScrollView>
        <View style={styles.footer}>
          {missing && (
            <Text variant="small" color="textMuted" style={styles.hint}>
              Elige al menos un hábito
            </Text>
          )}
          <Button
            title={submitLabel}
            disabled={!isValidGroupName(draft.name) || missing}
            onPress={() => onSubmit(draft, habits.map(({ id }) => id).filter((id) => included.includes(id)))}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 20, paddingTop: 8 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 20 },
  group: { gap: 8 },
  habits: { paddingVertical: 0, gap: 0 },
  habit: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 10 },
  hint: { textAlign: 'center' },
});
