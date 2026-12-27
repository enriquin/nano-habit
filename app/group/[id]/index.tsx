import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { describeDay, firstEditableDay, formatShortDay, isValidDay, type Day } from '@/domain/day';
import { describeSchedule, isMarked, progressOn, type Habit } from '@/domain/habit';
import { markFeedback } from '@/platform/haptics';
import { Button } from '@/ui/Button';
import { dayStatus } from '@/ui/dayStatus';
import { Icon } from '@/ui/Icon';
import { SheetFrame } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { inkFor, useTheme } from '@/ui/theme';
import { useLargeText } from '@/ui/useLargeText';
import { useToday } from '@/ui/useToday';

/** Panel con los hábitos de un grupo para marcarlos en un día. Es una ruta para que siga ahí al volver de editar. */
export default function GroupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; day?: string }>();
  const id = Number(params.id);
  const repository = useRepository();
  const today = useToday();
  const { colors } = useTheme();
  const { group, habits, marks, firstWeekday } = useQuery((r) => ({
    group: r.groups().find((item) => item.id === id),
    habits: r.activeHabits().filter(({ groupId }) => groupId === id),
    marks: r.marks(),
    firstWeekday: r.settings().firstWeekday,
  }));
  /** Lo marcado de golpe, mientras se pueda deshacer. */
  const [undo, setUndo] = useState<{ day: Day; ids: number[] } | null>(null);
  // Si se abrió en «hoy», a medianoche pasa al día nuevo, igual que la pantalla de Hoy.
  const [openedOn] = useState(today);

  // Al eliminar el grupo o archivar su último hábito ya no hay nada que enseñar.
  const gone = !group || habits.length === 0;
  useEffect(() => {
    if (gone) router.dismissTo('/');
  }, [gone, router]);
  if (gone) return null;

  const asked = params.day === openedOn ? today : params.day;
  const day = asked && isValidDay(asked) && asked <= today && asked >= firstEditableDay(today) ? asked : today;
  const { done, total, pending } = progressOn(habits, marks, day, firstWeekday);
  const rows = habits.map((habit) => {
    const marked = isMarked(marks, habit.id, day);
    return { habit, marked, status: dayStatus(habit, day, today, marked) };
  });
  const available = rows.filter(({ status }) => !status.disabled);
  const unavailable = rows.filter(({ status }) => status.disabled);

  const close = () => router.dismissTo('/');
  const edit = (habit: Habit) => router.push({ pathname: '/habit/[id]', params: { id: habit.id } });

  /** Solo toca los que no estén ya como se pide. */
  function setAll(ids: number[], marked: boolean) {
    for (const habitId of ids) if (isMarked(marks, habitId, day) !== marked) repository.toggleMark(habitId, day);
    setUndo(marked ? { day, ids } : null);
    markFeedback(marked);
  }

  return (
    <SheetFrame
      title={group.name}
      action={{ label: 'Editar grupo', onPress: () => router.push({ pathname: '/group/[id]/edit', params: { id } }) }}
      dismissLabel="Cerrar"
      onClose={close}>
      <View style={styles.status}>
        <Text variant="small" color="textMuted" accessibilityLiveRegion="polite" style={styles.subtitle}>
          <Text variant={day === today ? 'small' : 'label'} color={day === today ? 'textMuted' : 'accentText'}>
            {`${describeDay(day, today)} · ${formatShortDay(day)}`}
          </Text>
          {` — ${describeProgress(done, total, available.length > 0)}`}
        </Text>
        {/* Lejos del botón de marcar: en su sitio, un doble toque marcaría y desharía. */}
        {undo?.day === day && (
          <Pressable accessibilityRole="button" onPress={() => setAll(undo.ids, false)} style={styles.undo}>
            <Text variant="strong" color="accentText">
              Deshacer
            </Text>
          </Pressable>
        )}
      </View>
      <ScrollView style={styles.scroll}>
        {available.map(({ habit, marked, status }) => (
          <MemberRow
            key={habit.id}
            habit={habit}
            detail={describeSchedule(habit, firstWeekday)}
            check={{
              label: status.label,
              marked,
              onToggle: () => {
                setUndo(null);
                markFeedback(repository.toggleMark(habit.id, day));
              },
            }}
            onEdit={() => edit(habit)}
          />
        ))}
        {unavailable.length > 0 && (
          <Text variant="caption" color="textMuted" style={[styles.divider, styles.unavailable, { borderTopColor: colors.divider }]}>
            No tocan este día
          </Text>
        )}
        {unavailable.map(({ habit }) => (
          <MemberRow key={habit.id} habit={habit} detail={describeSchedule(habit, firstWeekday)} onEdit={() => edit(habit)} />
        ))}
      </ScrollView>
      {/* No se quita al ir marcando: el panel encogería y el siguiente toque caería en otro hábito. */}
      {available.length > 1 && (
        <Button
          kind="secondary"
          title={describePending(pending.length)}
          disabled={pending.length === 0}
          onPress={() => setAll(pending.map((habit) => habit.id), true)}
        />
      )}
    </SheetFrame>
  );
}

