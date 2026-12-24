import { Observe } from 'expo-observe';

const calls: string[] = [];

jest.mock('expo-observe', () => ({
  Observe: { setConsent: jest.fn(), configure: jest.fn(), reportError: jest.fn() },
}));

const previous = jest.fn();
let handler: (error: unknown, isFatal?: boolean) => void = () => {};
const globals = globalThis as { ErrorUtils?: unknown };
globals.ErrorUtils = { getGlobalHandler: () => previous, setGlobalHandler: (next: typeof handler) => (handler = next) };

const { crashReporter, ONLY_ERRORS } =
  jest.requireActual<typeof import('@/platform/crashReporter')>('@/platform/crashReporter');

beforeEach(() => {
  calls.length = 0;
  jest.mocked(Observe.setConsent).mockImplementation(async (consent) => void calls.push(consent));
  jest.mocked(Observe.configure).mockImplementation(() => void calls.push('configure'));
});

it('al aceptar, limita el envío a errores justo después de conceder el permiso', async () => {
  await crashReporter.setConsent(true);
  expect(calls).toEqual(['configure', 'granted', 'configure']);
  expect(Observe.configure).toHaveBeenLastCalledWith(ONLY_ERRORS);
  expect(ONLY_ERRORS).toMatchObject({ sampleRate: 0, errorSampleRate: 1, networkTraces: false });
});

it('al rechazar, solo retira el permiso', async () => {
  await crashReporter.setConsent(false);
  expect(calls).toEqual(['not-granted']);
});

it('limpia los errores, los haya recogido la app o no', () => {
  const error = () => new Error('Failed query: x\nparams: Terapia');
  crashReporter.report(error());
  handler(error(), true);
  expect(jest.mocked(Observe.reportError).mock.calls[0][0]).toMatchObject({ message: 'Failed query: x\nparams: [omitidos]' });
  expect(previous).toHaveBeenCalledWith(expect.objectContaining({ message: 'Failed query: x\nparams: [omitidos]' }), true);
});
