import { Text, View } from 'react-native';
import { colors } from '@/src/constants/colors';

type StepProgressBarProps = {
  current: number;
  total?: number;
};

/**
 * Dark-theme “05 ———— 10” progress with lime fill.
 */
export function StepProgressBar({ current, total = 10 }: StepProgressBarProps) {
  const progress = Math.max(0, Math.min(1, current / total));
  const currentLabel = String(current).padStart(2, '0');
  const totalLabel = String(total).padStart(2, '0');

  return (
    <View className="flex-row items-center gap-3">
      <Text
        className="font-medium text-[13px]"
        style={{ color: 'rgba(255,255,255,0.55)' }}
      >
        {currentLabel}
      </Text>
      <View
        className="h-[6px] flex-1 overflow-hidden rounded-full"
        style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
      >
        <View
          style={{
            width: `${progress * 100}%`,
            height: '100%',
            borderRadius: 999,
            backgroundColor: colors.primary,
          }}
        />
      </View>
      <Text
        className="font-medium text-[13px]"
        style={{ color: 'rgba(255,255,255,0.28)' }}
      >
        {totalLabel}
      </Text>
    </View>
  );
}
