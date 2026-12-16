import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { BadgeCheck, Eye, MapPin, Star } from 'lucide-react-native';
import type { NearbyTrainer } from '@/src/features/coach/data/trainers';
import { useTheme } from '@/src/theme/ThemeContext';
import { safePush } from '@/src/utils/safeNavigation';

const CARD_H = 166;
const RADIUS = 26;
const FILLET = 10;
const NOTCH_R = 32;
const BUTTON = 50;
const NOTCH_INSET = 118;
const PHOTO = 128;
const STAR = '#FFC83D';
const VERIFIED = '#2F80ED';

/** Centre of the eye button, sitting on the notch's circle centre. */
const BUTTON_CY = CARD_H - FILLET;

export const NEARBY_CARD_TOTAL_H = BUTTON_CY + BUTTON / 2;

/** Rounded card outline with a semicircle notch cut into the bottom edge. */
function cardPath(w: number) {
  const h = CARD_H;
  const r = RADIUS;
  const f = FILLET;
  const R = NOTCH_R;
  const cx = w - NOTCH_INSET;
  const cy = BUTTON_CY;
  return [
    `M ${r} 0`,
    `H ${w - r}`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `V ${h - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${h}`,
    `H ${cx + R + f}`,
    `A ${f} ${f} 0 0 1 ${cx + R} ${cy}`,
    `A ${R} ${R} 0 0 0 ${cx - R} ${cy}`,
    `A ${f} ${f} 0 0 1 ${cx - R - f} ${h}`,
    `H ${r}`,
    `A ${r} ${r} 0 0 1 0 ${h - r}`,
    `V ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    'Z',
  ].join(' ');
}

export function NearbyTrainerCard({
  trainer,
  width,
}: {
  trainer: NearbyTrainer;
  width: number;
}) {
  const { colors, isDark } = useTheme();
  const fill = isDark ? colors.card : '#FFFFFF';
  const stroke = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
  const accent = isDark ? colors.primary : '#5E6B00';
  const buttonBg = isDark ? colors.primary : '#111111';
  const eyeColor = isDark ? colors.primaryForeground : colors.primary;

  const openProfile = () =>
    safePush({ pathname: '/trainer/[id]', params: { id: trainer.id } });

  return (
    <View style={[styles.wrap, { width, height: NEARBY_CARD_TOTAL_H }]}>
      <Svg
        width={width}
        height={NEARBY_CARD_TOTAL_H}
        style={StyleSheet.absoluteFill}
      >
        <Path d={cardPath(width)} fill={fill} stroke={stroke} strokeWidth={1} />
      </Svg>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${trainer.name}, ${trainer.specialty}`}
        onPress={openProfile}
        style={styles.body}
      >
        <View style={styles.photoWrap}>
          <Image
            source={trainer.image}
            contentFit="cover"
            style={styles.photo}
            transition={200}
            accessibilityIgnoresInvertColors
          />
          {trainer.verified ? (
            <View style={styles.verified}>
              <BadgeCheck size={14} color={VERIFIED} strokeWidth={2.4} />
            </View>
          ) : null}
        </View>

        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {trainer.name}
          </Text>
          <View style={styles.ratingRow}>
            <Star size={15} color={STAR} fill={STAR} strokeWidth={0} />
            <Text style={[styles.rating, { color: colors.text }]}>
              {trainer.rating.toFixed(1)}
            </Text>
            <Text style={[styles.reviews, { color: colors.textMuted }]}>
              ({trainer.reviews} Reviews)
            </Text>
          </View>
          <Text
            style={[styles.specialty, { color: colors.textMuted }]}
            numberOfLines={1}
          >
            {trainer.specialty}
          </Text>

          <View style={styles.bottomRow}>
            <View style={styles.distance}>
              <MapPin size={13} color={colors.textMuted} strokeWidth={2} />
              <Text style={[styles.distanceText, { color: colors.textMuted }]}>
                {trainer.distance}
              </Text>
            </View>
            <Text style={[styles.price, { color: accent }]}>
              ${trainer.pricePerHour}
              <Text style={[styles.perHour, { color: colors.textMuted }]}>
                /hr
              </Text>
            </Text>
          </View>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${trainer.name}`}
        onPress={openProfile}
        hitSlop={6}
        style={[
          styles.eyeBtn,
          {
            left: width - NOTCH_INSET - BUTTON / 2,
            top: BUTTON_CY - BUTTON / 2,
            backgroundColor: buttonBg,
          },
        ]}
      >
        <Eye size={21} color={eyeColor} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOpacity: 0.07,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
      },
      default: {},
    }),
  },
  body: {
    height: CARD_H,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 14,
  },
  photoWrap: {
    width: PHOTO,
    height: PHOTO,
  },
  photo: {
    width: PHOTO,
    height: PHOTO,
    borderRadius: 20,
  },
  verified: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    height: PHOTO,
    paddingRight: 4,
    paddingBottom: 10,
  },
  name: {
    fontSize: 18,
    lineHeight: 23,
    fontFamily: 'Inter_700Bold',
  },
  ratingRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rating: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_700Bold',
  },
  reviews: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  specialty: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  bottomRow: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  distance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingBottom: 3,
  },
  distanceText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  price: {
    fontSize: 22,
    lineHeight: 27,
    fontFamily: 'Inter_700Bold',
  },
  perHour: {
    fontSize: 12.5,
    fontFamily: 'Inter_400Regular',
  },
  eyeBtn: {
    position: 'absolute',
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
