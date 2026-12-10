import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type KeyboardEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  CheckCheck,
  ChevronLeft,
  SendHorizontal,
  Settings,
  Sparkles,
} from 'lucide-react-native';
import {
  INITIAL_CHAT,
  PLAN_ADJUSTMENTS,
  PROTEIN_FOODS,
  type ChatMessage,
  type FoodSuggestion,
  type PlanAdjustment,
} from '@/src/features/chat/data/chatSeed';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const ROBOT = require('../../../../assets/images/chat/ai-coach-robot.png');
const MIC = require('../../../../assets/images/chat/ai-coach-mic.png');

function replyFor(prompt: string): ChatMessage {
  const lower = prompt.toLowerCase();
  const time = formatTime(new Date());
  if (
    lower.includes('skip') ||
    lower.includes('tired') ||
    lower.includes('workout')
  ) {
    return {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: "No worries, Alex! I've adjusted your plan to keep you on track without overloading your body. Here's what I've changed:",
      time,
      planAdjustments: PLAN_ADJUSTMENTS,
      showPlanActions: true,
    };
  }
  if (lower.includes('protein') || lower.includes('high')) {
    return {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: 'High-protein foods matched to your macros, with portions optimized for muscle gain.',
      time,
      foods: PROTEIN_FOODS,
    };
  }
  return {
    id: `a-${Date.now()}`,
    role: 'assistant',
    text: 'I can adjust workouts, calories, cardio, and nutrition to how you feel today. Tell me more about your energy or goals.',
    time,
  };
}

function formatTime(date: Date) {
  const h = date.getHours();
  const m = `${date.getMinutes()}`.padStart(2, '0');
  return `${h}:${m}`;
}

type AiCoachScreenProps = {
  title?: string;
};

/**
 * AI Coach tab chat — plan adjustments UI, full-screen (no tab bar).
 */
