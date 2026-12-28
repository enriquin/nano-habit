const { withAndroidManifest, withAndroidStyles, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

/**
 * Ventana de Android con el panel de un grupo, que se abre desde el widget por encima del inicio. Monta el
 * componente `GroupWindow` de `src/platform/widget/register.android.ts`.
 *
 * Tiene su propia tarea: en la de la app, al abrirla saldría también la app por detrás.
 */
const activity = {
  $: {
    'android:name': '.GroupWindowActivity',
    // Solo la abre el widget, que es de la propia app.
    'android:exported': 'false',
    'android:theme': '@style/Theme.App.GroupWindow',
    'android:taskAffinity': '.grupo',
    'android:launchMode': 'singleTask',
    'android:excludeFromRecents': 'true',
    'android:noHistory': 'true',
    'android:configChanges': 'keyboard|keyboardHidden|orientation|screenSize|screenLayout|smallestScreenSize|uiMode|fontScale|density',
  },
  'intent-filter': [
    {
      action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
      category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
      // Un esquema propio: el de la app abriría la pantalla principal.
      data: [{ $: { 'android:scheme': 'nanohabit-grupo' } }],
    },
  ],
};

const source = (packageName) => `package ${packageName}

import android.content.Intent
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.ReactApplication
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class GroupWindowActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Si el tema del móvil cambió con la app en segundo plano, React Native aún no lo sabe.
    (application as ReactApplication).reactHost?.onConfigurationChanged(this)
    // Las pantallas nativas no admiten que Android las restaure.
    super.onCreate(null)
  }

  override fun getMainComponentName(): String = "GroupWindow"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    object : DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled) {
      override fun getLaunchOptions(): Bundle = Bundle().apply { putString("group", intent?.data?.host) }
    }

  // Si aún estaba abierta con otro grupo, se vuelve a montar con el nuevo.
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    recreate()
  }
}
`;

const withActivity = (config) =>
  withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const others = (application.activity ?? []).filter(({ $ }) => $['android:name'] !== activity.$['android:name']);
    application.activity = [...others, activity];
    return mod;
  });

const withTheme = (config) =>
  withAndroidStyles(config, (mod) => {
    const { resources } = mod.modResults;
    const name = 'Theme.App.GroupWindow';
    resources.style = [
      ...(resources.style ?? []).filter(({ $ }) => $.name !== name),
      {
        $: { name, parent: 'AppTheme' },
        item: [
          { $: { name: 'android:windowIsTranslucent' }, _: 'true' },
          { $: { name: 'android:windowBackground' }, _: '@android:color/transparent' },
          { $: { name: 'android:windowAnimationStyle' }, _: '@android:style/Animation.Dialog' },
        ],
      },
    ];
    return mod;
  });

const withSource = (config) =>
  withDangerousMod(config, [
    'android',
    async (mod) => {
      const packageName = AndroidConfig.Package.getPackage(config);
      const directory = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/java', ...packageName.split('.'));
      await fs.mkdir(directory, { recursive: true });
      await fs.writeFile(path.join(directory, 'GroupWindowActivity.kt'), source(packageName));
      return mod;
    },
  ]);

module.exports = (config) => withSource(withTheme(withActivity(config)));
