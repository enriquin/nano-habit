import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { weekdayNames, weekdayOf, type Day, type Weekday } from '@/domain/day';
import type { Group, Slot } from '@/domain/groups';
import type { Habit, Marks } from '@/domain/habit';

import { dayStatus, type DayStatus } from './dayStatus';
import { groupStatus, type GroupStatus } from './groupStatus';
import { Icon } from './Icon';
import { MarkFill } from './MarkFill';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';

type Props = {
  slots: Slot[];
  marks: Marks;
  day: Day;
  today: Day;
  firstWeekday: Weekday;
  onToggle: (habit: Habit) => void;
  onEdit: (habit: Habit) => void;
  onOpenGroup: (group: Group) => void;
  onEditGroup: (group: Group) => void;
};

/** Un icono grande por hábito o grupo para marcar el día que se está viendo. */
export function HabitGrid({ slots, marks, day, today, firstWeekday, onToggle, onEdit, onOpenGroup, onEditGroup }: Props) {
  // Con letra grande o en un móvil estrecho, palabras como «Medicamentos» no caben en tres columnas.
  const { width, fontScale } = useWindowDimensions();
  const columns = width < 360 || fontScale >= 1.15 ? 2 : 3;
  const rows = Array.from({ length: Math.ceil(slots.length / columns) }, (_, i) => slots.slice(i * columns, (i + 1) * columns));
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={keyOf(row[0])} style={styles.row}>
          {row.map((slot) =>
            slot.kind === 'habit' ? (
              <HabitTile
                key={keyOf(slot)}
                habit={slot.habit}
                status={dayStatus(slot.habit, day, today, marks, firstWeekday)}
                onToggle={() => onToggle(slot.habit)}
                onEdit={() => onEdit(slot.habit)}
              />
            ) : (
              <GroupTile
                key={keyOf(slot)}
                group={slot.group}
                status={groupStatus(slot.group, slot.habits, marks, day, today, firstWeekday)}
                onOpen={() => onOpenGroup(slot.group)}
                onEdit={() => onEditGroup(slot.group)}
              />
            ),
          )}
          {/* Huecos para que los de la última fila no se estiren. */}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={i} style={styles.tile} />
          ))}
        </View>
      ))}
    </View>
  );
}

const keyOf = (slot: Slot) => (slot.kind === 'habit' ? `habit-${slot.habit.id}` : `group-${slot.group.id}`);

type TileProps = { habit: Habit; status: DayStatus; onToggle: () => void; onEdit: () => void };

