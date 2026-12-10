import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Star } from 'lucide-react-native';
import type { Trainer } from '@/src/features/coach/data/trainers';
import { safePush } from '@/src/utils/safeNavigation';

const STAR = '#FFC83D';

export function TrainerCard({
  trainer,
  width,
  height,
}: {
  trainer: Trainer;
  width: number;
  height: number;
}) {
  const book = () =>
    safePush({ pathname: '/trainer/[id]', params: { id: trainer.id } });

  return (
    <View style={[styles.shadow, { width, height }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${trainer.name}'s profile`}
        onPress={book}
        style={styles.card}
      >
        <Image
          source={trainer.image}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          transition={200}
          accessibilityIgnoresInvertColors
        />
        <LinearGradient
          colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.85)']}
          locations={[0, 0.35, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.badge}>
          <Text style={styles.badgeText}>{trainer.badge.toUpperCase()}</Text>
        </View>

        <View style={styles.body}>
          <View style={styles.ratingRow}>
            <Star size={14} color={STAR} fill={STAR} strokeWidth={0} />
            <Text style={styles.rating}>{trainer.rating.toFixed(1)}</Text>
            <Text style={styles.reviews}>({trainer.reviews} reviews)</Text>
          </View>
          <Text style={styles.name} numberOfLines={1}>
            {trainer.name}
          </Text>
          <Text style={styles.specialty} numberOfLines={1}>
            {trainer.specialties.join(' & ')}
          </Text>
          <View style={styles.priceRow}>
            <Text style={styles.price}>
              ${trainer.pricePerHour}
              <Text style={styles.perHour}>/hr</Text>
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Book ${trainer.name}`}
              onPress={book}
              style={styles.bookBtn}
            >
              <Text style={styles.bookText}>Book Now</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 22,
    backgroundColor: '#1C1C1E',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  card: {
    flex: 1,
    borderRadius: 22,
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(40,40,44,0.72)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 1.4,
    fontFamily: 'Inter_700Bold',
  },
  body: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rating: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_700Bold',
  },
  reviews: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  name: {
    marginTop: 4,
    color: '#FFFFFF',
    fontSize: 21,
    lineHeight: 27,
    fontFamily: 'Inter_700Bold',
  },
  specialty: {
    marginTop: 1,
    color: 'rgba(255,255,255,0.78)',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  priceRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    color: '#FFFFFF',
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
  },
  perHour: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  bookBtn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookText: {
    color: '#111111',
    fontSize: 13.5,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
});
