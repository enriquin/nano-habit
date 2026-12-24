const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push('sql');

// expo-sqlite en web (solo para desarrollo) usa WebAssembly. También necesita
// SharedArrayBuffer: las cabeceras que lo activan están en el plugin expo-router de app.json.
config.resolver.assetExts.push('wasm');

module.exports = config;
