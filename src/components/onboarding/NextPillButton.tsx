import { Pressable, Text, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type NextPillButtonProps = {
  label?: string;
  onPress: () => void;
  /** lime = Screen 1 CTA; white = reference Continue with divider */
  variant?: 'lime' | 'white';
};

export function NextPillButton({
  label = 'Next',
  onPress,
  variant = 'lime',
}: NextPillButtonProps) {
  const isWhite = variant === 'white';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[48px] flex-row items-center justify-center rounded-full px-5 active:opacity-90"
      style={{ backgroundColor: isWhite ? colors.white : colors.primary }}
    >
      <Text
        className="font-semibold text-[15px]"
        style={{ color: isWhite ? colors.black : colors.primaryForeground }}
      >
        {label}
      </Text>
      {isWhite ? (
        <View
          className="mx-3 h-4 w-px"
          style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
        />
      ) : (
        <View className="w-1.5" />
      )}
      <ArrowRight
        size={16}
        color={isWhite ? colors.black : colors.primaryForeground}
        strokeWidth={2.5}
      />
    </Pressable>
  );
}
