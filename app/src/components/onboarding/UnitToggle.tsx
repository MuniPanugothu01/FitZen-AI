import { Pressable, Text, View } from 'react-native';
import { colors } from '@/src/constants/colors';

type UnitToggleProps = {
  options: [string, string];
  value: string;
  onChange: (value: string) => void;
};

/**
 * Dark-theme unit pill — lime selected chip.
 */
export function UnitToggle({ options, value, onChange }: UnitToggleProps) {
  return (
    <View
      className="flex-row self-center items-center rounded-full p-1"
      style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
    >
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            className="items-center justify-center rounded-full"
            style={{
              minWidth: 58,
              paddingHorizontal: 18,
              paddingVertical: 10,
              backgroundColor: selected ? colors.primary : 'transparent',
            }}
          >
            <Text
              className="font-bold text-[12px] tracking-wide"
              style={{
                color: selected
                  ? colors.primaryForeground
                  : 'rgba(255,255,255,0.75)',
              }}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
