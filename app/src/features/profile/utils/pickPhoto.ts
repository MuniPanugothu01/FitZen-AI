import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export type PickedPhoto = { mimeType: 'image/jpeg'; data: string; uri: string; width: number; height: number };

/**
 * Builds made before the photo picker was added lack its native modules;
 * importing the packages there would throw, so callers check first.
 */
export function isPhotoPickerAvailable() {
  if (Platform.OS === 'web') return true;
  return Boolean(
    requireOptionalNativeModule('ExponentImagePicker') && requireOptionalNativeModule('ExpoImageManipulator'),
  );
}

/**
 * Opens the photo library and returns a JPEG ready to upload, or null when
 * the user cancels. `square` crops to 1:1 and sizes to `maxPx` on both sides;
 * otherwise the width is capped at `maxPx`.
 */
async function pickPhoto(options: { square: boolean; maxPx: number; quality: number }): Promise<PickedPhoto | null> {
  const ImagePicker = await import('expo-image-picker');
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    ...(options.square ? { aspect: [1, 1] as [number, number] } : {}),
    quality: 1,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const { uri, width, height } = result.assets[0];

  const context = ImageManipulator.manipulate(uri);
  if (options.square) {
    const side = Math.min(width, height);
    if (width !== height && side > 0) {
      context.crop({ originX: (width - side) / 2, originY: (height - side) / 2, width: side, height: side });
    }
    if (side === 0 || side > options.maxPx) context.resize({ width: options.maxPx, height: options.maxPx });
  } else if (width === 0 || width > options.maxPx) {
    context.resize({ width: options.maxPx, height: null });
  }
  const image = await context.renderAsync();
  try {
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: options.quality, base64: true });
    const data = saved.base64?.replace(/^data:[^,]*,/, '').replace(/\s/g, '');
    if (!data) throw new Error('Photo could not be read.');
    return { mimeType: 'image/jpeg', data, uri: saved.uri, width: saved.width, height: saved.height };
  } finally {
    image.release();
    context.release();
  }
}

/** Square 512px profile photo. */
export const pickAvatar = () => pickPhoto({ square: true, maxPx: 512, quality: 0.8 });

/** Feed photo, at most 1080px wide. */
export const pickPostPhoto = () => pickPhoto({ square: false, maxPx: 1080, quality: 0.7 });
