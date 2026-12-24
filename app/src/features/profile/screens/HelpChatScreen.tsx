import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { aiApi } from '@/src/lib/api/aiApi';
import { ApiError } from '@/src/lib/api/errors';

const GREETING =
  '👋 Hello! Need one-on-one health guidance? I can set up a consultation call with our experts and share personalized support tips. What would you like to discuss first?';

type Msg = { id: string; role: 'user' | 'assistant'; text: string };

/** Help chat matching the support reference, answered by the FitZen help agents. */
export function HelpChatScreen() {
  const insets = useSafeAreaInsets();
  const { status } = useAuth();
  const nextId = useRef(1);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([{ id: 'greet', role: 'assistant', text: GREETING }]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/app-settings');
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const userMsg: Msg = { id: `u-${nextId.current++}`, role: 'user', text };
    const history = messages
      .filter((item) => item.id !== 'greet')
      .slice(-6)
      .map((item) => ({ role: item.role, text: item.text.slice(0, 400) }));
    setMessages((current) => [...current, userMsg]);
    setDraft('');
    setSending(true);
    try {
      if (status !== 'signedIn') {
        setMessages((current) => [
          ...current,
          { id: `a-${nextId.current++}`, role: 'assistant', text: 'Sign in to chat with FitZen help.' },
        ]);
        return;
      }
      const result = await aiApi.helpChat({ message: text.slice(0, 400), history });
      setMessages((current) => [...current, { id: `a-${nextId.current++}`, role: 'assistant', text: result.reply }]);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Help chat is unavailable right now. Please try again.';
      setMessages((current) => [...current, { id: `a-${nextId.current++}`, role: 'assistant', text: message }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={{ height: insets.top, backgroundColor: '#000000' }} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10} onPress={goBack} style={styles.backBtn}>
          <BackArrow />
        </Pressable>
        <View>
          <Text style={styles.title}>FitZen AI</Text>
          <Text style={styles.subtitle}>{sending ? 'Replying…' : 'Currently replying in a minute'}</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.chat}>
          <ChatPattern />
          <ScrollView contentContainerStyle={styles.thread}>
            {messages.map((item) =>
              item.role === 'assistant' ? (
                <View key={item.id} style={styles.supportBlock}>
                  {item.id === 'greet' ? <Text style={styles.supportLabel}>Support</Text> : null}
                  <View style={styles.assistantRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarMark}>✚</Text>
                    </View>
                    <View style={styles.bubble}>
                      <Text style={styles.bubbleText}>{item.text}</Text>
                    </View>
                  </View>
                </View>
              ) : (
                <View key={item.id} style={styles.userRow}>
                  <View style={styles.userBubble}>
                    <Text style={styles.userText}>{item.text}</Text>
                  </View>
                </View>
              ),
            )}
          </ScrollView>
        </View>

        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <View style={styles.inputRow}>
            <PaperclipIcon />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Type a message"
              placeholderTextColor="#8A8A8A"
              style={styles.input}
              editable={!sending}
              onSubmitEditing={send}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Send message" onPress={send} hitSlop={8}>
              <SendIcon />
            </Pressable>
          </View>
          <Text style={styles.powered}>Powered by FitZen AI</Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ChatPattern() {
  const marks = Array.from({ length: 48 }, (_, index) => index);
  return (
    <View pointerEvents="none" style={styles.pattern}>
      {marks.map((index) => (
        <View
          key={index}
          style={[
            styles.mark,
            index % 3 === 0 ? styles.markDot : index % 3 === 1 ? styles.markRing : styles.markSquare,
            { left: 18 + (index % 6) * 62, top: 16 + Math.floor(index / 6) * 78 },
          ]}
        />
      ))}
    </View>
  );
}

function BackArrow() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M19 12H5M12 19l-7-7 7-7" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function PaperclipIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M8 12.5 14.2 6.3a3 3 0 0 1 4.2 4.2l-7.4 7.4a4.2 4.2 0 0 1-6-6l7.1-7.1"
        stroke="#8A8A8A"
        strokeWidth={1.7}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SendIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M3 11.2 21 3l-6.2 18-3.1-7.2L3 11.2Z" fill="#2F80ED" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5F7' },
  flex: { flex: 1 },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#202020',
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  backBtn: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  title: { color: '#FFFFFF', fontSize: 18, lineHeight: 22, fontWeight: '700' },
  subtitle: { marginTop: 2, color: '#D0D0D0', fontSize: 13, lineHeight: 16 },
  chat: { flex: 1, backgroundColor: '#F4F5F7' },
  pattern: { ...StyleSheet.absoluteFill },
  mark: { position: 'absolute', opacity: 0.18 },
  markDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#9AA3AD' },
  markRing: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: '#9AA3AD' },
  markSquare: { width: 6, height: 6, backgroundColor: '#9AA3AD' },
  thread: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 12, paddingBottom: 12, paddingTop: 16 },
  supportBlock: { marginBottom: 10 },
  supportLabel: { marginLeft: 52, marginBottom: 4, color: '#8A8A8A', fontSize: 12 },
  assistantRow: { flexDirection: 'row', alignItems: 'flex-end' },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#1F8A70',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  avatarMark: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  bubble: {
    maxWidth: '78%',
    backgroundColor: '#D7EEFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bubbleText: { color: '#1A1A1A', fontSize: 15, lineHeight: 20 },
  userRow: { alignItems: 'flex-end', marginBottom: 10 },
  userBubble: {
    maxWidth: '78%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4E8EC',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  userText: { color: '#1A1A1A', fontSize: 15, lineHeight: 20 },
  composer: { backgroundColor: '#FFFFFF', paddingTop: 8, paddingHorizontal: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  input: { flex: 1, marginHorizontal: 10, fontSize: 16, color: '#1A1A1A', paddingVertical: 8 },
  powered: { textAlign: 'center', color: '#8A8A8A', fontSize: 12, marginTop: 4, marginBottom: 4 },
});
