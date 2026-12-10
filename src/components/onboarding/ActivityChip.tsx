import { Pressable, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type ActivityChipProps = {
  label: string;
  Icon: LucideIcon;
  selected: boolean;
  onPress: () => void;
};

/**
 * Compact full-round chip — sized so 3 short labels fit one row.
 */
export function ActivityChip({
  label,
  Icon,
  selected,
  onPress,
}: ActivityChipProps) {
  const contentColor = selected ? colors.primaryForeground : colors.white;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-row items-center rounded-full active:opacity-90"
      style={{
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: selected ? colors.primary : 'transparent',
        borderWidth: 1.5,
        borderColor: selected ? colors.primary : 'rgba(255,255,255,0.32)',
      }}
    >
      <View style={{ marginRight: 6 }}>
        <Icon size={14} color={contentColor} strokeWidth={2.25} />
      </View>
      <Text
        className="font-semibold text-[13px] leading-4"
        style={{ color: contentColor }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
