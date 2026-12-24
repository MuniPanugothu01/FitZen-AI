// Creates backend/.env from .env.example with freshly generated development
// secrets. Refuses to overwrite an existing .env unless --force is passed.
// Usage: npm run keys:generate [-- --force]
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, '.env');
const force = process.argv.includes('--force');

if (existsSync(target) && !force) {
  console.log('backend/.env already exists. Re-run with -- --force to regenerate (this signs everyone out).');
  process.exit(0);
}

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const escape = (pem) => pem.trim().replace(/\r?\n/g, '\\n');
const values = {
  JWT_PRIVATE_KEY: escape(privateKey.export({ type: 'pkcs8', format: 'pem' })),
  JWT_PUBLIC_KEY: escape(publicKey.export({ type: 'spki', format: 'pem' })),
  INTERNAL_AUTH_SECRET: randomBytes(48).toString('base64url'),
  OTP_HASH_SECRET: randomBytes(48).toString('base64url'),
  PROFILE_FIELD_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  AI_CONTEXT_SECRET: randomBytes(48).toString('base64url'),
  MEDIA_ACCESS_SECRET: randomBytes(48).toString('base64url'),
};

const template = readFileSync(join(root, '.env.example'), 'utf8');
const output = template.replace(/^([A-Z_]+)=__GENERATED__$/gm, (line, name) =>
  name in values ? `${name}="${values[name]}"` : line,
);
writeFileSync(target, output, { encoding: 'utf8', mode: 0o600 });
console.log('Wrote backend/.env with new development secrets (gitignored).');
