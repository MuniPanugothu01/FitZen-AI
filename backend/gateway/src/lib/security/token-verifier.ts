import { importSPKI, type CryptoKey } from 'jose';

export type AccessTokenVerifier = {
  publicKey: CryptoKey;
  issuer: string;
  audience: string;
};

export async function createVerifier(publicPem: string, issuer: string, audience: string): Promise<AccessTokenVerifier> {
  return { publicKey: await importSPKI(publicPem, 'EdDSA'), issuer, audience };
}
