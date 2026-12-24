import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type ExportedFile = { name: string; contents: string; mimeType: string; uti: string };

/** iOS no presenta una ventana mientras se está cerrando otra: el panel de opciones o el selector. */
const panelClosed = () =>
  Platform.OS === 'ios' ? new Promise<void>((resolve) => setTimeout(resolve, 500)) : Promise.resolve();

/** Abre el menú de compartir del sistema con el archivo. */
export async function shareFile({ name, contents, mimeType, uti }: ExportedFile): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(contents);
  await panelClosed();
  await Sharing.shareAsync(file.uri, { mimeType, UTI: uti, dialogTitle: 'Exportar datos' });
}

/** Contenido del archivo que elija el usuario, o `null` si cancela. */
export async function pickTextFile(): Promise<string | null> {
  // Sin filtrar por tipo: muchos gestores de Android no reconocen los .json.
  const picked = await File.pickFileAsync({ multipleFiles: false });
  if (picked.canceled) return null;
  const text = await picked.result.text();
  await panelClosed();
  return text;
}
