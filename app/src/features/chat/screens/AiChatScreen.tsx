import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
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
  Copy,
  Mic,
  Paperclip,
  RefreshCw,
  SendHorizontal,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react-native';
import {
  BOTTOM_SUGGESTIONS,
  FOOD_ASSISTANT_CHAT,
  PROTEIN_FOODS,
  type ChatMessage,
  type FoodSuggestion,
} from '@/src/features/chat/data/chatSeed';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

function replyFor(prompt: string): ChatMessage {
  const lower = prompt.toLowerCase();
  if (lower.includes('protein') || lower.includes('high')) {
    return {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: 'High-protein foods matched to your macros, with portions optimized for muscle gain.',
      foods: PROTEIN_FOODS,
      showActions: true,
    };
  }
  if (lower.includes('low') || lower.includes('calorie')) {
    return {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: 'Here are lighter meal ideas that stay filling while keeping calories in check. Want a full day plan next?',
      showActions: true,
    };
  }
  return {
    id: `a-${Date.now()}`,
    role: 'assistant',
    text: 'I can tailor meals to your macros, cravings, and goals. Tell me protein target, cuisine preference, or time available to cook.',
    showActions: true,
  };
}

/**
 * Home FAB Food Assistant — previous FitZen chat design.
 */
export function AiChatScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(FOOD_ASSISTANT_CHAT);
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

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 12),
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: colors.text }]}>
            Food Assistant
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Smart recommendations on your goals.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.navigate('/home');
          }}
          style={[styles.closeBtn, { backgroundColor: colors.surface }]}
        >
          <X size={18} color={colors.iconMuted} strokeWidth={2.4} />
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
            <ChatBubble message={item} colors={colors} />
          )}
        />

        <View
          style={[
            styles.bottomBlock,
            Platform.OS === 'android' && keyboardHeight > 0
              ? { paddingBottom: keyboardHeight }
              : null,
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
            decelerationRate="fast"
            bounces
            keyboardShouldPersistTaps="handled"
          >
            {BOTTOM_SUGGESTIONS.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onPress={() => {
                  Keyboard.dismiss();
                  pushExchange(item.label);
                }}
              >
                <View
                  style={[styles.chip, { backgroundColor: colors.surface }]}
                >
                  <Text style={styles.chipEmoji}>{item.emoji}</Text>
                  <Text style={[styles.chipText, { color: colors.text }]}>
                    {item.label}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View
            style={[
              styles.composer,
              {
                paddingBottom:
                  keyboardHeight > 0
                    ? 12
                    : Math.max(insets.bottom, 14) + 28,
              },
            ]}
          >
            <View
              style={[
                styles.inputShell,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Attach file"
                style={styles.sideIcon}
              >
                <Paperclip
                  size={20}
                  color={colors.iconMuted}
                  strokeWidth={2.2}
                />
              </TouchableOpacity>

              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Ask FitZen AI Anything"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text }]}
                numberOfLines={1}
                maxLength={500}
                returnKeyType="send"
                onSubmitEditing={() => pushExchange(draft)}
              />

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Voice input"
                style={styles.sideIcon}
              >
                <Mic size={20} color={colors.iconMuted} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Send message"
              activeOpacity={0.88}
              disabled={!draft.trim() || sending}
              onPress={() => pushExchange(draft)}
            >
              <View
                style={[
                  styles.sendBtn,
                  { backgroundColor: colors.inverse },
                  (!draft.trim() || sending) && styles.sendBtnDisabled,
                ]}
              >
                <SendHorizontal
                  size={20}
                  color={isDark ? '#111111' : '#FFFFFF'}
                  strokeWidth={2.5}
                  style={styles.sendIcon}
                />
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ChatBubble({
  message,
  colors,
}: {
  message: ChatMessage;
  colors: ThemeColors;
}) {
  const mine = message.role === 'user';

  return (
    <View style={[styles.msgBlock, mine && styles.msgBlockMine]}>
      <View
        style={[
          styles.bubble,
          { backgroundColor: colors.surface },
          mine ? styles.bubbleMine : styles.bubbleAi,
        ]}
      >
        <Text style={[styles.bubbleText, { color: colors.text }]}>
          {message.text}
        </Text>

        {message.foods?.length ? (
          <View style={styles.foodList}>
            {message.foods.map((food) => (
              <FoodRow key={food.id} food={food} colors={colors} />
            ))}
          </View>
        ) : null}
      </View>

      {!mine && message.showActions ? (
        <View style={styles.actions}>
          <ThumbsUp size={16} color={colors.iconMuted} strokeWidth={2} />
          <ThumbsDown size={16} color={colors.iconMuted} strokeWidth={2} />
          <RefreshCw size={16} color={colors.iconMuted} strokeWidth={2} />
          <Copy size={16} color={colors.iconMuted} strokeWidth={2} />
        </View>
      ) : null}
    </View>
  );
}

function FoodRow({
  food,
  colors,
}: {
  food: FoodSuggestion;
  colors: ThemeColors;
}) {
  return (
    <View
      style={[
        styles.foodRow,
        {
          backgroundColor: colors.chip,
          borderColor: colors.border,
        },
      ]}
    >
      <Image source={food.image} contentFit="cover" style={styles.foodImg} />
      <View style={styles.foodCopy}>
        <Text style={[styles.foodName, { color: colors.text }]}>
          {food.name}
        </Text>
        <Text style={[styles.foodPortion, { color: colors.textMuted }]}>
          {food.portion}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  headerCopy: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: 'Inter_700Bold',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Inter_400Regular',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 14,
  },
  msgBlock: {
    alignItems: 'flex-start',
    gap: 8,
  },
  msgBlockMine: {
    alignItems: 'flex-end',
  },
  bubble: {
    maxWidth: '92%',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bubbleAi: {
    borderBottomLeftRadius: 8,
  },
  bubbleMine: {
    borderBottomRightRadius: 8,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
  },
  foodList: {
    marginTop: 12,
    gap: 10,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  foodImg: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  foodCopy: {
    flex: 1,
  },
  foodName: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  foodPortion: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingLeft: 4,
  },
  bottomBlock: {
    backgroundColor: 'transparent',
    paddingTop: 4,
  },
  chipsRow: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipEmoji: {
    fontSize: 14,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  inputShell: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 8,
    borderWidth: 1,
  },
  sideIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 42,
    paddingVertical: 0,
    paddingHorizontal: 2,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
    textAlignVertical: 'center',
  },
  sendBtn: {
    width: 52,
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.35,
  },
  sendIcon: {
    marginLeft: 1,
  },
});
