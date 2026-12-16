import { existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

if (process.env.EAS_BUILD_PLATFORM !== 'android') {
  process.exit(0);
}

const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdkRoot) {
  throw new Error('EAS Android build did not provide ANDROID_HOME or ANDROID_SDK_ROOT.');
}

const executableName = process.platform === 'win32' ? 'sdkmanager.bat' : 'sdkmanager';
const candidates = [
  path.join(sdkRoot, 'cmdline-tools', 'latest', 'bin', executableName),
  path.join(sdkRoot, 'cmdline-tools', 'bin', executableName),
];
const sdkmanager = candidates.find(existsSync) || executableName;

console.log('Installing Android SDK CMake 3.31.6 for React Native native modules.');
const result = spawnSync(
  sdkmanager,
  [`--sdk_root=${sdkRoot}`, '--install', 'cmake;3.31.6'],
  {
    input: 'y\n'.repeat(50),
    encoding: 'utf8',
    stdio: ['pipe', 'inherit', 'inherit'],
  },
);

if (result.error) {
  throw result.error;
}
if (result.status !== 0) {
  throw new Error(`sdkmanager failed to install CMake 3.31.6 (exit ${result.status}).`);
}
