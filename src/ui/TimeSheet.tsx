import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { SheetPanel } from './Sheet';
import { Text } from './Text';
import { useTheme } from './theme';

const MINUTE_STEP = 5;
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP);
const pad = (n: number) => String(n).padStart(2, '0');

type Props = {
  title: string;
  /** Hora local 'HH:MM'. */
  time: string;
  /** Primera y última hora que se pueden elegir. */
  hours: readonly [number, number];
  onSave: (time: string) => void;
  onClose: () => void;
};

/** Panel para elegir una hora en dos toques: la hora y los minutos, de cinco en cinco. */
export function TimeSheet({ title, time, hours: [first, last], onSave, onClose }: Props) {
  const [initialHour, initialMinute] = time.split(':').map(Number);
  const [hour, setHour] = useState(Math.min(Math.max(initialHour, first), last));
  const [minute, setMinute] = useState(initialMinute - (initialMinute % MINUTE_STEP));

  return (
    <SheetPanel title={title} onClose={onClose}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text accessibilityLiveRegion="polite" variant="title" style={styles.time}>
          {pad(hour)}:{pad(minute)}
        </Text>
        <Options
          label="Hora"
          values={Array.from({ length: last - first + 1 }, (_, i) => first + i)}
          value={hour}
          describe={(value) => `Las ${pad(value)}`}
          onChange={setHour}
        />
        <Options label="Minutos" values={MINUTES} value={minute} describe={(value) => `y ${pad(value)}`} onChange={setMinute} />
      </ScrollView>
      <Button
        title="Guardar"
        onPress={() => {
          onClose();
          onSave(`${pad(hour)}:${pad(minute)}`);
        }}
      />
    </SheetPanel>
  );
}

type OptionsProps = {
  label: string;
  values: number[];
  value: number;
  describe: (value: number) => string;
  onChange: (value: number) => void;
};

function Options({ label, values, value: current, describe, onChange }: OptionsProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.options}>
        {values.map((value) => {
          const selected = value === current;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={describe(value)}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(value)}
              style={[styles.option, { backgroundColor: selected ? colors.accent : colors.surfaceRaised }]}>
              <Text variant="strong" maxFontSizeMultiplier={1.5} color={selected ? 'onAccent' : 'text'}>
                {pad(value)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  content: { gap: 12 },
  time: { fontSize: 40, textAlign: 'center' },
  group: { gap: 6 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  // Seis por fila: las doce horas de cada aviso y los doce minutos quedan en dos filas.
  option: { flexBasis: '14%', flexGrow: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
