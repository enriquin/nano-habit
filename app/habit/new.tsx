import { useRouter } from 'expo-router';

import { useQuery, useRepository } from '@/data/hooks';
import { emptyDraft } from '@/ui/habitOptions';
import { HabitWizard } from '@/ui/HabitWizard';
import { useToday } from '@/ui/useToday';

export default function NewHabitScreen() {
  const router = useRouter();
  const repository = useRepository();
  const { firstWeekday } = useQuery((r) => r.settings());
  const today = useToday();

  return (
    <HabitWizard
      title="Nuevo hábito"
      heading="¿Qué hábito quieres crear?"
      submitLabel="Crear hábito"
      initial={emptyDraft}
      today={today}
      firstWeekday={firstWeekday}
      onCancel={() => router.dismissTo('/')}
      onSubmit={(draft, start) => {
        repository.createHabit(draft, start ?? today);
        router.dismissTo('/');
      }}
    />
  );
}
