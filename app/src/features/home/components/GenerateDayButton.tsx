import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WandSparkles } from 'lucide-react-native';

type Props = {
  onPress?: () => void;
};

/**
 * Full-width lime pill below Today Calories card.
 * Uses TouchableOpacity + solid View fill so Android always paints the background.
 */
export function GenerateDayButton({ onPress }: Props) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Generate My Day"
      activeOpacity={0.88}
      onPress={onPress}
      style={styles.wrap}
    >
      <View style={styles.button}>
        <WandSparkles size={18} color="#111111" strokeWidth={2.4} />
        <Text style={styles.text}>Generate My Day</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 16,
    marginBottom: 4,
    alignSelf: 'stretch',
  },
  button: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EAF6A8',
    borderWidth: 1,
    borderColor: '#E0ED90',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  text: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: '#111111',
  },
});
