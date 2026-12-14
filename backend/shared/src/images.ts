const IMAGE_SIGNATURES: Record<string, number[]> = {
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
};

/** True when the bytes start with the signature of the declared image type. */
export function hasImageSignature(bytes: Buffer, mimeType: string) {
  const signature = IMAGE_SIGNATURES[mimeType];
  return Boolean(signature) && signature!.every((byte, i) => bytes[i] === byte);
}

export type DetectedMediaType = 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/quicktime';

const ascii = (bytes: Buffer, start: number, end: number) => bytes.subarray(start, end).toString('latin1');

/**
 * The media type from the file's own bytes, never from its name or a client
 * header. Anything unrecognised (executables, scripts, SVG, HTML, archives)
 * returns null and is rejected by callers.
 */
export function detectMediaType(bytes: Buffer): DetectedMediaType | null {
  if (bytes.length < 12) return null;
  if (hasImageSignature(bytes, 'image/jpeg')) return 'image/jpeg';
  if (hasImageSignature(bytes, 'image/png')) return 'image/png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'image/webp';
  if (ascii(bytes, 4, 8) === 'ftyp') {
    const brand = ascii(bytes, 8, 12);
    if (brand === 'qt  ') return 'video/quicktime';
    if (['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash'].includes(brand)) return 'video/mp4';
  }
  return null;
}
