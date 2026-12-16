import { Pressable, Text, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type ContinuePillButtonProps = {
  label?: string;
  onPress: () => void;
  /** Vertical divider before arrow (gender Continue). Off for Get Started. */
  showDivider?: boolean;
};

/**
 * White pill CTA — Continue / Get Started from dark onboarding references.
 */
export function ContinuePillButton({
  label = 'Continue',
  onPress,
  showDivider = true,
}: ContinuePillButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[48px] flex-row items-center justify-center rounded-full px-5 active:opacity-90"
      style={{ backgroundColor: colors.white }}
    >
      <Text className="font-semibold text-[15px]" style={{ color: colors.black }}>
        {label}
      </Text>
      {showDivider ? (
        <View
          className="mx-3 h-4 w-px"
          style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
        />
      ) : (
        <View className="w-2" />
      )}
      <ArrowRight size={16} color={colors.black} strokeWidth={2.5} />
    </Pressable>
  );
}
