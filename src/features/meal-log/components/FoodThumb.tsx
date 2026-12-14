import { useState } from 'react';
import type { StyleProp } from 'react-native';
import { Image, type ImageSource, type ImageStyle } from 'expo-image';

type Props = {
  source: ImageSource | null;
  fallback: ImageSource;
  style: StyleProp<ImageStyle>;
};

/** Food photo that falls back to the meal's default image while loading or when none exists. */
export function FoodThumb({ source, fallback, style }: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const usable = source && source.uri !== failedUri ? source : null;
  return (
    <Image
      source={usable ?? fallback}
      placeholder={usable ? fallback : undefined}
      transition={usable ? 200 : undefined}
      contentFit="cover"
      style={style}
      onError={() => {
        if (usable?.uri) setFailedUri(usable.uri);
      }}
    />
  );
}
