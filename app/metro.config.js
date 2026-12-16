const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const blockDir = (relative) => new RegExp(`^${escape(path.resolve(__dirname, relative))}[\\\\/].*$`);
const existing = config.resolver.blockList;

// Backend services are Node-only and must stay outside the client bundle.
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  blockDir('../backend'),
  blockDir('../infrastructure'),
];

module.exports = withNativeWind(config, { input: './global.css' });