function HabitTile({ habit, status, onToggle, onEdit }: TileProps) {
  const { colors, scheme } = useTheme();
  const { marked, excused, recovered, recovers, disabled, label } = status;
  const ink = inkFor(habit.color, scheme);
  return (
    // No usa `disabled`: aunque ese día no se pueda marcar, la pulsación larga tiene que abrir el hábito.
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityHint="Mantén pulsado para editarlo o archivarlo"
      accessibilityState={{ checked: marked, disabled }}
      accessibilityActions={[{ name: 'edit', label: 'Editar hábito' }]}
      onAccessibilityAction={({ nativeEvent }) => nativeEvent.actionName === 'edit' && onEdit()}
      onPress={disabled ? undefined : onToggle}
      onLongPress={onEdit}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View
        style={[
          styles.box,
          disabled && !marked && { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
          excused && !disabled && !marked && { borderWidth: 1, borderColor: colors.border },
          (recovered || recovers !== null) && { borderWidth: 1.5, borderStyle: 'solid', borderColor: ink },
        ]}>
        {!disabled && !marked && !recovers && <View style={[styles.tint, { backgroundColor: ink }]} />}
        <MarkFill color={habit.color} marked={marked} />
        <View style={!marked && !disabled && !recovers && !recovered && dimmed[scheme]}>
          <Icon name={habit.icon} size={recovers || recovered ? 42 : 50} strokeWidth={1.7} color={marked ? colors.onAccent : disabled ? colors.textDisabled : ink} />
        </View>
        {(recovers || recovered) && (
          <Text variant="label" maxFontSizeMultiplier={1.2} numberOfLines={2} style={[styles.recovery, { color: ink }]}>
            {recovers ? `Recuperar ${weekdayNames[weekdayOf(recovers)]}` : 'Recuperado'}
          </Text>
        )}
      </View>
      <TileName name={habit.name} dimmed={disabled && !marked} />
    </Pressable>
  );
}

type GroupTileProps = { group: Group; status: GroupStatus; onOpen: () => void; onEdit: () => void };

/** Asoma otra ficha por detrás: dice que hay varios hábitos sin meter miniaturas ilegibles. */
function GroupTile({ group, status, onOpen, onEdit }: GroupTileProps) {
  const { colors, scheme } = useTheme();
  const { state, optional, done, total, label } = status;
  const ink = inkFor(group.color, scheme);
  const complete = state === 'complete';
  const none = state === 'none' && !optional;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Abre sus hábitos para marcarlos. Mantén pulsado para editar el grupo"
      accessibilityActions={[{ name: 'edit', label: 'Editar grupo' }]}
      onAccessibilityAction={({ nativeEvent }) => nativeEvent.actionName === 'edit' && onEdit()}
      onPress={onOpen}
      onLongPress={onEdit}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View>
        <View style={[styles.behind, { backgroundColor: group.color }]} />
        <View
          style={[
            styles.box,
            { backgroundColor: colors.background },
            none && { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
            optional && { borderWidth: 1, borderColor: colors.border },
          ]}>
          {!none && !complete && <View style={[styles.tint, { backgroundColor: ink }]} />}
          <MarkFill color={group.color} marked={complete} />
          <View style={(state === 'empty' || optional) && dimmed[scheme]}>
            <Icon name={group.icon} size={38} strokeWidth={1.8} color={complete ? colors.onAccent : none ? colors.textDisabled : ink} />
          </View>
          <View style={styles.count}>
            {complete && <Icon name="check" size={14} strokeWidth={3} color={colors.onAccent} />}
            <Text variant="strong" maxFontSizeMultiplier={1.4} color={complete ? 'onAccent' : none ? 'textDisabled' : 'text'} style={styles.countText}>
              {none ? 'No toca' : optional ? 'Opcional' : `${done} de ${total}`}
            </Text>
          </View>
          {(state === 'empty' || state === 'partial') && (
            <View style={styles.bar}>
              <View style={[styles.tint, { backgroundColor: ink, opacity: 0.25 }]} />
              <View style={[styles.barFill, { width: `${(done / total) * 100}%`, backgroundColor: ink }]} />
            </View>
          )}
        </View>
      </View>
      <TileName name={group.name} dimmed={none} />
    </Pressable>
  );
}

function TileName({ name, dimmed }: { name: string; dimmed: boolean }) {
  return (
    <Text
      variant="label"
      color={dimmed ? 'textDisabled' : 'text'}
      numberOfLines={3}
      adjustsFontSizeToFit
      minimumFontScale={0.85}
      android_hyphenationFrequency="normal"
      style={styles.name}>
      {name}
    </Text>
  );
}

/** Atenúa el icono sin marcar. En claro hay que quitarle menos para que se siga viendo (WCAG pide 3:1). */
const dimmed = { light: { opacity: 0.85 }, dark: { opacity: 0.55 } };

const styles = StyleSheet.create({
  grid: { gap: 18 },
  row: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, gap: 8 },
  pressed: { opacity: 0.8 },
  box: { aspectRatio: 1, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Sin marcar, el color del hábito queda atenuado, en el fondo y en el icono.
  tint: { position: 'absolute', inset: 0, opacity: 0.14 },
  name: { textAlign: 'center' },
  behind: { position: 'absolute', top: -6, left: 12, right: 12, height: 40, borderRadius: 20, opacity: 0.42 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  recovery: { fontSize: 12, marginTop: 4, paddingHorizontal: 4, textAlign: 'center' },
  countText: { fontSize: 14 },
  bar: { alignSelf: 'stretch', height: 6, borderRadius: 3, marginHorizontal: 14, marginTop: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
});
