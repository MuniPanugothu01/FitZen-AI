import { Pressable, Text } from 'react-native';
import { colors } from '@/src/constants/colors';

type OptionChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'checkbox' | 'radio';
};

/**
 * Text-only round chip — same look as `ActivityChip`, without an icon.
 */
export function OptionChip({
  label,
  selected,
  onPress,
  role = 'checkbox',
}: OptionChipProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={
        role === 'radio' ? { selected } : { checked: selected }
      }
      accessibilityLabel={label}
      onPress={onPress}
      className="rounded-full active:opacity-90"
      style={{
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: selected ? colors.primary : 'transparent',
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : 'rgba(255,255,255,0.32)',
      }}
    >
      <Text
        className="font-semibold text-[13px] leading-4"
        style={{ color: selected ? colors.primaryForeground : colors.white }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
