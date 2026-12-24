const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

/**
 * Limita la copia de seguridad de Android a la base de datos (`files/SQLite`). Lo demás, como las
 * notificaciones programadas, se regenera al arrancar.
 *
 * iOS no necesita nada: la base de datos está en `Documents`, que siempre entra en la copia.
 */
const INCLUDE = '<include domain="file" path="SQLite/" />';

const files = {
  // Android 12 y posteriores.
  'data_extraction_rules.xml': `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    ${INCLUDE}
  </cloud-backup>
  <device-transfer>
    ${INCLUDE}
  </device-transfer>
</data-extraction-rules>
`,
  // Android 11 y anteriores.
  'backup_rules.xml': `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  ${INCLUDE}
</full-backup-content>
`,
};

const withRuleFiles = (config) =>
  withDangerousMod(config, [
    'android',
    async (mod) => {
      const directory = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      await fs.mkdir(directory, { recursive: true });
      await Promise.all(Object.entries(files).map(([name, contents]) => fs.writeFile(path.join(directory, name), contents)));
      return mod;
    },
  ]);

const withManifest = (config) =>
  withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$['android:allowBackup'] = 'true';
    application.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    application.$['android:fullBackupContent'] = '@xml/backup_rules';
    return mod;
  });

module.exports = (config) => withManifest(withRuleFiles(config));
