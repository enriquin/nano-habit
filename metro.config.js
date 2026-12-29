const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push('sql');

// expo-sqlite en web (solo para desarrollo) usa WebAssembly. También necesita
// SharedArrayBuffer: las cabeceras que lo activan están en el plugin expo-router de app.json.
config.resolver.assetExts.push('wasm');

// @expo/ui solo se usa en el widget de iPhone. expo-router lo cargaría también en Android si lo encuentra,
// y allí no está su parte nativa (`expo.autolinking` en package.json): fuera de iOS, como si no estuviera.
const { resolveRequest } = config.resolver;
config.resolver.resolveRequest = (context, name, platform) => {
  const missing = platform !== 'ios' && (name === '@expo/ui' || name.startsWith('@expo/ui/'));
  return (resolveRequest ?? context.resolveRequest)(context, missing ? `${name}/solo-ios` : name, platform);
};

module.exports = config;
