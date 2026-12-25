import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useQuery, useRepository } from '@/data/hooks';
import { HabitWizard } from '@/ui/HabitWizard';
import { Sheet } from '@/ui/Sheet';
import { useToday } from '@/ui/useToday';

export default function EditHabitScreen() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const repository = useRepository();
  const habit = useQuery((r) => r.habit(id));
  const { firstWeekday } = useQuery((r) => r.settings());
  const today = useToday();
  const [archiving, setArchiving] = useState(false);

  if (!habit) return <Redirect href="/" />;

  const { name, icon, color, scheduleType, scheduleDays, timesPerPeriod, reminderTime } = habit;
  return (
    <>
      <HabitWizard
        title="Editar hábito"
        heading="¿Qué quieres cambiar?"
        submitLabel="Guardar cambios"
        initial={{ name, icon, color, scheduleType, scheduleDays, timesPerPeriod, reminderTime }}
        firstWeekday={firstWeekday}
        onCancel={() => router.dismissTo('/')}
        onSubmit={(draft) => {
          repository.updateHabit(id, draft);
          router.dismissTo('/');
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
                      router.dismissTo('/');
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
