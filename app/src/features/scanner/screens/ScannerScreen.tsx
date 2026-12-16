import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Droplet,
  Drumstick,
  Flame,
  Heart,
  Image as ImageIcon,
  Plus,
  QrCode,
  RotateCcw,
  ScanLine,
  Tag,
  Wheat,
  X,
  Zap,
  AlignJustify,
  type LucideIcon,
} from 'lucide-react-native';
import {
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
  dateKeyOf,
  formatHour,
  mealTypeLabel,
} from '@/src/features/nutrition/data/mealsTimelineSeed';
import {
  newCustomMealId,
  upsertCustomMeal,
} from '@/src/features/nutrition/hooks/useCustomMeals';
import {
  SCAN_RESULTS,
  mealTypeForHour,
} from '@/src/features/scanner/data/scanResults';
import { useTheme } from '@/src/theme/ThemeContext';

const GREEN = '#C6E83A';
const MODE_MUTED = '#8A8A8A';

type ScanMode = 'food' | 'qr' | 'label' | 'nutrition';

const MODES: {
  id: ScanMode;
  label: string;
  Icon: LucideIcon;
}[] = [
  { id: 'food', label: 'Scan Food', Icon: Heart },
  { id: 'qr', label: 'QR Code', Icon: QrCode },
  { id: 'label', label: 'Food Label', Icon: Tag },
  { id: 'nutrition', label: 'Nutrition', Icon: AlignJustify },
];

/**
 * Scanner screen — rebuilt to match reference spacing, sizes, and hierarchy.
 */
