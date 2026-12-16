import { View } from 'react-native';
import { colors } from '@/src/constants/colors';

type DarkProgressDotsProps = {
  total?: number;
  activeIndex?: number;
};

/**
 * Reference-style progress: active white pill + inactive dark circles.
 */
export function DarkProgressDots({
  total = 4,
  activeIndex = 0,
}: DarkProgressDotsProps) {
  return (
    <View className="flex-row items-center gap-2">
      {Array.from({ length: total }).map((_, index) => {
        const isActive = index === activeIndex;
        return (
          <View
            key={`dark-dot-${index}`}
            style={{
              width: isActive ? 22 : 7,
              height: 7,
              borderRadius: 999,
              backgroundColor: isActive
                ? colors.white
                : colors.progressInactiveDark,
            }}
          />
        );
      })}
    </View>
  );
}