export function AiCoachScreen(_props: AiCoachScreenProps = {}) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const data = useMemo(() => messages, [messages]);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (event: KeyboardEvent) => {
      setKeyboardHeight(event.endCoordinates.height);
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true });
      });
    };
    const onHide = () => setKeyboardHeight(0);

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const pushExchange = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      time: formatTime(new Date()),
    };

    setMessages((current) => [...current, userMsg]);
    setDraft('');
    setSending(true);

    setTimeout(() => {
      setMessages((current) => [...current, replyFor(trimmed)]);
      setSending(false);
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true });
      });
    }, 550);
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/home');
  };

  const bottomPad =
    keyboardHeight > 0 ? 12 : Math.max(insets.bottom, 14) + 12;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 10),
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={styles.roundBtn}
        >
          <ChevronLeft size={22} color={colors.text} strokeWidth={2.4} />
        </Pressable>

        <View style={styles.titlePill}>
          <View style={styles.robotCircle}>
            <Image source={ROBOT} contentFit="contain" style={styles.robotImg} />
          </View>
          <View style={styles.titleCopy}>
            <Text style={styles.titleText}>AI Chat Coach</Text>
            <View style={styles.onlineRow}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Online</Text>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          style={styles.roundBtn}
        >
          <Settings size={20} color={colors.text} strokeWidth={2.2} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 8 : 0}
        enabled={Platform.OS === 'ios'}
      >
        <FlatList
          ref={listRef}
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
          renderItem={({ item }) => (
            <ChatBubble message={item} colors={colors} styles={styles} />
          )}
        />

        <View
          style={[
            styles.composerWrap,
            { paddingBottom: bottomPad },
            Platform.OS === 'android' && keyboardHeight > 0
              ? { marginBottom: keyboardHeight }
              : null,
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add attachment"
            style={styles.plusBtn}
          >
            <Text style={styles.plusText}>+</Text>
          </Pressable>

          <View style={styles.inputShell}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Type to start chatting..."
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              numberOfLines={1}
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={() => pushExchange(draft)}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Send message"
              activeOpacity={0.88}
              disabled={!draft.trim() || sending}
              onPress={() => pushExchange(draft)}
              style={[
                styles.sendHit,
                (!draft.trim() || sending) && styles.sendDisabled,
              ]}
            >
              <SendHorizontal
                size={18}
                color={colors.primaryForeground}
                strokeWidth={2.5}
              />
            </TouchableOpacity>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voice input"
            style={styles.micBtn}
          >
            <Image source={MIC} contentFit="contain" style={styles.micImg} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

type ScreenStyles = ReturnType<typeof createStyles>;

function ChatBubble({
  message,
  colors,
  styles,
}: {
  message: ChatMessage;
  colors: ThemeColors;
  styles: ScreenStyles;
}) {
  const mine = message.role === 'user';

  if (mine) {
    return (
      <View style={styles.userBlock}>
        <View style={styles.userBubble}>
          <Text style={styles.userText}>{message.text}</Text>
          <View style={styles.userMeta}>
            <Text style={styles.userTime}>{message.time ?? '11:25'}</Text>
            <CheckCheck
              size={14}
              color={colors.textMuted}
              strokeWidth={2.4}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.aiBlock}>
      <View style={styles.aiHeader}>
        <View style={styles.aiAvatar}>
          <Image source={ROBOT} contentFit="contain" style={styles.aiAvatarImg} />
        </View>
        <Text style={styles.aiName}>FitZen AI</Text>
        <Text style={styles.aiTime}>{message.time ?? '11:25'}</Text>
        <Check size={12} color={colors.iconMuted} strokeWidth={2.4} />
      </View>

      <View style={styles.aiCard}>
        <Text style={styles.aiText}>{message.text}</Text>

        {message.planAdjustments?.length ? (
          <View style={styles.planList}>
            {message.planAdjustments.map((item) => (
              <PlanRow key={item.id} item={item} styles={styles} />
            ))}
          </View>
        ) : null}

        {message.foods?.length ? (
          <View style={styles.planList}>
            {message.foods.map((food) => (
              <FoodRow key={food.id} food={food} styles={styles} />
            ))}
          </View>
        ) : null}

        {message.showPlanActions ? (
          <View style={styles.ctaCol}>
            <TouchableOpacity activeOpacity={0.9} style={styles.applyBtn}>
              <Sparkles size={16} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.applyText}>Apply Changes</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.secondaryBtn}
              onPress={() => router.push('/daily-activity')}
            >
              <Text style={styles.secondaryText}>Show me the full plan</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function PlanRow({
  item,
  styles,
}: {
  item: PlanAdjustment;
  styles: ScreenStyles;
}) {
  const Icon = item.icon;
  return (
    <View style={styles.planRow}>
      <View style={[styles.planIcon, { backgroundColor: item.iconBg }]}>
        <Icon size={18} color="#FFFFFF" strokeWidth={2.2} />
      </View>
      <View style={styles.planCopy}>
        <Text style={styles.planTitle}>{item.title}</Text>
        <Text style={styles.planSub}>{item.subtitle}</Text>
      </View>
      <View style={[styles.badge, { backgroundColor: item.badgeBg }]}>
        <Text style={[styles.badgeText, { color: item.badgeText }]}>
          {item.badge}
        </Text>
      </View>
    </View>
  );
}

function FoodRow({
  food,
  styles,
}: {
  food: FoodSuggestion;
  styles: ScreenStyles;
}) {
  return (
    <View style={styles.planRow}>
      <Image source={food.image} contentFit="cover" style={styles.foodImg} />
      <View style={styles.planCopy}>
        <Text style={styles.planTitle}>{food.name}</Text>
        <Text style={styles.planSub}>{food.portion}</Text>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    root: {
      flex: 1,
    },
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingBottom: 12,
      gap: 10,
    },
    roundBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? colors.surface : colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    titlePill: {
      flex: 1,
      minHeight: 52,
      borderRadius: 999,
      backgroundColor: isDark ? colors.card : colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 6,
      paddingRight: 14,
      gap: 10,
    },
    robotCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: isDark ? '#2A2A2A' : '#F0F0F0',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
    },
    robotImg: {
      width: 30,
      height: 30,
    },
    titleCopy: {
      flex: 1,
      minWidth: 0,
    },
    titleText: {
      fontSize: 15,
      lineHeight: 18,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    onlineRow: {
      marginTop: 2,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    onlineDot: {
      width: 7,
      height: 7,
      borderRadius: 999,
      backgroundColor: '#34C759',
    },
    onlineText: {
      fontSize: 12,
      lineHeight: 14,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
    list: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 20,
      gap: 16,
    },
    userBlock: {
      alignItems: 'flex-end',
    },
    userBubble: {
      maxWidth: '86%',
      borderRadius: 22,
      borderBottomRightRadius: 8,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 10,
      backgroundColor: isDark ? colors.chip : '#E8E8EA',
      borderWidth: 1,
      borderColor: colors.border,
    },
    userText: {
      fontSize: 15,
      lineHeight: 21,
      fontFamily: 'Inter_400Regular',
      color: colors.text,
    },
    userMeta: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 4,
    },
    userTime: {
      fontSize: 11,
      lineHeight: 14,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
    aiBlock: {
      alignItems: 'stretch',
      gap: 8,
    },
    aiHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    aiAvatar: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: isDark ? '#2A2A2A' : '#F0F0F0',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
    },
    aiAvatarImg: {
      width: 20,
      height: 20,
    },
    aiName: {
      fontSize: 13,
      lineHeight: 16,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    aiTime: {
      fontSize: 11,
      lineHeight: 14,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
      marginLeft: 2,
    },
    aiCard: {
      borderRadius: 20,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 14,
    },
    aiText: {
      fontSize: 14,
      lineHeight: 21,
      fontFamily: 'Inter_400Regular',
      color: colors.text,
    },
    planList: {
      marginTop: 14,
      gap: 10,
    },
    planRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 14,
      backgroundColor: isDark ? colors.surface : colors.chip,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 10,
      paddingHorizontal: 10,
    },
    planIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    planCopy: {
      flex: 1,
      minWidth: 0,
    },
    planTitle: {
      fontSize: 13,
      lineHeight: 16,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    planSub: {
      marginTop: 2,
      fontSize: 11,
      lineHeight: 14,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
    },
    badge: {
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    badgeText: {
      fontSize: 10,
      lineHeight: 12,
      fontFamily: 'Inter_600SemiBold',
    },
    foodImg: {
      width: 38,
      height: 38,
      borderRadius: 12,
    },
    ctaCol: {
      marginTop: 14,
      gap: 10,
    },
    applyBtn: {
      minHeight: 48,
      borderRadius: 999,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: isDark ? '#2C2C2E' : '#1A1A1A',
    },
    applyText: {
      fontSize: 15,
      lineHeight: 18,
      fontFamily: 'Inter_700Bold',
      color: '#FFFFFF',
    },
    secondaryBtn: {
      minHeight: 46,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? colors.surface : '#F0F0F0',
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryText: {
      fontSize: 14,
      lineHeight: 18,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    composerWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: 8,
      gap: 10,
    },
    plusBtn: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    plusText: {
      fontSize: 28,
      lineHeight: 30,
      color: colors.primaryForeground,
      fontFamily: 'Inter_400Regular',
      marginTop: -2,
    },
    inputShell: {
      flex: 1,
      minHeight: 48,
      borderRadius: 999,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 16,
      paddingRight: 6,
    },
    input: {
      flex: 1,
      height: 44,
      paddingVertical: 0,
      fontSize: 14,
      lineHeight: 18,
      fontFamily: 'Inter_400Regular',
      color: colors.text,
    },
    sendHit: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: {
      opacity: 0.4,
    },
    micBtn: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: isDark ? colors.surface : colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    micImg: {
      width: 22,
      height: 22,
      tintColor: colors.text,
    },
  });
}
