import { View } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type StepProgressProps = {
  total?: number;
  currentStep?: number;
};

/**
 * Dark-theme step dots for About you.
 */
export function StepProgress({ total = 5, currentStep = 1 }: StepProgressProps) {
  return (
    <View className="flex-row items-center justify-center px-10">
      {Array.from({ length: total }).map((_, index) => {
        const step = index + 1;
        const isActive = step === currentStep;
        const isCompleted = step < currentStep;

        return (
          <View key={`step-${step}`} className="flex-row items-center">
            <View
              className="h-5 w-5 items-center justify-center rounded-full"
              style={{
                backgroundColor:
                  isActive || isCompleted
                    ? colors.primary
                    : 'rgba(255,255,255,0.08)',
                borderWidth: 1.5,
                borderColor:
                  isActive || isCompleted
                    ? colors.primary
                    : 'rgba(255,255,255,0.22)',
              }}
            >
              {isCompleted || isActive ? (
                <Check
                  size={11}
                  color={colors.primaryForeground}
                  strokeWidth={3}
                />
              ) : null}
            </View>

            {index < total - 1 ? (
              <View
                className="h-[1.5px] w-7"
                style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
