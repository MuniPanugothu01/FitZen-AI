const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blockDir = (relative) => new RegExp(`^${escape(path.resolve(__dirname, relative))}[\\\\/].*$`);
const existing = config.resolver.blockList;

// The backend services are Node-only, and the contracts package's own
// node_modules must not shadow the app's copies (EAS installs only the root).
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  blockDir('backend'),
  blockDir('infrastructure'),
  blockDir('packages/contracts/node_modules'),
  blockDir('packages/contracts/test'),
];

module.exports = withNativeWind(config, { input: './global.css' });
