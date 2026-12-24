import { sql } from 'drizzle-orm';

import type { Day, Weekday } from '../domain/day';

/**
 * Racha actual y mejor racha de cada hábito, como problema de *gaps and islands*.
 *
 * 1. `slots`: los huecos que el hábito debía llenar (días previstos, o semanas si es semanal)
 *    desde su primera marca, con `done`. Hoy y la semana en curso solo entran si están hechos.
 * 2. `islands`: en una serie seguida de huecos hechos, el número de hueco menos el número de
 *    hecho es constante, así que esa resta identifica la serie.
 * 3. La racha actual es la serie que llega hasta el último hueco.
 *
 * La definición de referencia está en `domain/streaks`.
 */
export const streaksQuery = (today: Day, firstWeekday: Weekday) => sql`
  WITH RECURSIVE
  bounds AS (
    SELECT habit_id, min(day) AS first_day FROM entry WHERE day <= ${today} GROUP BY habit_id
  ),
  calendar(day) AS (
    SELECT min(first_day) FROM bounds HAVING min(first_day) IS NOT NULL
    UNION ALL
    SELECT date(day, '+1 day') FROM calendar WHERE day < ${today}
  ),
  weeks AS (
    SELECT day, date(day, '-' || ((strftime('%w', day) - ${firstWeekday} + 7) % 7) || ' days') AS week FROM calendar
  ),
  this_week AS (SELECT week FROM weeks WHERE day = ${today}),
  slots AS (
    SELECT h.id AS habit_id, c.day AS slot, e.day IS NOT NULL AS done
    FROM habit h
    JOIN bounds b ON b.habit_id = h.id
    JOIN calendar c ON c.day >= b.first_day
    LEFT JOIN entry e ON e.habit_id = h.id AND e.day = c.day
    WHERE (h.schedule_type = 'daily' OR (h.schedule_type = 'days' AND instr(h.schedule_days, strftime('%w', c.day)) > 0))
      AND (e.day IS NOT NULL OR c.day < ${today})
    UNION ALL
    SELECT h.id, w.week, count(e.day) >= h.times_per_week AS done
    FROM habit h
    JOIN bounds b ON b.habit_id = h.id
    JOIN weeks w ON w.day >= b.first_day
    LEFT JOIN entry e ON e.habit_id = h.id AND e.day = w.day
    WHERE h.schedule_type = 'weekly'
    GROUP BY h.id, w.week
    HAVING done OR w.week < (SELECT week FROM this_week)
  ),
  numbered AS (
    SELECT habit_id, done, ROW_NUMBER() OVER (PARTITION BY habit_id ORDER BY slot) AS n FROM slots
  ),
  islands AS (
    SELECT habit_id, n, n - ROW_NUMBER() OVER (PARTITION BY habit_id ORDER BY n) AS island FROM numbered WHERE done
  ),
  runs AS (
    SELECT habit_id, count(*) AS length, max(n) AS last FROM islands GROUP BY habit_id, island
  ),
  ends AS (SELECT habit_id, max(n) AS last FROM numbered GROUP BY habit_id)
  SELECT
    runs.habit_id AS "habitId",
    max(CASE WHEN runs.last = ends.last THEN runs.length ELSE 0 END) AS "current",
    max(runs.length) AS "best"
  FROM runs JOIN ends ON ends.habit_id = runs.habit_id
  GROUP BY runs.habit_id
`;