function describeProgress(done: number, total: number, available: boolean): string {
  if (total === 0) return available ? 'Nada previsto, pero puedes marcarlos' : 'No toca ninguno';
  return `${done} de ${total}${done === total ? ' · Completo' : ''}`;
}

function describePending(count: number): string {
  if (count === 0) return 'Nada pendiente';
  return count === 1 ? 'Marcar el que falta' : `Marcar los ${count} que faltan`;
}

type RowProps = {
  habit: Habit;
  detail: string;
  /** Falta si ese día no se puede marcar. */
  check?: { label: string; marked: boolean; onToggle: () => void };
  onEdit: () => void;
};

function MemberRow({ habit, detail, check, onEdit }: RowProps) {
  const { colors, scheme } = useTheme();
  const ink = inkFor(habit.color, scheme);
  // Con letra grande, el sitio del icono es para el nombre.
  const large = useLargeText();
  const content = (
    <>
      {!large && (
        <View style={styles.icon}>
          {check && <View style={[styles.tint, { backgroundColor: ink }]} />}
          <Icon name={habit.icon} color={check ? ink : colors.textDisabled} />
        </View>
      )}
      <View style={styles.texts}>
        <Text variant="strong" color={check ? 'text' : 'textDisabled'}>
          {habit.name}
        </Text>
        <Text variant="caption" color={check ? 'textMuted' : 'textDisabled'}>
          {detail}
        </Text>
      </View>
    </>
  );
  return (
    <View style={[styles.row, styles.divider, { borderTopColor: colors.divider }]}>
      {check ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={check.label}
          accessibilityState={{ checked: check.marked }}
          onPress={check.onToggle}
          style={({ pressed }) => [styles.member, pressed && styles.pressed]}>
          {content}
          <View style={[styles.check, check.marked ? { backgroundColor: habit.color, borderColor: ink } : { borderColor: colors.textDisabled }]}>
            {check.marked && <Icon name="check" size={16} strokeWidth={3} color={colors.onAccent} />}
          </View>
        </Pressable>
      ) : (
        <View accessible style={styles.member}>
          {content}
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Editar ${habit.name}`}
        onPress={onEdit}
        style={[styles.edit, { borderLeftColor: colors.divider }]}>
        <Icon name="pencil" size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  status: { minHeight: 44, marginTop: -12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  subtitle: { flex: 1 },
  undo: { minHeight: 44, justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  divider: { borderTopWidth: 1 },
  unavailable: { paddingTop: 14, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  member: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingRight: 12 },
  pressed: { opacity: 0.6 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tint: { position: 'absolute', inset: 0, opacity: 0.14 },
  texts: { flex: 1, gap: 2 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  edit: { width: 48, height: 48, borderLeftWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
