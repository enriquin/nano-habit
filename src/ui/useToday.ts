import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { addDays, atTime, toDay, type Day } from '@/domain/day';

/** Día local actual. Se actualiza a medianoche y al volver a primer plano. */
export function useToday(): Day {
  const [today, setToday] = useState(() => toDay(new Date()));

  useEffect(() => {
    const refresh = () => setToday(toDay(new Date()));
    const midnight = atTime(addDays(today, 1), '00:00').getTime();
    const timer = setTimeout(refresh, midnight - Date.now() + 500);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [today]);

  return today;
}
