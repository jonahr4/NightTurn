// One codebase, two outputs.
//  - iOS: the app.
//  - Web: a small public site (landing, privacy, support). Every app screen and
//    layout is swapped for a stand-in, so no app or database code is published.
//  - Web with MARGINALIA_APP_PREVIEW=1: the real app in a browser, for checking
//    screens on a machine without a simulator (scripts/preview.mjs). Never deploy it.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const preview = process.env.MARGINALIA_APP_PREVIEW === '1';

// expo-sqlite on the web loads a WebAssembly build of SQLite.
if (preview) config.resolver.assetExts.push('wasm');

const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const next = resolve ?? context.resolveRequest;
  if (platform === 'web' && !preview && moduleName.startsWith('@/screens/')) {
    const standIn = moduleName.endsWith('Layout') ? 'SiteLayout' : 'SiteScreen';
    return next(context, path.join(__dirname, 'web', standIn), platform);
  }
  return next(context, moduleName, platform);
};

module.exports = config;
