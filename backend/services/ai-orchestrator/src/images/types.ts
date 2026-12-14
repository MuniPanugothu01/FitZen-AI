export type ImageProviderName = 'gemini' | 'tavily' | 'mock';
export type ImageMimeType = 'image/jpeg' | 'image/png';

export type ImageRequest = {
  /** Built from meal text only (see prompt.ts); never contains user data. */
  prompt: string;
  /** Short web-search query for the dish, also built from meal text only. */
  query: string;
  requestId: string;
};

export type GeneratedImage = {
  data: Buffer;
  mimeType: ImageMimeType;
  model: string;
};

/** Adapter for one image-generation vendor. Credentials stay inside the adapter. */
export interface ImageProvider {
  readonly name: ImageProviderName;
  readonly model: string;
  generate(request: ImageRequest): Promise<GeneratedImage>;
}
