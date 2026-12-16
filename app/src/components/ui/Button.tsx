import { Pressable, Text, type PressableProps } from 'react-native';
import { colors } from '@/src/constants/colors';

type ButtonVariant = 'primary' | 'secondary' | 'white';

type ButtonProps = PressableProps & {
  label: string;
  variant?: ButtonVariant;
  className?: string;
};

export function Button({
  label,
  variant = 'primary',
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const backgrounds: Record<ButtonVariant, string> = {
    primary: colors.primary,
    secondary: 'rgba(255,255,255,0.1)',
    white: colors.white,
  };
  const textColors: Record<ButtonVariant, string> = {
    primary: colors.primaryForeground,
    secondary: colors.white,
    white: colors.black,
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      className={`min-h-[56px] w-full items-center justify-center rounded-button px-6 active:opacity-90 ${
        disabled ? 'opacity-50' : ''
      } ${className}`}
      style={{ backgroundColor: backgrounds[variant] }}
      {...props}
    >
      <Text
        className="font-semibold text-base"
        style={{ color: textColors[variant] }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
