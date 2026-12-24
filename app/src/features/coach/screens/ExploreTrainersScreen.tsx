import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Activity,
  ChevronLeft,
  Flame,
  PersonStanding,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { TrainerCard } from '@/src/features/coach/components/TrainerCard';
import { TrainerDeck } from '@/src/features/coach/components/TrainerDeck';
import { NearbyTrainerCard } from '@/src/features/coach/components/NearbyTrainerCard';
import {
  NEARBY_TRAINERS,
  TRAINERS,
  TRAINER_FILTERS,
  type TrainerCategory,
} from '@/src/features/coach/data/trainers';
import { mixHex, washForTheme, washIsDark } from '@/src/features/coach/utils/trainerWash';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import { safeNavigate } from '@/src/utils/safeNavigation';

const H_PAD = 20;
const DECK_PAD = 10;
const GRIPPER_RATIO = 629 / 801;
const TAB_BAR_SPACE = 110;

type Filter = (typeof TRAINER_FILTERS)[number];

/**
 * Get Coach tab — search, category chips and a peeking carousel of trainers.
 */
export function ExploreTrainersScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [showAll, setShowAll] = useState(false);
  const [deckIndex, setDeckIndex] = useState(0);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [focused, setFocused] = useState(true);
  const { refreshControl } = usePullToRefresh(() => setDeckIndex(0));

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const deckWidth = Math.min(width - DECK_PAD * 2, 460);

  const trainers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TRAINERS.filter((t) => {
      if (filter !== 'All' && !t.categories.includes(filter)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.specialties.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [query, filter]);

  const nearby = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NEARBY_TRAINERS.filter((t) => {
      if (filter !== 'All' && !t.categories.includes(filter)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.specialty.toLowerCase().includes(q)
      );
    });
  }, [query, filter]);

  const hasResults = trainers.length + nearby.length > 0;

  const surface = isDark ? colors.card : '#FFFFFF';
  const accent = isDark ? colors.primary : '#5E6B00';
  const featured =
    !showAll && trainers.length > 0
      ? trainers[Math.min(deckIndex, trainers.length - 1)]
      : null;
  const targetWash = featured
    ? washForTheme(featured.tone, isDark, colors.background)
    : colors.background;
  const [fade] = useState(() => new Animated.Value(1));
  const [washPair, setWashPair] = useState({ from: targetWash, to: targetWash });
  const washReady = useRef(false);

  if (targetWash !== washPair.to) {
    setWashPair({ from: washPair.to, to: targetWash });
  }

  useEffect(() => {
    if (!washReady.current) {
      washReady.current = true;
      return;
    }
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 460,
      useNativeDriver: true,
    }).start();
  }, [fade, washPair.to]);

  const headerOnDark = washIsDark(washPair.to);
  const headerText = headerOnDark ? '#FFFFFF' : colors.text;
  const washHeight = insets.top + 280;
  const mixedSurface = featured ? mixHex(surface, washPair.to, isDark ? 0.22 : 0.16) : surface;
  const mixedBorder = featured ? mixHex(isDark ? '#3A3A3C' : '#E4E4E4', washPair.to, 0.28) : colors.border;

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View pointerEvents="none" style={[styles.wash, { height: washHeight }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: washPair.from }]} />
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: washPair.to, opacity: fade }]}
        />
        <LinearGradient
          colors={[washPair.from, colors.background]}
          style={styles.washFade}
        />
        <Animated.View style={[styles.washFade, { opacity: fade }]}>
          <LinearGradient
            colors={[washPair.to, colors.background]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
      <StatusBar style={headerOnDark ? 'light' : 'dark'} animated />

      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={() => safeNavigate('/(tabs)/home')}
          style={[
            styles.backBtn,
            {
              backgroundColor: headerOnDark
                ? 'rgba(255,255,255,0.14)'
                : isDark
                  ? colors.surfaceElevated
                  : colors.chip,
              borderColor: headerOnDark ? 'rgba(255,255,255,0.22)' : colors.border,
            },
          ]}
        >
          <ChevronLeft size={20} color={headerText} strokeWidth={2.2} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: headerText }]}>
          Explore Trainers
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        scrollEnabled={scrollEnabled}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 14) + TAB_BAR_SPACE,
        }}
      >
        <View
          style={[
            styles.search,
            {
              backgroundColor: mixedSurface,
              borderColor: mixedBorder,
              shadowOpacity: isDark ? 0 : 0.06,
            },
          ]}
        >
          <Search size={19} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setDeckIndex(0);
            }}
            placeholder="Search trainers or specialties..."
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => {
                setQuery('');
                setDeckIndex(0);
              }}
            >
              <X size={18} color={colors.textMuted} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filters"
            hitSlop={8}
            onPress={() =>
              Alert.alert(
                'Filters',
                'Advanced filters (price, rating, availability) are coming soon.',
              )
            }
          >
            <SlidersHorizontal size={19} color={colors.text} strokeWidth={2} />
          </Pressable>
        </View>

        {hasResults ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {TRAINER_FILTERS.map((item) => {
              const active = item === filter;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setFilter(item);
                    setDeckIndex(0);
                  }}
                  style={[
                    styles.chip,
                    active
                      ? {
                          backgroundColor: colors.primary,
                          borderColor: colors.primary,
                        }
                      : {
                          backgroundColor: mixedSurface,
                          borderColor: mixedBorder,
                        },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: active ? colors.primaryForeground : colors.text,
                        fontFamily: active
                          ? 'Inter_600SemiBold'
                          : 'Inter_500Medium',
                      },
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {trainers.length > 0 ? (
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {showAll ? 'All Trainers' : 'Featured Trainers'}
            </Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setShowAll((v) => !v)}
            >
              <Text style={[styles.seeAll, { color: accent }]}>
                {showAll ? 'SHOW LESS' : 'SEE ALL'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {trainers.length === 0 && !hasResults ? (
          <NoResults
            query={query.trim()}
            filter={filter}
            onPickCategory={(category) => {
              setQuery('');
              setFilter(category);
              setDeckIndex(0);
            }}
          />
        ) : trainers.length === 0 ? null : showAll ? (
          <View style={styles.grid}>
            {trainers.map((trainer) => (
              <TrainerCard
                key={trainer.id}
                trainer={trainer}
                width={width - H_PAD * 2}
                height={Math.round((width - H_PAD * 2) * 0.9)}
              />
            ))}
          </View>
        ) : (
          <View style={styles.deck}>
            <TrainerDeck
              trainers={trainers}
              width={deckWidth}
              index={Math.min(deckIndex, trainers.length - 1)}
              onIndexChange={setDeckIndex}
              onSwipeActive={(active) => setScrollEnabled(!active)}
              autoPlay={focused}
            />
          </View>
        )}

        {nearby.length > 0 ? (
          <>
            <View style={[styles.sectionHead, styles.nearbyHead]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Top Rated Near You
              </Text>
            </View>
            <View style={styles.nearbyList}>
              {nearby.map((trainer) => (
                <NearbyTrainerCard
                  key={trainer.id}
                  trainer={trainer}
                  width={width - H_PAD * 2}
                />
              ))}
            </View>
          </>
        ) : null}

        <TransformationStories width={width} />
      </ScrollView>
    </View>
  );
}

const TRANSFORMATION_STORIES = [
  {
    name: 'Cipun, 25yrs',
    result: 'Lost 25kgs in 5 months',
    quote: '“With FitZen, I didn’t just lose weight, I gained strength & confidence.”',
    before: require('../../../../assets/images/stats/gallery/pullup.jpg'),
    after: require('../../../../assets/images/stats/gallery/deadlift.jpg'),
  },
  {
    name: 'Maya, 29yrs',
    result: 'Built a stronger routine',
    quote: '“Small steps and the right support helped me feel stronger every week.”',
    before: require('../../../../assets/images/stats/gallery/run.jpg'),
    after: require('../../../../assets/images/stats/gallery/squat.jpg'),
  },
];

function TransformationStories({ width }: { width: number }) {
  const { colors } = useTheme();
  const cardWidth = Math.min(width - 88, 420);

  return (
    <View style={styles.storiesSection}>
      <Text style={[styles.storiesTitle, { color: colors.text }]}>
        Coaches Deliver Results. This{ '\n' }could be You.
      </Text>
      <Text style={[styles.storiesSubtitle, { color: colors.textMuted }]}>
        Explore these incredible real-life stories to ignite{ '\n' }
        your inspiration.
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.storiesRail}
        snapToInterval={cardWidth + 16}
        decelerationRate="fast"
      >
        {TRANSFORMATION_STORIES.map((story) => (
          <View key={story.name} style={[styles.storyCard, { width: cardWidth }]}>
            <View style={[styles.storyPhotos, { height: cardWidth * 1.04 }]}>
              {[story.before, story.after].map((source, index) => (
                <View key={index} style={styles.storyPhotoPane}>
                  <Image source={source} contentFit="cover" style={styles.storyPhoto} />
                  <View pointerEvents="none" style={styles.photoBottomFade}>
                    <View style={[styles.fadeBand, { backgroundColor: 'rgba(0,0,0,0.04)' }]} />
                    <View style={[styles.fadeBand, { backgroundColor: 'rgba(0,0,0,0.09)' }]} />
                    <View style={[styles.fadeBand, { backgroundColor: 'rgba(0,0,0,0.17)' }]} />
                    <View style={[styles.fadeBand, { backgroundColor: 'rgba(0,0,0,0.29)' }]} />
                    <View style={[styles.fadeBand, { backgroundColor: 'rgba(0,0,0,0.44)' }]} />
                  </View>
                  <Text style={styles.photoLabel}>{index === 0 ? 'Before' : 'After'}</Text>
                </View>
              ))}
            </View>
            <View style={styles.storyCopy}>
              <Text style={styles.storyResult}>
                <Text style={styles.storyResultGreen}>{story.result.split(' ')[0]}</Text>
                {' '}
                <Text style={styles.storyResultWhite}>{story.result.split(' ')[1]}</Text>
                {' '}
                <Text style={styles.storyResultGreen}>{story.result.split(' ').slice(2).join(' ')}</Text>
              </Text>
              <Text style={styles.storyQuote}>{story.quote}</Text>
              <Text style={styles.storyName}>– {story.name}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const SUGGESTIONS: { category: TrainerCategory; Icon: LucideIcon }[] = [
  { category: 'HIIT', Icon: Flame },
  { category: 'Yoga', Icon: PersonStanding },
  { category: 'Pilates', Icon: Activity },
];

function NoResults({
  query,
  filter,
  onPickCategory,
}: {
  query: string;
  filter: Filter;
  onPickCategory: (category: TrainerCategory) => void;
}) {
  const { colors, isDark } = useTheme();
  const message = query
    ? `No result found for “${query}”\nPlease find another keyword or browse categories below.`
    : `No ${filter} coaches available right now.\nPlease browse other categories below.`;

  return (
    <View style={styles.empty}>
      <Image
        source={require('../../../../assets/images/coach/no-result-gripper.png')}
        contentFit="contain"
        style={styles.emptyImage}
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        No result found
      </Text>
      <Text style={[styles.emptyText, { color: colors.textMuted }]}>
        {message}
      </Text>
      <View style={styles.emptyChips}>
        {SUGGESTIONS.filter((s) => s.category !== filter || query).map(
          ({ category, Icon }) => (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={`Browse ${category} coaches`}
              onPress={() => onPickCategory(category)}
              style={[
                styles.emptyChip,
                {
                  borderColor: isDark ? 'rgba(255,255,255,0.18)' : '#DADADA',
                  backgroundColor: isDark ? colors.card : '#FFFFFF',
                },
              ]}
            >
              <Icon size={15} color={colors.text} strokeWidth={2} />
              <Text style={[styles.emptyChipText, { color: colors.text }]}>
                {category}
              </Text>
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  wash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  washFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    zIndex: 1,
  },
  scroll: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
  },
  headerSpacer: {
    width: 42,
  },
  search: {
    marginTop: 28,
    marginHorizontal: H_PAD,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000000',
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 14.5,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
  },
  chips: {
    paddingHorizontal: H_PAD,
    paddingTop: 18,
    gap: 10,
  },
  chip: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    lineHeight: 18,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD,
    marginTop: 30,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
  },
  seeAll: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    fontFamily: 'Inter_700Bold',
  },
  nearbyHead: {
    marginTop: 34,
    marginBottom: 16,
  },
  nearbyList: {
    paddingHorizontal: H_PAD,
    gap: 16,
  },
  storiesSection: {
    marginTop: 54,
    paddingBottom: 16,
  },
  storiesTitle: {
    paddingHorizontal: 28,
    fontSize: 24,
    lineHeight: 31,
    textAlign: 'center',
    fontFamily: 'Inter_700Bold',
  },
  storiesSubtitle: {
    marginTop: 12,
    marginBottom: 24,
    paddingHorizontal: 20,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
  },
  storiesRail: {
    paddingHorizontal: 24,
    gap: 16,
  },
  storyCard: {
    overflow: 'hidden',
    borderRadius: 28,
    backgroundColor: '#101010',
  },
  storyPhotos: {
    flexDirection: 'row',
  },
  storyPhotoPane: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  storyPhoto: {
    width: '100%',
    height: '100%',
  },
  photoBottomFade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
    justifyContent: 'flex-end',
  },
  fadeBand: {
    flex: 1,
  },
  photoLabel: {
    position: 'absolute',
    bottom: 18,
    alignSelf: 'center',
    color: '#FFFFFF',
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowRadius: 8,
  },
  storyCopy: {
    minHeight: 236,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 26,
    backgroundColor: '#101010',
  },
  storyResult: {
    color: '#00C98B',
    fontSize: 20,
    lineHeight: 27,
    fontFamily: 'Inter_700Bold',
  },
  storyResultWhite: {
    color: '#FFFFFF',
  },
  storyResultGreen: {
    color: '#00C98B',
  },
  storyQuote: {
    marginTop: 20,
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'Inter_400Regular',
  },
  storyName: {
    marginTop: 22,
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 21,
    fontFamily: 'Inter_400Regular',
  },
  deck: {
    paddingHorizontal: DECK_PAD,
    alignItems: 'center',
  },
  grid: {
    paddingHorizontal: H_PAD,
    gap: 16,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 36,
    paddingHorizontal: 28,
  },
  emptyImage: {
    width: 170,
    height: 170 / GRIPPER_RATIO,
    marginBottom: 30,
  },
  emptyTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
  },
  emptyText: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  emptyChips: {
    marginTop: 22,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  emptyChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyChipText: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
  },
});

