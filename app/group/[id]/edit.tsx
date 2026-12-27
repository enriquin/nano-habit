import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useQuery, useRepository } from '@/data/hooks';
import { GroupForm } from '@/ui/GroupForm';
import { Sheet } from '@/ui/Sheet';

export default function EditGroupScreen() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const repository = useRepository();
  const { habits, groups } = useQuery((r) => ({ habits: r.activeHabits(), groups: r.groups() }));
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  // Se llega desde Hoy, desde el panel del grupo o desde la pantalla de ordenar.
  const leave = () => (router.canGoBack() ? router.back() : router.dismissTo('/'));

  const group = groups.find((item) => item.id === id);
  if (!group) return deleted ? null : <Redirect href="/" />;

  const { name, icon, color } = group;
  const members = habits.filter(({ groupId }) => groupId === id).map((habit) => habit.id);
  return (
    <>
      <GroupForm
        title="Editar grupo"
        submitLabel="Guardar cambios"
        initial={{ name, icon, color }}
        habits={habits}
        groups={groups}
        groupId={id}
        members={members}
        onCancel={leave}
        onSubmit={(draft, included) => {
          repository.updateGroup(id, draft, included);
          leave();
        }}
        onDelete={() => setDeleting(true)}
      />
      <Sheet
        content={
          deleting
            ? {
                title: `¿Eliminar el grupo «${name}»?`,
                message: describeDeletion(members.length),
                dismissLabel: 'No eliminar',
                options: [
                  {
                    label: 'Eliminar grupo',
                    destructive: true,
                    onPress: () => {
                      setDeleted(true);
                      leave();
                      repository.deleteGroup(id);
                    },
                  },
                ],
              }
            : null
        }
        onClose={() => setDeleting(false)}
      />
    </>
  );
}

function describeDeletion(count: number): string {
  if (count === 0) return 'No tiene ningún hábito.';
  if (count === 1) return 'Su hábito y sus marcas se conservan: quedará suelto.';
  return `Sus ${count} hábitos y sus marcas se conservan: quedarán sueltos.`;
}
