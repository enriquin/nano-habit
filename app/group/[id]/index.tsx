import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';

import { GroupPanel } from '@/ui/GroupPanel';

/** El panel de un grupo es una ruta para que siga ahí al volver de editar. */
export default function GroupScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  return (
    <GroupPanel
      groupId={Number(id)}
      day={day}
      focused={focused}
      onClose={() => router.dismissTo('/')}
      onEditGroup={() => router.push({ pathname: '/group/[id]/edit', params: { id } })}
      onEditHabit={(habitId) => router.push({ pathname: '/habit/[id]', params: { id: habitId } })}
    />
  );
}
