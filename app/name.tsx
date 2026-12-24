import { useRouter } from 'expo-router';

import { useRepository } from '@/data/hooks';
import { NameForm } from '@/ui/NameForm';

export default function NameScreen() {
  const router = useRouter();
  const repository = useRepository();
  const close = () => router.dismissTo('/settings');
  return (
    <NameForm
      initial={repository.settings().userName ?? ''}
      submitLabel="Guardar"
      onCancel={close}
      onSubmit={(userName) => {
        repository.updateSettings({ userName });
        close();
      }}
    />
  );
}
