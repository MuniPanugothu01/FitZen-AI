import { Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type SkipButtonProps = {
  onPress: () => void;
};

export function SkipButton({ onPress }: SkipButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Skip"
      onPress={onPress}
      className="min-h-[36px] flex-row items-center self-end rounded-full px-4 py-2 active:opacity-85"
      style={{
        backgroundColor: colors.white,
      }}
    >
      <Text
        className="font-semibold text-[13px]"
        style={{ color: colors.black }}
      >
        Skip
      </Text>
      <View className="ml-0.5">
        <ChevronRight size={14} color={colors.black} strokeWidth={2.5} />
      </View>
    </Pressable>
  );
}
