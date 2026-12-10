// Bundles a service entry point for production with esbuild.
// Local workspace packages (@fitzen/*) and zod are bundled in; every other
// declared npm dependency stays external and is installed in the image.
// Usage (from a service folder): node ../../scripts/build.mjs src/main.ts [src/worker.ts]
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const entryPoints = process.argv.slice(2);
if (entryPoints.length === 0) {
  console.error('Usage: build.mjs <entry> [...entries]');
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
const sharedPkg = JSON.parse(readFileSync(new URL('../shared/package.json', import.meta.url), 'utf8'));
const versions = { ...sharedPkg.dependencies, ...pkg.dependencies };
const external = Object.keys(versions).filter((name) => !name.startsWith('@fitzen/') && name !== 'zod');

await build({
  entryPoints,
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external,
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  logLevel: 'info',
});

// Runtime manifest: only the external packages the bundle actually needs.
mkdirSync('dist', { recursive: true });
writeFileSync(
  join('dist', 'package.json'),
  `${JSON.stringify(
    {
      name: `${pkg.name}-runtime`,
      private: true,
      type: 'module',
      dependencies: Object.fromEntries(external.map((name) => [name, versions[name]])),
    },
    null,
    2,
  )}\n`,
);
