const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// packages/contracts lives outside app/, and this repo has no workspace root,
// so Metro must watch it or contract edits stay stale in the running bundle.
config.watchFolders = [
  ...(config.watchFolders ?? []),
  path.resolve(__dirname, '../packages/contracts'),
];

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
