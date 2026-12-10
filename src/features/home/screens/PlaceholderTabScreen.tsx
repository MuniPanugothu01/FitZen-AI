import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  title: string;
};

export function PlaceholderTabScreen({ title }: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 16) + 100,
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.copy, { color: colors.textMuted }]}>Coming soon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Inter_700Bold',
  },
  copy: {
    marginTop: 8,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
});
