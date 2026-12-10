import { Pressable, Text, View } from 'react-native';
import { colors } from '@/src/constants/colors';

type FrequencyOptionCardProps = {
  title: string;
  description: string;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Frequency radio card — clean lime border + filled radio when selected.
 */
export function FrequencyOptionCard({
  title,
  description,
  selected,
  accessibilityLabel,
  onPress,
}: FrequencyOptionCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-[84px] flex-row items-center rounded-[16px] px-4 py-3.5 active:opacity-95"
      style={{
        backgroundColor: '#121212',
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : 'rgba(255,255,255,0.16)',
      }}
    >
      <View className="flex-1 pr-3">
        <Text
          className="font-bold text-[16px] leading-[22px]"
          style={{ color: colors.white }}
        >
          {title}
        </Text>
        <Text
          className="mt-1.5 font-sans text-[13px] leading-[18px]"
          style={{ color: 'rgba(255,255,255,0.48)' }}
        >
          {description}
        </Text>
      </View>

      <View
        className="h-6 w-6 items-center justify-center rounded-full"
        style={{
          borderWidth: 2,
          borderColor: selected ? colors.primary : 'rgba(255,255,255,0.28)',
          backgroundColor: selected ? colors.primary : 'transparent',
        }}
      >
        {selected ? (
          <View
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: '#000000' }}
          />
        ) : null}
      </View>
    </Pressable>
  );
}
