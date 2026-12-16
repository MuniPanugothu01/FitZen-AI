import { Pressable, Text, View } from 'react-native';
import { Mars, Venus, CircleDashed } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';
import type { GenderId } from '@/src/types/onboarding';

type GenderOptionButtonProps = {
  id: GenderId;
  label: string;
  selected: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

function GenderIcon({
  id,
  selected,
}: {
  id: GenderId;
  selected: boolean;
}) {
  const iconColor = selected ? colors.primary : colors.white;
  const size = 16;

  if (id === 'male') {
    return <Mars size={size} color={iconColor} strokeWidth={2.25} />;
  }
  if (id === 'female') {
    return <Venus size={size} color={iconColor} strokeWidth={2.25} />;
  }
  return <CircleDashed size={size} color={iconColor} strokeWidth={2.25} />;
}

export function GenderOptionButton({
  id,
  label,
  selected,
  accessibilityLabel,
  onPress,
}: GenderOptionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-[56px] w-full flex-row items-center rounded-full px-4 active:opacity-90"
      style={{
        backgroundColor: selected ? colors.primary : colors.surfaceDarkElevated,
      }}
    >
      <View
        className="h-9 w-9 items-center justify-center rounded-full"
        style={{
          backgroundColor: selected ? colors.white : 'rgba(0,0,0,0.35)',
        }}
      >
        <GenderIcon id={id} selected={selected} />
      </View>
      <Text
        className="ml-3.5 font-semibold text-[16px]"
        style={{ color: selected ? colors.primaryForeground : colors.white }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
