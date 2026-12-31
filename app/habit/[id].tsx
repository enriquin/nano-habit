import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useQuery, useRepository } from '@/data/hooks';
import { isUpcoming } from '@/domain/habit';
import { HabitWizard } from '@/ui/HabitWizard';
import { Sheet } from '@/ui/Sheet';
import { useToday } from '@/ui/useToday';

export default function EditHabitScreen() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const repository = useRepository();
  const habit = useQuery((r) => r.habit(id));
  const { firstWeekday } = useQuery((r) => r.settings());
  const marks = useQuery((r) => r.marks());
  const today = useToday();
  const [archiving, setArchiving] = useState(false);

  // Se llega desde Hoy o desde el panel de un grupo.
  const leave = () => (router.canGoBack() ? router.back() : router.dismissTo('/'));

  if (!habit) return <Redirect href="/" />;

  const { name, icon, color, scheduleType, scheduleDays, timesPerPeriod, reminderTime, endsOn, recoverable } = habit;
  const started = !isUpcoming(habit, marks, today);
  return (
    <>
      <HabitWizard
        title="Editar hábito"
        heading="¿Qué quieres cambiar?"
        submitLabel="Guardar cambios"
        initial={{ name, icon, color, scheduleType, scheduleDays, timesPerPeriod, reminderTime, endsOn, recoverable }}
        initialStart={habit.createdAt}
        started={started}
        today={today}
        firstWeekday={firstWeekday}
        onCancel={leave}
        onSubmit={(draft, start) => {
          repository.updateHabit(id, draft, today, started ? undefined : (start ?? today));
          leave();
        }}
        onArchive={() => setArchiving(true)}
      />
      <Sheet
        content={
          archiving
            ? {
                title: `¿Archivar «${name}»?`,
                message: 'Dejará de salir en Hoy y de avisarte. Sus marcas se conservan, y puedes restaurarlo desde Ajustes.',
                dismissLabel: 'No archivar',
                options: [
                  {
                    label: 'Archivar',
                    destructive: true,
                    onPress: () => {
                      repository.archiveHabit(id, today);
                      leave();
                    },
                  },
                ],
              }
            : null
        }
        onClose={() => setArchiving(false)}
      />
    </>
  );
}
