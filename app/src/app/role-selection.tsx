import { useEffect, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Check, ChevronRight, Dumbbell, UserRound } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { LOGIN_ROUTE } from '@/src/features/auth/utils/launchRoute';
import { resolveUserStartRoute } from '@/src/features/auth/utils/postAuthRoute';

const USER_ROUTE = '/(onboarding)/fitness-goal' as const;
const COACH_ROUTE = '/coaches' as const;
const USER_IMAGE = require('@/assets/images/role/fitness-user.png');
const COACH_IMAGE = require('@/assets/images/role/fitness-coach.png');

export default function RoleSelectionRoute() {
  const { status, user } = useAuth();
  const userId = user?.id;
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [selectedRole, setSelectedRole] = useState<'user' | 'coach'>('user');
  const compact = height < 760;
  const horizontal = Math.max(16, Math.min(22, width * 0.045));
  const cardHeight = compact ? 200 : 220;
  const imagePop = compact ? 22 : 28;
  const cardInner = width - horizontal * 2;
  const userImageWidth = Math.min(Math.round((cardHeight + imagePop) * (580 / 757)), Math.round(cardInner * 0.5));
  const coachImageWidth = Math.round(cardInner * 0.44);

  useEffect(() => {
    if (status === 'signedOut') router.replace(LOGIN_ROUTE);
  }, [status]);

  if (status === 'restoring') return <View style={styles.root} />;
  if (status === 'signedOut') return <Redirect href={LOGIN_ROUTE} />;

  const startUser = async () => {
    if (!userId) return router.replace(USER_ROUTE);
    router.replace(await resolveUserStartRoute(userId));
  };
  const joinAsCoach = () => router.replace(COACH_ROUTE);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={[styles.header, { paddingTop: insets.top + 6, paddingHorizontal: horizontal }]}>
        <View style={styles.brand}>
          <RunnerMark />
          <Text style={styles.brandName}>FitZen AI</Text>
        </View>
        <Pressable onPress={startUser} accessibilityRole="button" accessibilityLabel="Skip role selection">
          <View style={styles.skip}>
            <Text style={styles.skipText}>Skip</Text>
            <ChevronRight color="#E8ECE9" size={14} strokeWidth={2.4} />
          </View>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: horizontal, paddingBottom: 18 },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[styles.intro, compact && styles.introCompact]}>
          <Text style={[styles.title, compact && styles.titleCompact]}>Welcome to</Text>
          <Text style={[styles.titleBrand, compact && styles.titleBrandCompact]}>
            FitZen <Text style={styles.brandAccent}>AI</Text>
          </Text>
          <Text style={styles.subtitle}>Choose how you want to use FitZen AI.</Text>
        </View>

        <RoleCard
          selected={selectedRole === 'user'}
          compact={compact}
          cardHeight={cardHeight}
          imagePop={imagePop}
          imageWidth={userImageWidth}
          image={USER_IMAGE}
          imageLabel="Fitness user holding a shaker"
          badge="Fitness User"
          badgeColor="#12A57A"
          icon={<UserRound color="#FFFFFF" size={12} fill="#FFFFFF" />}
          title="I'm here to get fit"
          description="Track nutrition, follow workouts and achieve your fitness goals."
          action="Continue as User"
          primary
          onSelect={() => setSelectedRole('user')}
          onContinue={startUser}
        />
        <RoleCard
          selected={selectedRole === 'coach'}
          compact={compact}
          cardHeight={cardHeight}
          imagePop={imagePop}
          imageWidth={coachImageWidth}
          image={COACH_IMAGE}
          imageLabel="Fitness coach with arms crossed"
          badge="Coach / Trainer"
          badgeColor="#1C78E6"
          icon={<Dumbbell color="#FFFFFF" size={12} />}
          title="I'm a Fitness Coach"
          description="Join our platform, manage clients and grow your coaching business."
          action="Join as Coach"
          primary={false}
          onSelect={() => setSelectedRole('coach')}
          onContinue={joinAsCoach}
        />

      </ScrollView>

      <View style={[styles.bottomBar, { paddingHorizontal: horizontal, paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.trustRow}>
          <View style={styles.trustLine} />
          <TrustShield />
          <View>
            <Text style={styles.trustTitle}>A Trusted Fitness Community</Text>
            <Text style={styles.trustSub}>Train  ·  Coach  ·  Transform</Text>
          </View>
          <View style={styles.trustLine} />
        </View>
        <Pressable
          onPress={selectedRole === 'user' ? startUser : joinAsCoach}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <View style={styles.continueButton}>
            <Text style={styles.continueText}>Continue</Text>
            <ArrowRight size={18} color="#142006" strokeWidth={2.6} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

function RoleCard({
  selected,
  compact,
  cardHeight,
  imagePop,
  imageWidth,
  image,
  imageLabel,
  badge,
  badgeColor,
  icon,
  title,
  description,
  action,
  primary,
  onSelect,
  onContinue,
}: {
  selected: boolean;
  compact: boolean;
  cardHeight: number;
  imagePop: number;
  imageWidth: number;
  image: number;
  imageLabel: string;
  badge: string;
  badgeColor: string;
  icon: ReactNode;
  title: string;
  description: string;
  action: string;
  primary: boolean;
  onSelect: () => void;
  onContinue: () => void;
}) {
  const wellHeight = cardHeight + imagePop;

  return (
    <View style={[styles.cardWrap, { paddingTop: imagePop }]}>
      <Pressable
        onPress={onSelect}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        style={[styles.card, { height: cardHeight }, selected ? styles.selectedCard : styles.coachCard]}
      >
        <View style={{ width: imageWidth }} />
        <View style={[styles.cardContent, compact && styles.cardContentCompact]}>
          <View style={[styles.badge, { backgroundColor: badgeColor }]}>
            {icon}
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
          <Text numberOfLines={1} style={[styles.cardTitle, compact && styles.cardTitleCompact]}>
            {title}
          </Text>
          <Text numberOfLines={3} style={[styles.cardDescription, compact && styles.cardDescriptionCompact]}>
            {description}
          </Text>
          <Pressable
            onPress={onContinue}
            accessibilityRole="button"
            accessibilityLabel={action}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <View style={[styles.action, primary ? styles.primaryAction : styles.secondaryAction]}>
              <Text numberOfLines={1} style={[styles.actionText, primary && styles.primaryActionText]}>{action}</Text>
              <ArrowRight size={16} color={primary ? '#142006' : '#FFFFFF'} strokeWidth={2.6} />
            </View>
          </Pressable>
        </View>
        <View
          pointerEvents="none"
          style={[styles.imageWell, { width: imageWidth, height: wellHeight, top: -imagePop }]}
        >
          <Image
            source={image}
            style={{ width: imageWidth, height: wellHeight }}
            contentFit="cover"
            contentPosition="top"
            accessibilityLabel={imageLabel}
          />
        </View>
      </Pressable>
      {selected ? (
        <View pointerEvents="none" style={[styles.selection, { top: imagePop - 12 }]}>
          <Check color="#143008" size={18} strokeWidth={3.2} />
        </View>
      ) : null}
    </View>
  );
}

function RunnerMark() {
  return (
    <Svg width={28} height={24} viewBox="0 0 28 24" accessibilityLabel="FitZen runner logo">
      <Circle cx="19.5" cy="3.4" r="2.7" fill="#C6F53A" />
      <Path
        d="M14.4 7.2 10.8 11l-4.4 1.1-3.2 3.1m9.3-7.6 4.3 1.4 3.2 3.5 4.5 1.1m-10.6-5.2-2.1 5.8-4.4 2.9-4.4 4m9-6.9 3.4 3.1-.5 5.4m-7.5-11.1 3.1-4.3 4.1-1.1"
        fill="none"
        stroke="#C6F53A"
        strokeWidth="2.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TrustShield() {
  return (
    <Svg width={28} height={32} viewBox="0 0 28 32" accessibilityLabel="Trusted community shield">
      <Path d="M14 1.5 25.5 6v8.2c0 7.2-4.6 12.4-11.5 15.3C7.1 26.6 2.5 21.4 2.5 14.2V6L14 1.5Z" fill="#1FA34A" />
      <Path d="M14 4.2 22.6 7.6v6.4c0 5.6-3.5 9.7-8.6 12.1-5.1-2.4-8.6-6.5-8.6-12.1V7.6L14 4.2Z" fill="#2FCB5A" />
      <Path d="M9.2 15.4 12.4 18.6 19 11.6" stroke="#F4FFE8" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#020605' },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2, paddingBottom: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandName: { color: '#FFFFFF', fontSize: 16, fontFamily: 'Inter_700Bold' },
  brandAccent: { color: '#C6F53A' },
  skip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3A403E',
    backgroundColor: '#141816',
  },
  skipText: { color: '#F2F4F3', fontSize: 12, fontFamily: 'Inter_500Medium' },
  scroll: { flex: 1, flexShrink: 1 },
  content: { flexGrow: 1 },
  intro: { alignItems: 'center', marginTop: 16, marginBottom: 12 },
  introCompact: { marginTop: 12, marginBottom: 14 },
  title: { color: '#FFFFFF', fontSize: 28, lineHeight: 32, fontFamily: 'Inter_700Bold' },
  titleCompact: { fontSize: 24, lineHeight: 28 },
  titleBrand: { color: '#FFFFFF', fontSize: 34, lineHeight: 40, fontStyle: 'italic', fontFamily: 'Inter_700Bold', marginTop: 2 },
  titleBrandCompact: { fontSize: 30, lineHeight: 34 },
  subtitle: { color: '#C5C8C6', fontSize: 14, marginTop: 8, fontFamily: 'Inter_400Regular' },
  cardWrap: { marginBottom: 10, position: 'relative', overflow: 'visible' },
  card: { borderRadius: 28, borderWidth: 1.5, overflow: 'visible', flexDirection: 'row' },
  selectedCard: {
    backgroundColor: '#17191E',
    borderColor: '#C6F53A',
    shadowColor: '#C6F53A',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  coachCard: { backgroundColor: '#17191E', borderColor: '#3C4046' },
  imageWell: {
    position: 'absolute',
    left: 2,
    overflow: 'hidden',
    borderBottomLeftRadius: 26,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  cardContent: { flex: 1, paddingTop: 16, paddingBottom: 14, paddingRight: 14, paddingLeft: 8, alignItems: 'stretch', zIndex: 2 },
  cardContentCompact: { paddingTop: 12, paddingBottom: 12, paddingRight: 12 },
  badge: { flexDirection: 'row', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, alignItems: 'center', alignSelf: 'flex-start', marginBottom: 8 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  cardTitle: { color: '#FFFFFF', fontSize: 16, lineHeight: 20, fontFamily: 'Inter_700Bold', marginBottom: 4 },
  cardTitleCompact: { fontSize: 15, lineHeight: 18 },
  cardDescription: { color: '#D5D7D6', fontSize: 12, lineHeight: 16, fontFamily: 'Inter_400Regular', marginBottom: 10 },
  cardDescriptionCompact: { fontSize: 11, lineHeight: 14 },
  action: {
    marginTop: 'auto',
    height: 42,
    borderRadius: 21,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  primaryAction: { backgroundColor: '#C6F53A' },
  secondaryAction: { backgroundColor: '#2C3136', borderWidth: 1.5, borderColor: '#D5D8DC' },
  actionText: { color: '#FFFFFF', fontSize: 12, fontFamily: 'Inter_700Bold', flexShrink: 1 },
  primaryActionText: { color: '#142006' },
  pressed: { opacity: 0.8 },
  selection: {
    position: 'absolute',
    zIndex: 3,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#C6F53A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 },
  trustLine: { height: 1, flex: 1, backgroundColor: 'rgba(210, 218, 212, 0.55)' },
  trustTitle: { color: '#FFFFFF', fontSize: 13, fontFamily: 'Inter_700Bold', textAlign: 'center' },
  trustSub: { color: '#E4E8E6', fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 2 },
  bottomBar: { flexShrink: 0, paddingTop: 10, backgroundColor: '#020605' },
  continueButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: '#C6F53A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  continueText: { color: '#142006', fontSize: 16, fontFamily: 'Inter_700Bold' },
});
