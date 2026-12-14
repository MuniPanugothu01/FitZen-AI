import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { TRANSFORMATION_JOURNEYS } from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

const H_PAD = 16;
const RAIL_GAP = 14;

/**
 * Horizontal before/after cards for weight loss, gain, and milestone check-ins.
 */
export function TransformationCards() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - H_PAD * 2 - 24, 380);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: colors.text }]}>Body progress</Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>
        Before & after snapshots from your weigh-ins
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.rail, { paddingHorizontal: H_PAD }]}
        snapToInterval={cardWidth + RAIL_GAP}
        decelerationRate="fast"
      >
        {TRANSFORMATION_JOURNEYS.map((journey) => (
          <View
            key={journey.id}
            style={[
              styles.card,
              {
                width: cardWidth,
                marginRight: RAIL_GAP,
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.photos, { height: Math.round(cardWidth * 1.02) }]}>
              {[journey.before, journey.after].map((source, index) => (
                <View key={index} style={styles.photoPane}>
                  <Image source={source} contentFit="cover" style={styles.photo} recyclingKey={`${journey.id}-${index}`} />
                  <View pointerEvents="none" style={styles.photoFade}>
                    <View style={[styles.fadeBand, { opacity: 0.15 }]} />
                    <View style={[styles.fadeBand, { opacity: 0.35 }]} />
                    <View style={[styles.fadeBand, { opacity: 0.55 }]} />
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{index === 0 ? 'Before' : 'After'}</Text>
                  </View>
                  {index === 1 ? (
                    <View
                      style={[
                        styles.deltaChip,
                        journey.kind === 'gain' ? styles.deltaGain : styles.deltaLoss,
                      ]}
                    >
                      <Text style={styles.deltaText}>
                        {journey.deltaKg > 0 ? '+' : ''}
                        {journey.deltaKg} kg
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>

            <View style={styles.copy}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {journey.title}
              </Text>
              <Text style={[styles.caption, { color: colors.textMuted }]} numberOfLines={2}>
                {journey.caption}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>{journey.dateLabel}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 2,
  },
  heading: {
    paddingHorizontal: H_PAD,
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
  },
  sub: {
    paddingHorizontal: H_PAD,
    marginTop: 4,
    marginBottom: 14,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  rail: {
    paddingBottom: 4,
  },
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  photos: {
    flexDirection: 'row',
  },
  photoPane: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  photoFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 72,
    justifyContent: 'flex-end',
  },
  fadeBand: {
    flex: 1,
    backgroundColor: '#000000',
  },
  badge: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_600SemiBold',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  deltaChip: {
    position: 'absolute',
    right: 8,
    top: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deltaLoss: {
    backgroundColor: 'rgba(27,122,74,0.92)',
  },
  deltaGain: {
    backgroundColor: 'rgba(196,125,28,0.92)',
  },
  deltaText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
  copy: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 4,
  },
  title: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  meta: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
});