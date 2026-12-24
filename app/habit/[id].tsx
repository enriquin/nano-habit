import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { useQuery, useRepository } from '@/data/hooks';
import { HabitWizard } from '@/ui/HabitWizard';
import { useToday } from '@/ui/useToday';

export default function EditHabitScreen() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const repository = useRepository();
  const habit = useQuery((r) => r.habit(id));
  const { firstWeekday } = useQuery((r) => r.settings());
  const today = useToday();

  if (!habit) return <Redirect href="/" />;

  const { name, icon, color, scheduleType, scheduleDays, timesPerPeriod, reminderTime } = habit;
  return (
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
      onArchive={() => {
        repository.archiveHabit(id, today);
        router.dismissTo('/');
      }}
    />
  );
}
