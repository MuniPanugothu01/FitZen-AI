import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Heart,
  MoreHorizontal,
  Plus,
  Scale,
  Search,
  X,
} from 'lucide-react-native';
import { MealDetailSheet } from '@/src/features/meal-log/components/MealDetailSheet';
import {
  MEAL_LOG_FOODS,
  MEAL_LOG_INTAKE,
  mealTitleFromParam,
  type MealLogCategory,
  type MealLogFoodItem,
  type MealLogTab,
} from '@/src/features/meal-log/data/mealLogSeed';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import { safePush, withNavLock } from '@/src/utils/safeNavigation';

const GREEN = '#8FD14F';
const GREEN_SOFT = '#E7F3D8';
const HERO_TEXT = '#3A3A3A';

/**
 * Meal log screen — matches Dinner reference: search, intake, filters, food list.
 */
export function MealLogScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { meal } = useLocalSearchParams<{ meal?: string }>();
  const { refreshControl } = usePullToRefresh();
  const title = useMemo(() => mealTitleFromParam(meal), [meal]);

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<MealLogTab>('liked');
  const [category, setCategory] = useState<MealLogCategory>('meals');
  const [selectedFood, setSelectedFood] = useState<MealLogFoodItem | null>(
    null,
  );

  const foods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MEAL_LOG_FOODS;
    return MEAL_LOG_FOODS.filter((item) => item.name.toLowerCase().includes(q));
  }, [query]);

  const calorieProgress = Math.min(
    1,
    MEAL_LOG_INTAKE.caloriesCurrent / MEAL_LOG_INTAKE.caloriesGoal,
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.statusBar} />

      <LinearGradient
        colors={['#F7E7B8', '#D8F07A', '#B8E85C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: Math.max(insets.top, 10) }]}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={10}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.navigate('/home');
            }}
            style={styles.topIconBtn}
          >
            <X size={22} color={HERO_TEXT} strokeWidth={2.4} />
          </Pressable>

          <Text style={styles.topTitle}>{title}</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More options"
            hitSlop={10}
            style={styles.topIconBtn}
          >
            <MoreHorizontal size={24} color={HERO_TEXT} strokeWidth={2.2} />
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchShell,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Search size={18} color={colors.textMuted} strokeWidth={2.2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Food, meal or brand"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan barcode"
            onPress={() => safePush('/scanner')}
            style={[styles.scannerBtn, { backgroundColor: colors.surface }]}
          >
            <Image
              source={require('../../../../assets/images/meal-log/barcode-scanner.jpg')}
              style={styles.scannerIcon}
              contentFit="cover"
            />
          </Pressable>
        </View>
      </LinearGradient>

      <View style={[styles.body, { backgroundColor: colors.background }]}>
        <View style={[styles.intakeCard, { backgroundColor: colors.card }]}>
          <View style={styles.intakeHeader}>
            <Text style={[styles.intakeLabel, { color: colors.text }]}>
              Daily intake
            </Text>
            <Text style={[styles.intakeValue, { color: colors.text }]}>
              {MEAL_LOG_INTAKE.caloriesCurrent}/{MEAL_LOG_INTAKE.caloriesGoal}g
            </Text>
          </View>

          <View style={[styles.mainTrack, { backgroundColor: colors.track }]}>
            <View
              style={[
                styles.mainFill,
                { width: `${Math.max(calorieProgress * 100, 4)}%` },
              ]}
            />
          </View>

          <View style={styles.macroRow}>
            <MacroStat
              label="Carbs"
              current={MEAL_LOG_INTAKE.carbsCurrent}
              goal={MEAL_LOG_INTAKE.carbsGoal}
              progress={0.08}
              textColor={colors.text}
              mutedColor={colors.textMuted}
              trackColor={colors.track}
            />
            <MacroStat
              label="Protein"
              current={MEAL_LOG_INTAKE.proteinCurrent}
              goal={MEAL_LOG_INTAKE.proteinGoal}
              progress={0.06}
              textColor={colors.text}
              mutedColor={colors.textMuted}
              trackColor={colors.track}
            />
            <MacroStat
              label="Fat"
              current={MEAL_LOG_INTAKE.fatCurrent}
              goal={MEAL_LOG_INTAKE.fatGoal}
              progress={0.05}
              textColor={colors.text}
              mutedColor={colors.textMuted}
              trackColor={colors.track}
            />
          </View>
        </View>

        <View style={[styles.tabsShell, { backgroundColor: colors.chip }]}>
          {(
            [
              { id: 'recently', label: 'Recently' },
              { id: 'liked', label: 'Liked' },
              { id: 'history', label: 'History' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(item.id)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: colors.text },
                    active && styles.tabTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.categoryRow}>
          {(
            [
              { id: 'food', label: 'FOOD' },
              { id: 'meals', label: 'MEALS' },
              { id: 'recipe', label: 'RECIPE' },
            ] as const
          ).map((item) => {
            const active = category === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(item.id)}
                style={[
                  styles.categoryItem,
                  active && [
                    styles.categoryItemActive,
                    { backgroundColor: colors.surface },
                  ],
                ]}
              >
                <Heart
                  size={18}
                  color={active ? GREEN : colors.iconMuted}
                  fill={active ? GREEN : 'transparent'}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.categoryLabel,
                    { color: colors.iconMuted },
                    active && styles.categoryLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 12) + 56 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {foods.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.name}`}
              onPress={() => withNavLock(() => setSelectedFood(item))}
              style={[styles.foodCard, { backgroundColor: colors.card }]}
            >
              <View
                style={[styles.foodImageWrap, { backgroundColor: colors.chip }]}
              >
                <Image
                  source={item.image}
                  style={styles.foodImage}
                  contentFit="cover"
                />
              </View>
              <View style={styles.foodBody}>
                <View style={styles.foodCopy}>
                  <Text
                    style={[styles.foodName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <View style={styles.portionRow}>
                    <Scale size={13} color={colors.textMuted} strokeWidth={2} />
                    <Text
                      style={[styles.portionText, { color: colors.textMuted }]}
                    >
                      {item.portionLabel}
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.name} details`}
                  onPress={() => withNavLock(() => setSelectedFood(item))}
                  style={styles.addBtn}
                >
                  <Plus size={18} color="#5F8F3A" strokeWidth={2.6} />
                </Pressable>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add meal"
          style={[
            styles.eddMealBtn,
            { bottom: Math.max(insets.bottom, 10) + 8 },
          ]}
        >
          <Text style={styles.eddMealText}>EDD MEAL</Text>
          <Plus size={16} color={GREEN} strokeWidth={2.8} />
        </Pressable>
      </View>

      <MealDetailSheet
        item={selectedFood}
        visible={selectedFood != null}
        onClose={() => setSelectedFood(null)}
        onTrack={() => setSelectedFood(null)}
      />
    </View>
  );
}

function MacroStat({
  label,
  current,
  goal,
  progress,
  textColor,
  mutedColor,
  trackColor,
}: {
  label: string;
  current: number;
  goal: number;
  progress: number;
  textColor: string;
  mutedColor: string;
  trackColor: string;
}) {
  return (
    <View style={styles.macroCol}>
      <Text style={[styles.macroLabel, { color: textColor }]}>{label}</Text>
      <Text style={[styles.macroValue, { color: mutedColor }]}>
        {current}/{goal} g
      </Text>
      <View style={[styles.macroTrack, { backgroundColor: trackColor }]}>
        <View
          style={[
            styles.macroFill,
            { width: `${Math.max(progress * 100, 6)}%` },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  topIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
    color: HERO_TEXT,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchShell: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  scannerBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: GREEN,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  scannerIcon: {
    width: '100%',
    height: '100%',
  },
  intakeCard: {
    marginTop: 12,
    marginHorizontal: 16,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  intakeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  intakeLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  intakeValue: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  mainTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 14,
  },
  mainFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: GREEN,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 12,
  },
  macroCol: {
    flex: 1,
  },
  macroLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
  },
  macroValue: {
    marginTop: 2,
    marginBottom: 6,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  macroTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: GREEN,
  },
  body: {
    flex: 1,
  },
  tabsShell: {
    marginTop: 12,
    marginHorizontal: 16,
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: GREEN,
  },
  tabText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  categoryRow: {
    marginTop: 10,
    marginHorizontal: 16,
    flexDirection: 'row',
    gap: 4,
    backgroundColor: 'transparent',
  },
  categoryItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  categoryItemActive: {},
  categoryLabel: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.3,
    fontFamily: 'Inter_700Bold',
  },
  categoryLabelActive: {
    color: GREEN,
  },
  list: {
    flex: 1,
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 14,
    gap: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  foodImageWrap: {
    width: 58,
    height: 58,
    borderRadius: 999,
    overflow: 'hidden',
  },
  foodImage: {
    width: 58,
    height: 58,
    borderRadius: 999,
  },
  foodBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  foodCopy: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  foodName: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
  portionRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  portionText: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GREEN_SOFT,
  },
  eddMealBtn: {
    position: 'absolute',
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eddMealText: {
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.6,
    fontFamily: 'Inter_700Bold',
    color: GREEN,
  },
});
