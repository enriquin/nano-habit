import { useLocalSearchParams, useRouter } from 'expo-router';

import { useQuery, useRepository } from '@/data/hooks';
import { GroupForm } from '@/ui/GroupForm';
import { habitColors } from '@/ui/habitOptions';

export default function NewGroupScreen() {
  const router = useRouter();
  const repository = useRepository();
  /** Hábito con el que se empieza, si se llega desde sus opciones. */
  const first = Number(useLocalSearchParams<{ habit?: string }>().habit);
  const { habits, groups } = useQuery((r) => ({ habits: r.activeHabits(), groups: r.groups() }));
  const leave = () => (router.canGoBack() ? router.back() : router.dismissTo('/order'));

  return (
    <GroupForm
      title="Nuevo grupo"
      submitLabel="Crear grupo"
      initial={{ name: '', icon: 'pill', color: habitColors[2].hex }}
      habits={habits}
      groups={groups}
      groupId={null}
      members={habits.some(({ id }) => id === first) ? [first] : []}
      onCancel={leave}
      onSubmit={(draft, members) => {
        repository.createGroup(draft, members);
        leave();
      }}
    />
  );
}
