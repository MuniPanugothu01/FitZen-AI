import { Pressable } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type BackButtonVariant = 'dark' | 'light';

type BackButtonProps = {
  onPress: () => void;
  disabled?: boolean;
  variant?: BackButtonVariant;
};

export function BackButton({
  onPress,
  disabled = false,
  variant = 'dark',
}: BackButtonProps) {
  const isLight = variant === 'light';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={12}
      className="h-9 w-9 items-center justify-center rounded-full active:opacity-80"
      style={{
        backgroundColor: isLight ? colors.white : 'rgba(255,255,255,0.18)',
        borderWidth: 1,
        borderColor: isLight ? colors.cardBorder : 'rgba(255,255,255,0.35)',
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <ChevronLeft
        size={20}
        color={isLight ? colors.foreground : '#FFFFFF'}
        strokeWidth={2.5}
      />
    </Pressable>
  );
}
