import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { SheetPanel } from './Sheet';
import { StepButton } from './StepButton';
import { Text } from './Text';

const MINUTE_STEP = 5;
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

/** Panel para elegir una hora, de cinco en cinco minutos. Al pasar del final vuelve al principio. */
export function TimeSheet({ title, time, hours: [first, last], onSave, onClose }: Props) {
  const [initialHour, initialMinute] = time.split(':').map(Number);
  const [hour, setHour] = useState(Math.min(Math.max(initialHour, first), last));
  const [minute, setMinute] = useState(initialMinute - (initialMinute % MINUTE_STEP));

  const count = last - first + 1;
  const moveHour = (step: number) => setHour(first + ((hour - first + step + count) % count));
  const moveMinute = (step: number) => setMinute((minute + step + 60) % 60);

  return (
    <SheetPanel title={title} onClose={onClose}>
      <Text accessibilityLiveRegion="polite" variant="title" style={styles.time}>
        {pad(hour)}:{pad(minute)}
      </Text>
      <Stepper label="Hora" onLess={() => moveHour(-1)} onMore={() => moveHour(1)} less="Una hora menos" more="Una hora más" />
      <Stepper
        label="Minutos"
        onLess={() => moveMinute(-MINUTE_STEP)}
        onMore={() => moveMinute(MINUTE_STEP)}
        less="Cinco minutos menos"
        more="Cinco minutos más"
      />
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

type StepperProps = { label: string; less: string; more: string; onLess: () => void; onMore: () => void };

function Stepper({ label, less, more, onLess, onMore }: StepperProps) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.fill}>{label}</Text>
      <StepButton label={less} symbol="−" onPress={onLess} />
      <StepButton label={more} symbol="+" onPress={onMore} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  time: { fontSize: 48, textAlign: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
