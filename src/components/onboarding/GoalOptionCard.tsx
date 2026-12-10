import { Pressable, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Check } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type GoalOptionCardProps = {
  title: string;
  description: string;
  image: ImageSource;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Dark-theme goal card — lime selection like Gender options.
 */
export function GoalOptionCard({
  title,
  description,
  image,
  selected,
  accessibilityLabel,
  onPress,
}: GoalOptionCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-[80px] flex-row items-center rounded-[18px] px-3.5 active:opacity-90"
      style={{
        backgroundColor: selected
          ? 'rgba(226,241,99,0.14)'
          : colors.surfaceDarkElevated,
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : 'rgba(255,255,255,0.08)',
      }}
    >
      <View
        className="h-[52px] w-[52px] overflow-hidden rounded-full"
        style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
      >
        <Image
          source={image}
          contentFit="cover"
          contentPosition="center"
          style={{ width: '100%', height: '100%' }}
        />
      </View>

      <View className="ml-3.5 flex-1 pr-3">
        <Text
          className="font-semibold text-[15px] leading-5"
          style={{ color: colors.white }}
        >
          {title}
        </Text>
        <Text
          className="mt-1 font-sans text-[12px] leading-4"
          style={{ color: 'rgba(255,255,255,0.5)' }}
        >
          {description}
        </Text>
      </View>

      <View
        className="h-6 w-6 items-center justify-center rounded-full"
        style={{
          backgroundColor: selected ? colors.primary : 'transparent',
          borderWidth: 1.5,
          borderColor: selected ? colors.primary : 'rgba(255,255,255,0.28)',
        }}
      >
        {selected ? (
          <Check size={13} color={colors.primaryForeground} strokeWidth={3} />
        ) : null}
      </View>
    </Pressable>
  );
}
