import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Ellipsis,
  Gift,
  Heart,
  Leaf,
  Mail,
  PersonStanding,
  Sprout,
  type LucideIcon,
} from 'lucide-react-native';
import {
  InstagramIcon,
  TikTokIcon,
  YouTubeIcon,
} from '@/src/features/coach/components/BrandIcons';
import {
  getTrainerProfile,
  type TrainerProfile,
} from '@/src/features/coach/data/trainerProfiles';
import { useTheme } from '@/src/theme/ThemeContext';
import { safePush } from '@/src/utils/safeNavigation';

const BG = '#070B07';
const CARD = '#0E150E';
const CARD_BORDER = 'rgba(160,200,120,0.14)';
const TILE = '#16221A';
const MUTED = 'rgba(255,255,255,0.62)';
const AVATAR = 132;

type LinkItem = {
  id: string;
  title: string;
  subtitle: string;
  Icon: LucideIcon;
};

const LINKS: LinkItem[] = [
  {
    id: 'coaching',
    title: 'Online Coaching',
    subtitle: '1:1 coaching & personalized plans',
    Icon: Dumbbell,
  },
  {
    id: 'programs',
    title: 'Workout Programs',
    subtitle: 'Home & gym programs',
    Icon: PersonStanding,
  },
  {
    id: 'nutrition',
    title: 'Nutrition Plans',
    subtitle: 'Healthy recipes & meal plans',
    Icon: Leaf,
  },
  {
    id: 'resources',
    title: 'Free Resources',
    subtitle: 'Guides, ebooks & checklists',
    Icon: Gift,
  },
  {
    id: 'favorites',
    title: 'My Favorites',
    subtitle: 'Products I personally use',
    Icon: Heart,
  },
];

/**
 * Coach link hub — hero, socials, link cards and newsletter signup.
 */
export function CoachHubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = id ? getTrainerProfile(id) : null;

  if (!profile) {
    return (
      <View style={[styles.root, styles.center]}>
        <Text style={styles.missing}>Coach not found</Text>
      </View>
    );
  }
  return <HubContent profile={profile} />;
}

