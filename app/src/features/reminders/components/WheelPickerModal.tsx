import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const ROW_H = 48;
const VISIBLE = 5;

type Props = {
  visible: boolean;
  title: string;
  options: string[];
  selectedIndex: number;
  onCancel: () => void;
  onSave: (index: number) => void;
};

/**
 * Centered wheel-style picker — freestyle fling + soft snap on settle.
 */
export function WheelPickerModal({
  visible,
  title,
  options,
  selectedIndex,
  onCancel,
  onSave,
}: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(selectedIndex);
  const settling = useRef(false);
  const pad = Math.floor(VISIBLE / 2);

  useEffect(() => {
    if (!visible) return;
    setIndex(selectedIndex);
    settling.current = true;
    const t = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: selectedIndex * ROW_H, animated: false });
      settling.current = false;
    }, 40);
    return () => clearTimeout(t);
  }, [visible, selectedIndex]);

  const indexFromY = useCallback(
    (y: number) => Math.max(0, Math.min(options.length - 1, Math.round(y / ROW_H))),
    [options.length],
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (settling.current) return;
    setIndex(indexFromY(e.nativeEvent.contentOffset.y));
  };

  const settleToNearest = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = indexFromY(e.nativeEvent.contentOffset.y);
    setIndex(next);
    settling.current = true;
    scrollRef.current?.scrollTo({ y: next * ROW_H, animated: true });
    // Clear settling after snap animation roughly finishes
    setTimeout(() => {
      settling.current = false;
    }, 220);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.wheel}>
            <View pointerEvents="none" style={[styles.hairline, { top: ROW_H * pad }]} />
            <View pointerEvents="none" style={[styles.hairline, { top: ROW_H * (pad + 1) }]} />
            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              // Free fling — snap only after the scroll settles (feels smoother on long lists).
              decelerationRate={Platform.OS === 'ios' ? 'normal' : 0.985}
              bounces
              overScrollMode="never"
              nestedScrollEnabled
              scrollEventThrottle={16}
              onScroll={onScroll}
              onMomentumScrollEnd={settleToNearest}
              contentContainerStyle={{ paddingVertical: ROW_H * pad }}
            >
              {options.map((label, i) => (
                <Pressable
                  key={`${label}-${i}`}
                  style={styles.row}
                  onPress={() => {
                    setIndex(i);
                    settling.current = true;
                    scrollRef.current?.scrollTo({ y: i * ROW_H, animated: true });
                    setTimeout(() => {
                      settling.current = false;
                    }, 220);
                  }}
                >
                  <Text style={[styles.rowText, i === index ? styles.rowActive : styles.rowDim]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.footer}>
            <Pressable onPress={onCancel} hitSlop={8}>
              <Text style={styles.cancel}>CANCEL</Text>
            </Pressable>
            <Pressable onPress={() => onSave(index)} hitSlop={8} style={styles.savePad}>
              <Text style={styles.save}>SAVE</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
  },
  card: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    paddingTop: 18,
    paddingBottom: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  title: {
    paddingHorizontal: 20,
    marginBottom: 8,
    color: '#424242',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_500Medium',
  },
  wheel: {
    height: ROW_H * VISIBLE,
    overflow: 'hidden',
  },
  hairline: {
    position: 'absolute',
    left: 24,
    right: 24,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#BDBDBD',
    zIndex: 2,
  },
  row: {
    height: ROW_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    fontSize: 17,
    lineHeight: 22,
  },
  rowActive: {
    color: '#212121',
    fontFamily: 'Inter_600SemiBold',
  },
  rowDim: {
    color: '#BDBDBD',
    fontFamily: 'Inter_400Regular',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  cancel: {
    color: '#9E9E9E',
    fontSize: 14,
    letterSpacing: 0.6,
    fontFamily: 'Inter_600SemiBold',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  savePad: {
    marginLeft: 4,
  },
  save: {
    color: '#212121',
    fontSize: 14,
    letterSpacing: 0.6,
    fontFamily: 'Inter_700Bold',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
});
