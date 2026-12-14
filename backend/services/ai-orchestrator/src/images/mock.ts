import { createHash } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import type { GeneratedImage, ImageProvider, ImageRequest } from './types';

const SIZE = 16;

function chunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Solid-colour 16x16 PNG; the colour is derived from the prompt so tests can tell images apart. */
export function solidPng(seed: string): Buffer {
  const [r, g, b] = createHash('sha256').update(seed).digest();
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header.writeUInt8(8, 8); // bit depth
  header.writeUInt8(2, 9); // truecolour RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: SIZE }, () => [r!, g!, b!]).flat())]);
  const pixels = deflateSync(Buffer.concat(Array.from({ length: SIZE }, () => row)));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', pixels),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Development/test stand-in: no network, no cost. Not allowed in production (see config). */
export class MockImageProvider implements ImageProvider {
  readonly name = 'mock' as const;
  readonly model = 'mock-image-v1';

  constructor(private readonly override?: (request: ImageRequest) => Promise<GeneratedImage>) {}

  async generate(request: ImageRequest): Promise<GeneratedImage> {
    if (this.override) return this.override(request);
    return { data: solidPng(request.prompt), mimeType: 'image/png', model: this.model };
  }
}
