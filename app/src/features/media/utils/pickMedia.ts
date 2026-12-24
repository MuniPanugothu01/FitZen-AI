import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { MediaMimeType } from '@fitzen/contracts';

export type PickedMedia = {
  uri: string;
  mimeType: MediaMimeType;
  fileSize: number;
  width?: number;
  height?: number;
  durationSec?: number;
  kind: 'image' | 'video';
};

export function isMediaPickerAvailable() {
  if (Platform.OS === 'web') return true;
  return Boolean(requireOptionalNativeModule('ExponentImagePicker'));
}

const imageMime = (mime: string | undefined): MediaMimeType => {
  if (mime === 'image/png' || mime === 'image/webp' || mime === 'image/jpeg') return mime;
  return 'image/jpeg';
};

const videoMime = (mime: string | undefined): MediaMimeType => (mime === 'video/quicktime' ? 'video/quicktime' : 'video/mp4');

async function launch(mediaTypes: ('images' | 'videos')[]): Promise<PickedMedia | null> {
  const ImagePicker = await import('expo-image-picker');
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('Photo library permission is required.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes,
    allowsEditing: mediaTypes.length === 1 && mediaTypes[0] === 'images',
    quality: 1,
    videoMaxDuration: 60,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const video = asset.type === 'video' || Boolean(asset.duration);
  return {
    uri: asset.uri,
    mimeType: video ? videoMime(asset.mimeType) : imageMime(asset.mimeType),
    fileSize: asset.fileSize ?? 0,
    width: asset.width,
    height: asset.height,
    durationSec: asset.duration ? asset.duration / 1000 : undefined,
    kind: video ? 'video' : 'image',
  };
}

export const pickLibraryImage = () => launch(['images']);
export const pickLibraryVideo = () => launch(['videos']);
