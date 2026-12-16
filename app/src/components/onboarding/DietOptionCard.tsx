import { Pressable, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { colors } from '@/src/constants/colors';

type DietOptionCardProps = {
  title: string;
  description: string;
  image: ImageSource;
  includedInFree?: boolean;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Diet preference card — bordered row with optional free badge + food icon.
 */
export function DietOptionCard({
  title,
  description,
  image,
  includedInFree = false,
  selected,
  accessibilityLabel,
  onPress,
}: DietOptionCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="relative active:opacity-90"
      style={{ marginTop: includedInFree ? 10 : 0 }}
    >
      {includedInFree ? (
        <View
          pointerEvents="none"
          className="absolute z-10 rounded-[3px] px-2 py-[3px]"
          style={{
            top: -9,
            left: 14,
            backgroundColor: colors.primary,
          }}
        >
          <Text
            className="font-bold text-[9px] tracking-[0.4px]"
            style={{ color: colors.primaryForeground }}
          >
            INCLUDED IN THE FREE VERSION
          </Text>
        </View>
      ) : null}

      <View
        className="min-h-[88px] flex-row items-center overflow-hidden rounded-[14px] pl-4 pr-3"
        style={{
          backgroundColor: selected
            ? 'rgba(226,241,99,0.1)'
            : 'rgba(255,255,255,0.03)',
          borderWidth: 1.5,
          borderColor: selected ? colors.primary : 'rgba(255,255,255,0.18)',
          paddingTop: includedInFree ? 18 : 14,
          paddingBottom: 14,
        }}
      >
        <View className="mr-3 flex-1 pr-1">
          <Text
            className="font-bold text-[17px] leading-5"
            style={{ color: colors.white }}
          >
            {title}
          </Text>
          <Text
            className="mt-1.5 font-sans text-[13px] leading-[18px]"
            style={{ color: 'rgba(255,255,255,0.5)' }}
          >
            {description}
          </Text>
        </View>

        <Image
          source={image}
          contentFit="contain"
          style={{ width: 72, height: 64 }}
          accessibilityIgnoresInvertColors
        />
      </View>
    </Pressable>
  );
}
