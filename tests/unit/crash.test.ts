import { cleanError, withoutUserData } from '@/domain/crash';

const QUERY = 'Failed query: insert into "habit" ("name") values (?)\nparams: Terapia,book';

it('quita los valores de la consulta del mensaje y de la traza, y conserva lo demás', () => {
  const error = new Error(QUERY);
  error.stack = `Error: ${QUERY}\n    at createHabit (index.bundle:1:20)\n    at onPress (index.bundle:1:40)`;
  const clean = cleanError(error) as Error;

  expect(clean).toBe(error);
  expect(clean.message).toBe('Failed query: insert into "habit" ("name") values (?)\nparams: [omitidos]');
  expect(clean.stack).not.toContain('Terapia');
  expect(clean.stack).toContain('at createHabit');
  expect(clean.stack).toContain('at onPress');
});

it('omite los valores aunque ocupen varias líneas', () => {
  expect(withoutUserData('x\nparams: uno\ndos\ntres')).toBe('x\nparams: [omitidos]');
});

it('no toca los errores sin valores', () => {
  expect(withoutUserData("Cannot read property 'id' of undefined")).toBe("Cannot read property 'id' of undefined");
});

it('de un error que no se puede modificar envía una copia limpia', () => {
  const clean = cleanError(Object.freeze(new Error(QUERY))) as Error;
  expect(clean.message).toContain('params: [omitidos]');
  expect(clean.stack).not.toContain('Terapia');
});
