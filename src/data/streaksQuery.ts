import { sql } from 'drizzle-orm';

import type { Day, Weekday } from '../domain/day';

/**
 * Racha actual y mejor racha de cada hábito, como problema de *gaps and islands*.
 *
 * 1. `slots`: los huecos que el hábito debía llenar (días previstos, o semanas o meses si es
 *    periódico) desde su primera marca, con `done`. Hoy, la semana y el mes en curso, y lo que
 *    coincide con una pausa o es posterior a su fin, solo entran si están hechos.
 * 2. `islands`: en una serie seguida de huecos hechos, el número de hueco menos el número de
 *    hecho es constante, así que esa resta identifica la serie.
 * 3. La racha actual es la serie que llega hasta el último hueco.
 *
 * Un día recuperado cuenta como hecho, aunque la marca esté en otro, salvo que ese otro haya pasado a tocar.
 *
 * La definición de referencia está en `domain/streaks`.
 */
export const streaksQuery = (today: Day, firstWeekday: Weekday) => sql`
  WITH RECURSIVE
  bounds AS (
    SELECT habit_id, min(coalesce(covers, day)) AS first_day FROM entry WHERE day <= ${today} GROUP BY habit_id
  ),
  calendar(day) AS (
    SELECT min(first_day) FROM bounds HAVING min(first_day) IS NOT NULL
    UNION ALL
    SELECT date(day, '+1 day') FROM calendar WHERE day < ${today}
  ),
  periods AS (
    SELECT 'weekly' AS type, day, date(day, '-' || ((strftime('%w', day) - ${firstWeekday} + 7) % 7) || ' days') AS start
    FROM calendar
    UNION ALL
    SELECT 'monthly', day, date(day, 'start of month') FROM calendar
  ),
  pause AS (
    SELECT h.id AS habit_id, json_extract(p.value, '$.from') AS first_day, json_extract(p.value, '$.to') AS end_day
    FROM habit h, json_each(h.pauses) p
    -- Desde que termina, como si estuviera archivado.
    UNION ALL
    SELECT id, date(ends_on, '+1 day'), '9999-12-31' FROM habit WHERE ends_on IS NOT NULL
  ),
  recovered AS (
    SELECT DISTINCT e.habit_id, e.covers AS day
    FROM entry e JOIN habit h ON h.id = e.habit_id
    WHERE e.covers IS NOT NULL AND e.day <= ${today}
      AND h.schedule_type = 'days' AND instr(h.schedule_days, strftime('%w', e.day)) = 0
  ),
  slots AS (
    SELECT h.id AS habit_id, c.day AS slot, coalesce(e.day, r.day) IS NOT NULL AS done
    FROM habit h
    JOIN bounds b ON b.habit_id = h.id
    JOIN calendar c ON c.day >= b.first_day
    LEFT JOIN entry e ON e.habit_id = h.id AND e.day = c.day
    LEFT JOIN recovered r ON r.habit_id = h.id AND r.day = c.day
    WHERE (h.schedule_type = 'daily' OR (h.schedule_type = 'days' AND instr(h.schedule_days, strftime('%w', c.day)) > 0))
      AND (coalesce(e.day, r.day) IS NOT NULL OR (c.day < ${today} AND NOT EXISTS (
        SELECT 1 FROM pause x WHERE x.habit_id = h.id AND c.day >= x.first_day AND c.day < x.end_day
      )))
    UNION ALL
    SELECT habit_id, slot, done FROM (
      SELECT h.id AS habit_id, p.start AS slot, count(e.day) >= h.times_per_period AS done, max(p.day) AS last_day
      FROM habit h
      JOIN bounds b ON b.habit_id = h.id
      JOIN periods p ON p.type = h.schedule_type AND p.day >= b.first_day
      LEFT JOIN entry e ON e.habit_id = h.id AND e.day = p.day
      GROUP BY h.id, p.start
    ) q
    -- El periodo en curso es el único que contiene el día de hoy.
    WHERE done OR (last_day < ${today} AND NOT EXISTS (
      SELECT 1 FROM pause x WHERE x.habit_id = q.habit_id AND x.first_day <= q.last_day AND x.end_day > q.slot
    ))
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
