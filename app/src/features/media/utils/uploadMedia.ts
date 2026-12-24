import type { MediaCategory, MediaItem, MediaUploadIntentResponse } from '@fitzen/contracts';
import type { PickedMedia } from './pickMedia';

export type UploadProgress = { loaded: number; total: number };

export type CloudinaryUpload = (
  intent: MediaUploadIntentResponse,
  file: PickedMedia,
  onProgress?: (progress: UploadProgress) => void,
  signal?: AbortSignal,
) => Promise<void>;

export type MediaUploadDeps = {
  createIntent: (body: {
    category: MediaCategory;
    mimeType: PickedMedia['mimeType'];
    fileSize: number;
    purpose?: string;
    width?: number;
    height?: number;
    durationSec?: number;
  }) => Promise<MediaUploadIntentResponse>;
  confirmUpload: (body: { mediaId: string }) => Promise<MediaItem>;
  uploadToCloudinary: CloudinaryUpload;
};

/** Direct Cloudinary upload. The API secret never leaves the backend. */
export function uploadToCloudinary(
  intent: MediaUploadIntentResponse,
  file: PickedMedia,
  onProgress?: (progress: UploadProgress) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', intent.uploadUrl);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.({ loaded: event.loaded, total: event.total });
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error('The file could not be uploaded.'));
    };
    xhr.onerror = () => reject(new Error('The file could not be uploaded.'));
    xhr.onabort = () => reject(Object.assign(new Error('Upload cancelled.'), { name: 'AbortError' }));
    signal?.addEventListener('abort', () => xhr.abort());
    const body = new FormData();
    body.append('file', { uri: file.uri, type: file.mimeType, name: file.kind === 'video' ? 'upload.mp4' : 'upload.jpg' } as unknown as Blob);
    body.append('api_key', intent.apiKey);
    body.append('timestamp', String(intent.timestamp));
    body.append('signature', intent.signature);
    body.append('public_id', intent.publicId);
    body.append('type', intent.type);
    body.append('eager', intent.eager);
    body.append('overwrite', intent.overwrite);
    xhr.send(body);
  });
}

async function defaultDeps(): Promise<MediaUploadDeps> {
  const { mediaApi } = await import('@/src/lib/api/mediaApi');
  return {
    createIntent: mediaApi.createIntent,
    confirmUpload: mediaApi.confirmUpload,
    uploadToCloudinary,
  };
}

export async function uploadMedia(
  file: PickedMedia,
  options: { category: MediaCategory; purpose?: string; onProgress?: (progress: UploadProgress) => void; signal?: AbortSignal },
  deps?: MediaUploadDeps,
): Promise<MediaItem> {
  const resolved = deps ?? (await defaultDeps());
  if (file.fileSize <= 0) throw new Error('The selected file could not be read.');
  const intent = await resolved.createIntent({
    category: options.category,
    mimeType: file.mimeType,
    fileSize: file.fileSize,
    purpose: options.purpose,
    width: file.width,
    height: file.height,
    durationSec: file.durationSec,
  });
  await resolved.uploadToCloudinary(intent, file, options.onProgress, options.signal);
  return resolved.confirmUpload({ mediaId: intent.mediaId });
}

export async function retryUpload(
  file: PickedMedia,
  options: { category: MediaCategory; purpose?: string; onProgress?: (progress: UploadProgress) => void; signal?: AbortSignal },
  deps?: MediaUploadDeps,
) {
  return uploadMedia(file, options, deps);
}
