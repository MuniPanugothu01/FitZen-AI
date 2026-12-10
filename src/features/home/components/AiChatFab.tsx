import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/src/constants/colors';

type Props = {
  onPress?: () => void;
};

/**
 * Floating AI chat control — bottom-right above tabs, near workout side.
 */
export function AiChatFab({ onPress }: Props) {
  const insets = useSafeAreaInsets();
  // Sit above the floating black pill tab bar.
  const bottom = Math.max(insets.bottom, 12) + 108;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Open AI chat"
      activeOpacity={0.88}
      onPress={onPress}
      style={[styles.hit, { bottom, right: 18 }]}
    >
      <View style={styles.fab}>
        <Image
          source={require('../../../../assets/images/chat/ai-chat-icon.png')}
          contentFit="contain"
          style={styles.icon}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  hit: {
    position: 'absolute',
    zIndex: 30,
    elevation: 20,
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#111111',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  icon: {
    width: 34,
    height: 34,
  },
});
