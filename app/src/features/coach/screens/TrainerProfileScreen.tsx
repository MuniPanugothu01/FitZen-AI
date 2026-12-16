import { useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Award,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Star,
  UserRound,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react-native';
import { TileMapPreview } from '@/src/features/coach/components/TileMapPreview';
import {
  getTrainerProfile,
  type TrainerProfile,
} from '@/src/features/coach/data/trainerProfiles';
import { useTheme } from '@/src/theme/ThemeContext';
import { safePush } from '@/src/utils/safeNavigation';

const H_PAD = 20;
const STAR = '#FFC83D';
const IN_PERSON_COLOR = '#2BA5B5';
const ONLINE_COLOR = '#34A853';

type SessionType = 'in-person' | 'online';

const SESSION_OPTIONS: {
  id: SessionType;
  title: string;
  subtitle: string;
  Icon: LucideIcon;
  color: string;
}[] = [
  {
    id: 'in-person',
    title: 'In Person',
    subtitle: 'Personalized workout plan',
    Icon: UserRound,
    color: IN_PERSON_COLOR,
  },
  {
    id: 'online',
    title: 'Online',
    subtitle: 'Live video sessions, anywhere',
    Icon: Video,
    color: ONLINE_COLOR,
  },
];

/**
 * Trainer profile — hero photo, stats, about, session type, location, booking.
 */
export function TrainerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = id ? getTrainerProfile(id) : null;

  if (!profile) return <MissingTrainer />;
  return <ProfileContent profile={profile} />;
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/coach');
}