export function ScannerScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const frameWidth = Math.round(Math.min(window.width * 0.9, 380));
  const frameHeight = Math.round(
    Math.min(window.height * 0.46, frameWidth * 1.18, 420),
  );
  const [mode, setMode] = useState<ScanMode>('food');
  const scanY = useSharedValue(18);
  const params = useLocalSearchParams<{ from?: string; date?: string }>();
  const addToMeals = params.from === 'meals';
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'result'>('idle');
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (scanTimer.current) clearTimeout(scanTimer.current);
    },
    [],
  );

  const startScan = () => {
    if (phase === 'scanning') return;
    setPhase('scanning');
    scanTimer.current = setTimeout(() => setPhase('result'), 1400);
  };

  const result = SCAN_RESULTS[mode];
  const targetHour = Math.min(
    TIMELINE_END_HOUR,
    Math.max(TIMELINE_START_HOUR, new Date().getHours()),
  );
  const targetType = mealTypeForHour(targetHour);
  const targetDateKey = params.date ?? dateKeyOf(new Date());
  const isTodayTarget = targetDateKey === dateKeyOf(new Date());

  const addResult = () => {
    upsertCustomMeal({
      id: newCustomMealId('scan'),
      dateKey: targetDateKey,
      hour: targetHour,
      type: targetType,
      title: result.title,
      kcal: result.kcal,
      carbs: result.carbs,
      protein: result.protein,
      fat: result.fat,
    });
    goBack();
  };

  useEffect(() => {
    scanY.value = 18;
    scanY.value = withRepeat(
      withTiming(Math.max(frameHeight - 22, 40), {
        duration: 2400,
        easing: Easing.inOut(Easing.quad),
      }),
      -1,
      true,
    );
  }, [scanY, frameHeight]);

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanY.value }],
  }));

  const blurMaskStyle = useAnimatedStyle(() => ({
    top: scanY.value + 2,
  }));

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/home');
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 8),
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={[styles.headerBtn, { backgroundColor: colors.surface }]}
        >
          <ChevronLeft size={20} color={colors.iconMuted} strokeWidth={2.6} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Scanner
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save"
          style={[styles.headerBtn, { backgroundColor: colors.surface }]}
        >
          <Bookmark size={18} color={colors.iconMuted} strokeWidth={2.3} />
        </Pressable>
      </View>

      <View style={styles.scanStage}>
        <View
          style={[styles.scanFrame, { width: frameWidth, height: frameHeight }]}
        >
          <Image
            source={require('../../../../assets/images/scanner/food-plate.jpg')}
            style={styles.scanImage}
            contentFit="cover"
          />

          <Animated.View
            pointerEvents="none"
            style={[styles.blurMask, blurMaskStyle]}
          >
            <View style={styles.blurWash} />
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[styles.scanLineWrap, scanLineStyle]}
          >
            <LinearGradient
              colors={['rgba(198,232,58,0)', 'rgba(198,232,58,0.35)']}
              style={styles.scanGlowUp}
            />
            <View style={styles.scanLine} />
            <LinearGradient
              colors={['rgba(198,232,58,0.4)', 'rgba(198,232,58,0)']}
              style={styles.scanGlowDown}
            />
          </Animated.View>

          <View style={[styles.bracket, styles.bracketTL]} />
          <View style={[styles.bracket, styles.bracketTR]} />
          <View style={[styles.bracket, styles.bracketBL]} />
          <View style={[styles.bracket, styles.bracketBR]} />

          {addToMeals && phase !== 'result' ? (
            <View style={styles.statusPill} pointerEvents="none">
              {phase === 'scanning' ? (
                <ActivityIndicator size="small" color={GREEN} />
              ) : (
                <ScanLine size={14} color={GREEN} strokeWidth={2.4} />
              )}
              <Text style={styles.statusText}>
                {phase === 'scanning'
                  ? 'Analyzing your food…'
                  : 'Point at your food, then tap scan'}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.modesRow}>
        {MODES.map((item) => {
          const active = mode === item.id;
          const color = active ? GREEN : MODE_MUTED;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setMode(item.id)}
              style={[styles.modeCard, active && styles.modeCardActive]}
            >
              <ModeGlyph
                Icon={item.Icon}
                color={color}
                filled={item.id === 'food' && active}
              />
              <Text
                style={[
                  styles.modeLabel,
                  active && styles.modeLabelActive,
                  active && { color: colors.text },
                ]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.bottomSpacer} />

      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 20) },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open gallery"
          style={[styles.sideBtn, { backgroundColor: colors.surface }]}
        >
          <ImageIcon size={20} color={colors.iconMuted} strokeWidth={2.1} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addToMeals ? 'Scan food' : 'Close scanner'}
          onPress={addToMeals ? startScan : goBack}
          style={[styles.captureOuter, { backgroundColor: colors.background }]}
        >
          <View style={styles.captureMid}>
            <View style={styles.captureInner}>
              {addToMeals ? (
                <ScanLine size={26} color="#FFFFFF" strokeWidth={3} />
              ) : (
                <X size={26} color="#FFFFFF" strokeWidth={3.2} />
              )}
            </View>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Toggle flash"
          style={[styles.sideBtn, { backgroundColor: colors.surface }]}
        >
          <Zap size={20} color={colors.iconMuted} strokeWidth={2.1} />
        </Pressable>
      </View>

      {addToMeals && phase === 'result' ? (
        <View
          style={[
            styles.resultCard,
            {
              backgroundColor: colors.card,
              paddingBottom: Math.max(insets.bottom, 16) + 4,
            },
          ]}
        >
          <View style={styles.resultHeader}>
            <View style={styles.resultBadge}>
              <CheckCircle2 size={14} color="#1A1A1A" strokeWidth={2.4} />
              <Text style={styles.resultBadgeText}>
                {result.confidence}% match
              </Text>
            </View>
            <Text style={[styles.resultPortion, { color: colors.textMuted }]}>
              {result.portion}
            </Text>
          </View>

          <Text style={[styles.resultTitle, { color: colors.text }]}>
            {result.title}
          </Text>

          <View style={styles.resultStats}>
            <ResultStat
              Icon={Flame}
              color="#FF6B35"
              label="Calories"
              value={`${result.kcal}`}
              unit="kcal"
            />
            <ResultStat
              Icon={Wheat}
              color="#34C759"
              label="Carbs"
              value={`${result.carbs}`}
              unit="g"
            />
            <ResultStat
              Icon={Drumstick}
              color="#FF9F0A"
              label="Protein"
              value={`${result.protein}`}
              unit="g"
            />
            <ResultStat
              Icon={Droplet}
              color="#0A84FF"
              label="Fat"
              value={`${result.fat}`}
              unit="g"
            />
          </View>

          <View style={[styles.resultTarget, { backgroundColor: colors.chip }]}>
            <Clock3 size={14} color={colors.textMuted} strokeWidth={2.2} />
            <Text style={[styles.resultTargetText, { color: colors.text }]}>
              Adds to {mealTypeLabel(targetType)} · {formatHour(targetHour)}
              {isTodayTarget ? ', Today' : ''}
            </Text>
          </View>

          <View style={styles.resultActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan again"
              onPress={() => setPhase('idle')}
              style={[styles.rescanBtn, { borderColor: colors.border }]}
            >
              <RotateCcw size={16} color={colors.text} strokeWidth={2.2} />
              <Text style={[styles.rescanText, { color: colors.text }]}>
                Scan again
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add to meals"
              onPress={addResult}
              style={styles.addBtn}
            >
              <Plus size={18} color="#1A1A1A" strokeWidth={2.6} />
              <Text style={styles.addText}>Add to Meals</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function ResultStat({
  Icon,
  color,
  label,
  value,
  unit,
}: {
  Icon: LucideIcon;
  color: string;
  label: string;
  value: string;
  unit: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.resultStat, { backgroundColor: colors.chip }]}>
      <Icon size={14} color={color} strokeWidth={2.4} />
      <Text style={[styles.resultStatValue, { color: colors.text }]}>
        {value}
        <Text style={[styles.resultStatUnit, { color: colors.textMuted }]}>
          {' '}
          {unit}
        </Text>
      </Text>
      <Text style={[styles.resultStatLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
    </View>
  );
}

function ModeGlyph({
  Icon,
  color,
  filled,
}: {
  Icon: LucideIcon;
  color: string;
  filled?: boolean;
}) {
  return (
    <View style={styles.modeGlyph}>
      <View
        style={[
          styles.modeBracket,
          styles.modeBracketTL,
          { borderColor: color },
        ]}
      />
      <View
        style={[
          styles.modeBracket,
          styles.modeBracketTR,
          { borderColor: color },
        ]}
      />
      <View
        style={[
          styles.modeBracket,
          styles.modeBracketBL,
          { borderColor: color },
        ]}
      />
      <View
        style={[
          styles.modeBracket,
          styles.modeBracketBR,
          { borderColor: color },
        ]}
      />
      <Icon
        size={14}
        color={color}
        strokeWidth={2.2}
        fill={filled ? color : 'transparent'}
      />
    </View>
  );
}

const BRACKET = 34;
const BRACKET_W = 5;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  headerTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'Inter_700Bold',
  },
  scanStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 28,
  },
  scanFrame: {
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#D8D8D8',
  },
  scanImage: {
    ...StyleSheet.absoluteFill,
  },
  blurMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  blurWash: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.34)',
  },
  scanLineWrap: {
    position: 'absolute',
    left: 22,
    right: 22,
    top: 0,
    alignItems: 'stretch',
  },
  scanGlowUp: {
    height: 28,
  },
  scanLine: {
    height: 3,
    borderRadius: 999,
    backgroundColor: GREEN,
    shadowColor: GREEN,
    shadowOpacity: 0.85,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  scanGlowDown: {
    height: 34,
  },
  bracket: {
    position: 'absolute',
    width: BRACKET,
    height: BRACKET,
    borderColor: GREEN,
  },
  bracketTL: {
    top: 16,
    left: 16,
    borderTopWidth: BRACKET_W,
    borderLeftWidth: BRACKET_W,
    borderTopLeftRadius: 8,
  },
  bracketTR: {
    top: 16,
    right: 16,
    borderTopWidth: BRACKET_W,
    borderRightWidth: BRACKET_W,
    borderTopRightRadius: 8,
  },
  bracketBL: {
    bottom: 16,
    left: 16,
    borderBottomWidth: BRACKET_W,
    borderLeftWidth: BRACKET_W,
    borderBottomLeftRadius: 8,
  },
  bracketBR: {
    bottom: 16,
    right: 16,
    borderBottomWidth: BRACKET_W,
    borderRightWidth: BRACKET_W,
    borderBottomRightRadius: 8,
  },
  modesRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    gap: 12,
  },
  modeCard: {
    flex: 1,
    aspectRatio: 0.92,
    maxHeight: 96,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  modeCardActive: {
    borderWidth: 1.5,
    borderColor: GREEN,
  },
  modeGlyph: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBracket: {
    position: 'absolute',
    width: 9,
    height: 9,
  },
  modeBracketTL: {
    top: 0,
    left: 0,
    borderTopWidth: 1.8,
    borderLeftWidth: 1.8,
    borderTopLeftRadius: 2,
  },
  modeBracketTR: {
    top: 0,
    right: 0,
    borderTopWidth: 1.8,
    borderRightWidth: 1.8,
    borderTopRightRadius: 2,
  },
  modeBracketBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 1.8,
    borderLeftWidth: 1.8,
    borderBottomLeftRadius: 2,
  },
  modeBracketBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 1.8,
    borderRightWidth: 1.8,
    borderBottomRightRadius: 2,
  },
  modeLabel: {
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
    fontFamily: 'Inter_600SemiBold',
    color: MODE_MUTED,
  },
  modeLabelActive: {
    fontFamily: 'Inter_700Bold',
  },
  bottomSpacer: {
    flex: 1,
    minHeight: 24,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 36,
    paddingTop: 8,
  },
  sideBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  captureOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 5,
    borderColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureMid: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 22,
    alignSelf: 'center',
    marginHorizontal: 40,
    height: 34,
    borderRadius: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  statusText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#FFFFFF',
  },
  resultCard: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: GREEN,
  },
  resultBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_700Bold',
    color: '#1A1A1A',
  },
  resultPortion: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  resultTitle: {
    marginTop: 12,
    fontSize: 19,
    lineHeight: 25,
    fontFamily: 'Inter_700Bold',
  },
  resultStats: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 8,
  },
  resultStat: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 3,
  },
  resultStatValue: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
  resultStatUnit: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  resultStatLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
  resultTarget: {
    marginTop: 14,
    height: 38,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resultTargetText: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  resultActions: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  rescanBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rescanText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  addBtn: {
    flex: 1.4,
    height: 52,
    borderRadius: 26,
    backgroundColor: GREEN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    color: '#1A1A1A',
  },
});
