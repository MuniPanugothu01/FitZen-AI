import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import { Check, Coffee, Plus } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';
import type { MealItem } from '@/src/features/home/data/homeFeed';

type Props = {
  meal: MealItem;
  onToggle: (id: string) => void;
};

function MealProgressRing({
  progress,
  children,
}: {
  progress: number;
  children: ReactNode;
}) {
  const size = 56;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));

  return (
    <View style={styles.ringWrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#EDEDED"
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.primary}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - clamped)}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.ringInner}>{children}</View>
    </View>
  );
}

export function MealCard({ meal, onToggle }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.left}>
        {meal.kind === 'image' && meal.image ? (
          <Image
            source={meal.image}
            contentFit="cover"
            style={styles.mealImage}
          />
        ) : (
          <MealProgressRing progress={meal.progress}>
            <Coffee size={22} color="#111111" strokeWidth={2.2} />
          </MealProgressRing>
        )}

        <View style={styles.copy}>
          <Text style={styles.title}>{meal.title}</Text>
          <Text style={styles.kcal}>{meal.kcal} kcal</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          meal.completed ? `${meal.title} completed` : `Add ${meal.title}`
        }
        onPress={() => onToggle(meal.id)}
        style={({ pressed }) => [
          styles.action,
          meal.completed ? styles.actionDone : styles.actionAdd,
          pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
        ]}
      >
        {meal.completed ? (
          <Check size={20} color={colors.white} strokeWidth={3} />
        ) : (
          <Plus size={22} color="#111111" strokeWidth={2.6} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  ringWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringInner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealImage: {
    width: 56,
    height: 56,
    borderRadius: 18,
  },
  copy: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    color: '#111111',
  },
  kcal: {
    marginTop: 4,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: '#9A9A9A',
  },
  action: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionAdd: {
    backgroundColor: '#ECECEC',
  },
  actionDone: {
    backgroundColor: '#111111',
    shadowColor: '#111111',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
});