function ProfileContent({ profile }: { profile: TrainerProfile }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const [session, setSession] = useState<SessionType>('in-person');

  const heroH = Math.round(Math.min(width * 1.12, 520));
  const accent = isDark ? colors.primary : '#5E6B00';
  const surface = isDark ? colors.card : '#FFFFFF';
  const bottomBarH = 76 + Math.max(insets.bottom, 12);

  const openMaps = () => {
    const { lat, lng } = profile.location;
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    Linking.openURL(url).catch(() =>
      Alert.alert('Unable to open maps', 'Please try again later.'),
    );
  };

  const book = () => {
    const where =
      session === 'in-person'
        ? `at ${profile.location.name}`
        : 'as a live online session';
    Alert.alert(
      'Booking request sent',
      `Your ${session === 'in-person' ? 'in-person' : 'online'} session with ${profile.name} ${where} has been requested.\n\n$${profile.pricePerHour}/hr · ${profile.name.split(' ')[0]} will confirm a time shortly.`,
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.statusBar} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomBarH + 24 }}
      >
        <View style={{ height: heroH }}>
          <Image
            source={profile.image}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            transition={200}
            accessibilityIgnoresInvertColors
          />
          <LinearGradient
            colors={
              isDark
                ? ['rgba(0,0,0,0.85)', 'rgba(0,0,0,0)']
                : ['rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']
            }
            style={[styles.topFade, { height: insets.top + 90 }]}
          />
          <LinearGradient
            colors={[
              'transparent',
              isDark ? 'rgba(0,0,0,0.55)' : 'rgba(245,245,245,0.55)',
              colors.background,
            ]}
            locations={[0, 0.55, 1]}
            style={styles.bottomFade}
          />

          <View style={[styles.heroInfo, { paddingHorizontal: H_PAD }]}>
            <Text style={[styles.name, { color: colors.text }]}>
              {profile.name}
            </Text>
            <View style={styles.titleRow}>
              <BadgeCheck
                size={20}
                color={isDark ? colors.primaryForeground : '#FFFFFF'}
                fill={accent}
                strokeWidth={2.2}
              />
              <Text style={[styles.titleText, { color: accent }]}>
                {profile.title}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.stats}>
          <StatCard
            Icon={Star}
            iconFill
            value={profile.rating.toFixed(1)}
            label="Rating"
            accent={accent}
            surface={surface}
          />
          <StatCard
            Icon={Award}
            value={`${profile.experienceYears} Yrs`}
            label="Experience"
            accent={accent}
            surface={surface}
          />
          <StatCard
            Icon={Users}
            value={profile.clients}
            label="Clients"
            accent={accent}
            surface={surface}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            About
          </Text>
          <Text style={[styles.about, { color: colors.textMuted }]}>
            {profile.about}
          </Text>
          <View style={styles.tags}>
            {profile.specialties.map((tag) => (
              <View
                key={tag}
                style={[
                  styles.tag,
                  { backgroundColor: surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.tagText, { color: colors.text }]}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${profile.name}'s coach page`}
            onPress={() =>
              safePush({
                pathname: '/coach-hub/[id]',
                params: { id: profile.id },
              })
            }
            style={[
              styles.profileCard,
              { backgroundColor: surface, borderColor: colors.border },
            ]}
          >
            <Image
              source={profile.avatar}
              contentFit="cover"
              style={[styles.avatar, { borderColor: colors.primary }]}
              accessibilityIgnoresInvertColors
            />
            <View style={styles.profileText}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {profile.name}
              </Text>
              <Text style={[styles.profileSub, { color: colors.textMuted }]}>
                {profile.title}
              </Text>
            </View>
            <View style={styles.reviewPill}>
              <Star size={13} color={STAR} fill={STAR} strokeWidth={0} />
              <Text style={styles.reviewPillText}>
                {profile.rating.toFixed(1)}
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.textMuted}
              strokeWidth={2.3}
            />
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Choose Session type
          </Text>
          <View style={styles.options}>
            {SESSION_OPTIONS.map((option) => (
              <SessionOption
                key={option.id}
                option={option}
                selected={session === option.id}
                onPress={() => setSession(option.id)}
                surface={surface}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Location Preference
            </Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="View on Google Maps"
              hitSlop={8}
              onPress={openMaps}
              style={styles.viewMap}
            >
              <Text style={[styles.viewMapText, { color: accent }]}>
                View Map
              </Text>
              <ChevronRight size={16} color={accent} strokeWidth={2.4} />
            </Pressable>
          </View>

          {session === 'in-person' ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${profile.location.name} in Google Maps`}
                onPress={openMaps}
              >
                <TileMapPreview
                  lat={profile.location.lat}
                  lng={profile.location.lng}
                />
              </Pressable>
              <View
                style={[
                  styles.locationRow,
                  { backgroundColor: surface, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.locationIcon,
                    { backgroundColor: colors.chip },
                  ]}
                >
                  <MapPin size={18} color={colors.text} strokeWidth={2.2} />
                </View>
                <View style={styles.profileText}>
                  <Text style={[styles.locationName, { color: colors.text }]}>
                    {profile.location.name}
                  </Text>
                  <Text
                    style={[styles.profileSub, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {profile.location.address}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <View
              style={[
                styles.locationRow,
                { backgroundColor: surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[styles.locationIcon, { backgroundColor: ONLINE_COLOR }]}
              >
                <Video size={18} color="#FFFFFF" strokeWidth={2.2} />
              </View>
              <View style={styles.profileText}>
                <Text style={[styles.locationName, { color: colors.text }]}>
                  Anywhere, live on video
                </Text>
                <Text style={[styles.profileSub, { color: colors.textMuted }]}>
                  You&apos;ll get a secure call link after booking.
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        onPress={goBack}
        style={[
          styles.backBtn,
          {
            top: insets.top + 14,
            backgroundColor: 'rgba(255,255,255,0.92)',
            borderColor: 'rgba(0,0,0,0.08)',
          },
        ]}
      >
        <ChevronLeft size={20} color="#111111" strokeWidth={2.3} />
      </Pressable>

      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <View>
          <Text style={[styles.priceLabel, { color: colors.textMuted }]}>
            Price
          </Text>
          <Text style={[styles.price, { color: colors.text }]}>
            ${profile.pricePerHour}
            <Text style={[styles.perHour, { color: colors.textMuted }]}>
              /hr
            </Text>
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Book ${profile.name}`}
          onPress={book}
          style={[styles.bookBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.bookText, { color: colors.primaryForeground }]}>
            Book Coach
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function StatCard({
  Icon,
  iconFill,
  value,
  label,
  accent,
  surface,
}: {
  Icon: LucideIcon;
  iconFill?: boolean;
  value: string;
  label: string;
  accent: string;
  surface: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.statCard,
        { backgroundColor: surface, borderColor: colors.border },
      ]}
    >
      <Icon
        size={22}
        color={accent}
        fill={iconFill ? accent : 'transparent'}
        strokeWidth={2}
      />
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
    </View>
  );
}

function SessionOption({
  option,
  selected,
  onPress,
  surface,
}: {
  option: (typeof SESSION_OPTIONS)[number];
  selected: boolean;
  onPress: () => void;
  surface: string;
}) {
  const { colors, isDark } = useTheme();
  const { Icon } = option;
  const selectedBg = isDark ? 'rgba(226,241,99,0.10)' : 'rgba(226,241,99,0.22)';

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${option.title}, ${option.subtitle}`}
      onPress={onPress}
      style={[
        styles.option,
        {
          backgroundColor: selected ? selectedBg : surface,
          borderColor: selected
            ? isDark
              ? colors.primary
              : '#C9D94A'
            : colors.border,
        },
      ]}
    >
      <View style={[styles.optionIcon, { backgroundColor: option.color }]}>
        <Icon size={22} color="#FFFFFF" strokeWidth={2.2} />
      </View>
      <View style={styles.profileText}>
        <Text style={[styles.optionTitle, { color: colors.text }]}>
          {option.title}
        </Text>
        <Text style={[styles.profileSub, { color: colors.textMuted }]}>
          {option.subtitle}
        </Text>
      </View>
      <View
        style={[
          styles.radio,
          {
            borderColor: selected ? colors.text : colors.textMuted,
            backgroundColor: isDark ? 'transparent' : '#FFFFFF',
          },
        ]}
      >
        {selected ? (
          <View style={[styles.radioDot, { backgroundColor: colors.text }]} />
        ) : null}
      </View>
    </Pressable>
  );
}

function MissingTrainer() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.root,
        styles.missing,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Trainer not found
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={goBack}
        style={[styles.bookBtn, { backgroundColor: colors.primary }]}
      >
        <Text style={[styles.bookText, { color: colors.primaryForeground }]}>
          Back to trainers
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
  },
  heroInfo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 6,
  },
  name: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: 'Inter_700Bold',
  },
  titleRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  titleText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  backBtn: {
    position: 'absolute',
    left: 18,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: H_PAD,
    marginTop: 20,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
  },
  statValue: {
    marginTop: 4,
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
  statLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  section: {
    paddingHorizontal: H_PAD,
    marginTop: 26,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
  },
  about: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
  },
  tags: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
  },
  profileText: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
  profileSub: {
    marginTop: 2,
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  reviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#111111',
  },
  reviewPillText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    lineHeight: 16,
    fontFamily: 'Inter_700Bold',
  },
  options: {
    marginTop: 14,
    gap: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_600SemiBold',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  viewMap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewMapText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  locationRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  locationIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationName: {
    fontSize: 14.5,
    lineHeight: 19,
    fontFamily: 'Inter_600SemiBold',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  priceLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  price: {
    fontSize: 24,
    lineHeight: 30,
    fontFamily: 'Inter_700Bold',
  },
  perHour: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  bookBtn: {
    height: 54,
    paddingHorizontal: 38,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookText: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
  missing: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
});