function HubContent({ profile }: { profile: TrainerProfile }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');

  const firstName = profile.name.split(' ')[0];
  const handle = `fitwith${firstName.toLowerCase()}`;
  const heroH = Math.round(Math.min(width * 0.78, 360));

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else
      router.replace({ pathname: '/trainer/[id]', params: { id: profile.id } });
  };

  const openUrl = (url: string) =>
    Linking.openURL(url).catch(() =>
      Alert.alert('Unable to open link', 'Please try again later.'),
    );

  const socials: {
    key: string;
    label: string;
    icon: React.ReactNode;
    url: string;
  }[] = [
    {
      key: 'instagram',
      label: 'Instagram',
      icon: <InstagramIcon size={19} />,
      url: `https://instagram.com/${handle}`,
    },
    {
      key: 'tiktok',
      label: 'TikTok',
      icon: <TikTokIcon size={19} />,
      url: `https://www.tiktok.com/@${handle}`,
    },
    {
      key: 'youtube',
      label: 'YouTube',
      icon: <YouTubeIcon size={21} />,
      url: `https://youtube.com/@${handle}`,
    },
    {
      key: 'mail',
      label: 'Email',
      icon: <Mail size={19} color="#FFFFFF" strokeWidth={2} />,
      url: `mailto:hello@${handle}.com`,
    },
  ];

  const openLink = (item: LinkItem) => {
    if (item.id === 'coaching') {
      safePush({ pathname: '/trainer/[id]', params: { id: profile.id } });
      return;
    }
    Alert.alert(
      item.title,
      `${firstName}'s ${item.title.toLowerCase()} are coming soon.`,
    );
  };

  const subscribe = () => {
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      Alert.alert('Invalid email', 'Please enter a valid email address.');
      return;
    }
    setEmail('');
    Alert.alert(
      "You're subscribed! 🎉",
      `Weekly tips from ${firstName} will land in ${value}.`,
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 16) + 20,
        }}
      >
        <View style={{ height: heroH + insets.top }}>
          <Image
            source={profile.image}
            contentFit="cover"
            contentPosition="right top"
            style={StyleSheet.absoluteFill}
            accessibilityIgnoresInvertColors
          />
          <LinearGradient
            colors={[
              'rgba(7,11,7,0.55)',
              'rgba(7,11,7,0.25)',
              'rgba(7,11,7,0.85)',
              BG,
            ]}
            locations={[0, 0.35, 0.8, 1]}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(7,11,7,0.85)', 'rgba(7,11,7,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.7, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View style={[styles.identity, { marginTop: -(AVATAR * 1.25) }]}>
          <View style={[styles.avatarRing, { borderColor: colors.primary }]}>
            <Image
              source={profile.avatar}
              contentFit="cover"
              style={styles.avatar}
              accessibilityIgnoresInvertColors
            />
          </View>

          <View style={styles.nameRow}>
            <Text style={styles.name}>Fit With {firstName}</Text>
            <BadgeCheck
              size={22}
              color="#0A0A0A"
              fill={colors.primary}
              strokeWidth={2.2}
            />
          </View>
          <Text style={[styles.title, { color: colors.primary }]}>
            {profile.title}
          </Text>
          <Text style={styles.tagline}>
            Helping you build a stronger body,{'\n'}healthier mind, and better
            lifestyle.
          </Text>

          <View style={styles.socials}>
            {socials.map((s) => (
              <Pressable
                key={s.key}
                accessibilityRole="link"
                accessibilityLabel={`${firstName} on ${s.label}`}
                onPress={() => openUrl(s.url)}
                style={styles.socialBtn}
              >
                {s.icon}
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.links}>
          {LINKS.map((item, index) => (
            <LinkCard
              key={item.id}
              item={item}
              featured={index === 0}
              onPress={() => openLink(item)}
            />
          ))}

          <View style={styles.newsletter}>
            <Sprout size={20} color={colors.primary} strokeWidth={2.2} />
            <Text style={styles.newsTitle}>Join my newsletter</Text>
            <Text style={styles.newsSub}>Get weekly tips & motivation</Text>
            <View style={styles.newsRow}>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Your email address"
                placeholderTextColor="rgba(255,255,255,0.45)"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={subscribe}
                style={styles.newsInput}
              />
              <Pressable
                accessibilityRole="button"
                onPress={subscribe}
                style={[
                  styles.subscribeBtn,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text style={styles.subscribeText}>Subscribe</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        onPress={goBack}
        style={[styles.roundBtn, styles.backBtn, { top: insets.top + 10 }]}
      >
        <ChevronLeft size={20} color="#FFFFFF" strokeWidth={2.3} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="More options"
        hitSlop={8}
        onPress={() =>
          Alert.alert(`Fit With ${firstName}`, undefined, [
            {
              text: 'View coach profile',
              onPress: () =>
                safePush({
                  pathname: '/trainer/[id]',
                  params: { id: profile.id },
                }),
            },
            { text: 'Cancel', style: 'cancel' },
          ])
        }
        style={[styles.roundBtn, styles.moreBtn, { top: insets.top + 10 }]}
      >
        <Ellipsis size={20} color="#FFFFFF" strokeWidth={2.3} />
      </Pressable>
    </KeyboardAvoidingView>
  );
}

function LinkCard({
  item,
  featured,
  onPress,
}: {
  item: LinkItem;
  featured: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { Icon } = item;
  const fg = featured ? '#0A0A0A' : '#FFFFFF';

  const content = (
    <>
      <View
        style={[
          styles.linkIcon,
          { backgroundColor: featured ? 'rgba(255,255,255,0.35)' : TILE },
        ]}
      >
        <Icon
          size={22}
          color={featured ? '#0A0A0A' : colors.primary}
          strokeWidth={2.1}
        />
      </View>
      <View style={styles.linkText}>
        <Text style={[styles.linkTitle, { color: fg }]}>{item.title}</Text>
        <Text
          style={[
            styles.linkSub,
            { color: featured ? 'rgba(10,10,10,0.68)' : MUTED },
          ]}
        >
          {item.subtitle}
        </Text>
      </View>
      <ChevronRight size={20} color={fg} strokeWidth={2.3} />
    </>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${item.subtitle}`}
      onPress={onPress}
      style={[
        styles.linkCard,
        featured ? styles.linkFeatured : styles.linkPlain,
      ]}
    >
      {featured ? (
        <LinearGradient
          colors={[colors.primary, '#A9C93A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  missing: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  roundBtn: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(20,28,20,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtn: {
    left: 16,
  },
  moreBtn: {
    right: 16,
  },
  identity: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  avatarRing: {
    width: AVATAR + 10,
    height: AVATAR + 10,
    borderRadius: (AVATAR + 10) / 2,
    borderWidth: 3,
    padding: 2,
    backgroundColor: BG,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: AVATAR / 2,
  },
  nameRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 30,
    fontFamily: 'Inter_700Bold',
  },
  title: {
    marginTop: 4,
    fontSize: 14.5,
    lineHeight: 19,
    fontFamily: 'Inter_500Medium',
  },
  tagline: {
    marginTop: 10,
    color: 'rgba(255,255,255,0.86)',
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  socials: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 18,
  },
  socialBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: TILE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  links: {
    marginTop: 24,
    paddingHorizontal: 18,
    gap: 12,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  linkPlain: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  linkFeatured: {
    borderWidth: 1,
    borderColor: 'rgba(226,241,99,0.6)',
  },
  linkIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    flex: 1,
  },
  linkTitle: {
    fontSize: 15.5,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  linkSub: {
    marginTop: 2,
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  newsletter: {
    marginTop: 4,
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  newsTitle: {
    marginTop: 6,
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_600SemiBold',
  },
  newsSub: {
    marginTop: 2,
    color: MUTED,
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  newsRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 8,
  },
  newsInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: TILE,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: 'Inter_400Regular',
  },
  subscribeBtn: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subscribeText: {
    color: '#0A0A0A',
    fontSize: 13.5,
    fontFamily: 'Inter_700Bold',
  },
});
