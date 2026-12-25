import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { orderedWeekdays, weekdayLetters, weekdayNames, type Weekday } from '@/domain/day';
import {
  describeSchedule,
  isPeriodic,
  isValidName,
  isValidSchedule,
  MAX_NAME_LENGTH,
  MAX_TIMES,
  type HabitDraft,
  type ScheduleType,
} from '@/domain/habit';

import { Button } from './Button';
import { Card } from './Card';
import { habitColors, suggestions } from './habitOptions';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { habitIcons } from './icons';
import { SwitchRow } from './SettingsList';
import { StepButton } from './StepButton';
import { Text } from './Text';
import { fonts, inkFor, useTheme } from './theme';
import { TimeSheet } from './TimeSheet';

type Props = {
  title: string;
  heading: string;
  submitLabel: string;
  initial: HabitDraft;
  firstWeekday: Weekday;
  onSubmit: (draft: HabitDraft) => void;
  onCancel: () => void;
  onArchive?: () => void;
};

type StepProps = { draft: HabitDraft; update: (changes: Partial<HabitDraft>) => void };

export function HabitWizard({ title, heading, submitLabel, initial, firstWeekday, onSubmit, onCancel, onArchive }: Props) {
  const { colors } = useTheme();
  const [step, setStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState(initial);
  const update = (changes: Partial<HabitDraft>) => setDraft((current) => ({ ...current, ...changes }));

  // El botón atrás de Android vuelve al primer paso antes de cerrar el wizard.
  useEffect(() => {
    if (step === 1) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={styles.header}>
          {step === 1 ? (
            <IconButton icon="close" label="Cancelar" onPress={onCancel} />
          ) : (
            <IconButton icon="back" label="Paso anterior" onPress={() => setStep(1)} />
          )}
          <Text variant="strong" style={styles.fill}>
            {title}
          </Text>
          <Text variant="small" color="textMuted">
            Paso {step} de 2
          </Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View aria-hidden style={styles.steps}>
            <View style={[styles.stepBar, { backgroundColor: colors.accent }]} />
            <View style={[styles.stepBar, { backgroundColor: step === 2 ? colors.accent : colors.track }]} />
          </View>
          {step === 1 ? (
            <IdentityStep heading={heading} draft={draft} update={update} />
          ) : (
            <ScheduleStep draft={draft} update={update} firstWeekday={firstWeekday} />
          )}
          {step === 1 && onArchive && <Button kind="plain" title="Archivar hábito" onPress={onArchive} />}
        </ScrollView>
        <View style={styles.footer}>
          {step === 1 ? (
            <Button title="Continuar" disabled={!isValidName(draft.name)} onPress={() => setStep(2)} />
          ) : (
            <>
              <Summary draft={draft} firstWeekday={firstWeekday} />
              <Button title={submitLabel} disabled={!isValidSchedule(draft)} onPress={() => onSubmit(draft)} />
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function IdentityStep({ draft, update, heading }: StepProps & { heading: string }) {
  const { colors, scheme } = useTheme();
  const ink = inkFor(draft.color, scheme);
  return (
    <>
      <Text variant="heading">{heading}</Text>
      <View style={styles.group}>
        <Text variant="label" color="textMuted">
          Nombre
        </Text>
        <TextInput
          accessibilityLabel="Nombre"
          value={draft.name}
          onChangeText={(name) => update({ name })}
          maxLength={MAX_NAME_LENGTH}
          placeholder="Por ejemplo, Lectura"
          placeholderTextColor={colors.textMuted}
          returnKeyType="done"
          style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
        />
        <View style={styles.wrap}>
          {suggestions.map(({ name, icon }) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`Usar ${name}`}
              onPress={() => update({ name, icon })}
              style={[styles.chip, { borderColor: colors.border }]}>
              <Text style={styles.chipLabel}>{name}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <Text variant="label" color="textMuted">
          Icono
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Icono" style={styles.wrap}>
          {Object.entries(habitIcons).map(([key, { label }]) => {
            const selected = key === draft.icon;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: selected }}
                onPress={() => update({ icon: key })}
                style={[styles.icon, { backgroundColor: colors.surface, borderColor: selected ? ink : 'transparent' }]}>
                <Icon name={key} color={selected ? ink : colors.textSoft} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.group}>
        <Text variant="label" color="textMuted">
          Color
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Color" style={styles.colors}>
          {habitColors.map(({ hex, label }) => {
            const selected = hex === draft.color;
            return (
              <Pressable
                key={hex}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: selected }}
                onPress={() => update({ color: hex })}
                style={[styles.ring, { borderColor: selected ? colors.text : 'transparent' }]}>
                <View style={[styles.color, { backgroundColor: hex }]} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </>
  );
}

const scheduleOptions: { type: ScheduleType; title: string; detail: string }[] = [
  { type: 'daily', title: 'Diario', detail: 'Todos los días. La racha cuenta días' },
  { type: 'days', title: 'Días concretos', detail: 'Solo cuentan los días que elijas' },
  { type: 'weekly', title: 'Semanal', detail: 'Mínimo por semana. La racha cuenta semanas' },
  { type: 'monthly', title: 'Mensual', detail: 'Mínimo al mes. La racha cuenta meses' },
];

const DEFAULT_REMINDER_TIME = '09:00';

/** Cuándo suena el aviso propio, según la frecuencia. */
const reminderDetail: Record<ScheduleType, string> = {
  daily: 'Un aviso con sonido cada día, a la hora que elijas',
  days: 'Un aviso con sonido esos días, a la hora que elijas',
  weekly: 'Un aviso con sonido el último día de la semana, si no llegas al mínimo',
  monthly: 'Un aviso con sonido el último día del mes, si no llegas al mínimo',
};

function ScheduleStep({ draft, update, firstWeekday }: StepProps & { firstWeekday: Weekday }) {
  const [editingTime, setEditingTime] = useState(false);
  const { colors } = useTheme();
  const { scheduleType, scheduleDays, timesPerPeriod, reminderTime } = draft;
  return (
    <>
      <Text variant="heading">¿Con qué frecuencia?</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Frecuencia" style={styles.group}>
        {scheduleOptions.map(({ type, title, detail }) => {
          const selected = type === scheduleType;
          return (
            <Pressable
              key={type}
              accessibilityRole="radio"
              accessibilityLabel={`${title}. ${detail}`}
              accessibilityState={{ checked: selected }}
              onPress={() =>
                update({
                  scheduleType: type,
                  // Un mínimo mensual alto no cabe en una semana.
                  ...(isPeriodic(type) && { timesPerPeriod: Math.min(timesPerPeriod, MAX_TIMES[type]) }),
                })
              }
              style={[styles.option, { backgroundColor: colors.surface, borderColor: selected ? colors.accentText : 'transparent' }]}>
              <View
                style={[styles.dot, selected ? { borderWidth: 6, borderColor: colors.accentText } : { borderColor: colors.textDisabled }]}
              />
              <View style={styles.fill}>
                <Text variant="strong">{title}</Text>
                <Text variant="small" color="textMuted">
                  {detail}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {scheduleType === 'days' && (
        <View style={styles.group}>
          <Text variant="label" color="textMuted">
            Días
          </Text>
          <View style={styles.days}>
            {orderedWeekdays(firstWeekday).map((day) => {
              const selected = scheduleDays.includes(day);
              return (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={weekdayNames[day]}
                  accessibilityState={{ checked: selected }}
                  onPress={() =>
                    update({ scheduleDays: selected ? scheduleDays.filter((d) => d !== day) : [...scheduleDays, day] })
                  }
                  style={[styles.day, { backgroundColor: selected ? colors.accent : colors.surfaceRaised }]}>
                  <Text variant="strong" color={selected ? 'onAccent' : 'text'}>
                    {weekdayLetters[day]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {isPeriodic(scheduleType) && (
        <View style={styles.times}>
          <Text variant="label" color="textMuted" style={styles.fill}>
            {scheduleType === 'weekly' ? 'Mínimo de veces por semana' : 'Mínimo de veces al mes'}
          </Text>
          <StepButton
            label="Menos veces"
            symbol="−"
            disabled={timesPerPeriod <= 1}
            onPress={() => update({ timesPerPeriod: timesPerPeriod - 1 })}
          />
          <Text variant="figure" accessibilityLiveRegion="polite" style={styles.timesValue}>
            {timesPerPeriod}
          </Text>
          <StepButton
            label="Más veces"
            symbol="+"
            disabled={timesPerPeriod >= MAX_TIMES[scheduleType]}
            onPress={() => update({ timesPerPeriod: timesPerPeriod + 1 })}
          />
        </View>
      )}
      <View style={[styles.reminder, { backgroundColor: colors.surface }]}>
        <SwitchRow
          label="Recordatorio"
          detail={reminderDetail[scheduleType]}
          value={reminderTime !== null}
          onChange={(on) => update({ reminderTime: on ? DEFAULT_REMINDER_TIME : null })}
          time={reminderTime ?? undefined}
          onPressTime={() => setEditingTime(true)}
        />
      </View>
      {editingTime && reminderTime !== null && (
        <TimeSheet
          title="Hora del recordatorio"
          time={reminderTime}
          hours={[0, 23]}
          onSave={(time) => update({ reminderTime: time })}
          onClose={() => setEditingTime(false)}
        />
      )}
    </>
  );
}

function Summary({ draft, firstWeekday }: { draft: HabitDraft; firstWeekday: Weekday }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.summary}>
      <View style={[styles.summaryIcon, { backgroundColor: draft.color }]}>
        <Icon name={draft.icon} color={colors.onAccent} />
      </View>
      <View style={styles.fill}>
        <Text variant="caption" color="textMuted">
          Resumen
        </Text>
        <Text variant="strong">
          {draft.name.trim()} · {describeSchedule(draft, firstWeekday)}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 20, paddingTop: 8 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 20 },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 16 },
  steps: { flexDirection: 'row', gap: 6 },
  stepBar: { flex: 1, height: 6, borderRadius: 3 },
  group: { gap: 8 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 4, fontFamily: fonts.medium, fontSize: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center' },
  chipLabel: { fontSize: 14 },
  icon: { flexBasis: '14%', flexGrow: 1, height: 52, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', justifyContent: 'space-between' },
  ring: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  color: { width: 40, height: 40, borderRadius: 20 },
  option: { minHeight: 64, borderRadius: 16, borderWidth: 2, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  times: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timesValue: { width: 28, textAlign: 'center', fontSize: 22 },
  reminder: { borderRadius: 16, overflow: 'hidden' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
