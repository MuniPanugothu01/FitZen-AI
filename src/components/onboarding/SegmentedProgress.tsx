import { View } from 'react-native';
import { colors } from '@/src/constants/colors';

type SegmentedProgressProps = {
  total?: number;
  activeIndex?: number;
};

/**
 * Reference-style segmented top progress (diet / nutrition steps).
 */
export function SegmentedProgress({
  total = 3,
  activeIndex = 0,
}: SegmentedProgressProps) {
  return (
    <View className="flex-row items-center gap-2">
      {Array.from({ length: total }).map((_, index) => {
        const isActive = index === activeIndex;
        return (
          <View
            key={`segment-${index}`}
            className="h-[5px] flex-1 rounded-full"
            style={{
              backgroundColor: isActive
                ? colors.primary
                : 'rgba(255,255,255,0.14)',
            }}
          />
        );
      })}
    </View>
  );
}
