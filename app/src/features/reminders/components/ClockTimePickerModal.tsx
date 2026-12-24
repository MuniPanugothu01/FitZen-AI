import { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Keyboard } from 'lucide-react-native';

type Props = {
  visible: boolean;
  hour24: number;
  minute: number;
  onCancel: () => void;
  onOk: (hour24: number, minute: number) => void;
};

type DialMode = 'hour' | 'minute';

const DIAL = 248;
const CENTER = DIAL / 2;
const RADIUS = 92;

function to12h(hour24: number) {
  const h = hour24 % 12;
  return h === 0 ? 12 : h;
}

function to24h(hour12: number, isPm: boolean) {
  if (hour12 === 12) return isPm ? 12 : 0;
  return isPm ? hour12 + 12 : hour12;
}

function angleForHour(hour12: number) {
  return ((hour12 % 12) / 12) * Math.PI * 2 - Math.PI / 2;
}

function angleForMinute(minute: number) {
  return (minute / 60) * Math.PI * 2 - Math.PI / 2;
}

function hourFromAngle(angle: number) {
  let deg = ((angle + Math.PI / 2) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const h = Math.round(deg / 30) % 12;
  return h === 0 ? 12 : h;
}

function minuteFromAngle(angle: number) {
  let deg = ((angle + Math.PI / 2) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return Math.round(deg / 6) % 60;
}

/** Material clock popup — black header, dial, CANCEL / OK (Walk Reminder reference). */
export function ClockTimePickerModal({ visible, hour24, minute, onCancel, onOk }: Props) {
  const [draftHour24, setDraftHour24] = useState(hour24);
  const [draftMinute, setDraftMinute] = useState(minute);
  const [mode, setMode] = useState<DialMode>('hour');
  const [inputMode, setInputMode] = useState(false);

  const isPm = draftHour24 >= 12;
  const hour12 = to12h(draftHour24);

  const openSync = useCallback(() => {
    setDraftHour24(hour24);
    setDraftMinute(minute);
    setMode('hour');
    setInputMode(false);
  }, [hour24, minute]);

  const angle = mode === 'hour' ? angleForHour(hour12) : angleForMinute(draftMinute);
  const handX = CENTER + Math.cos(angle) * RADIUS;
  const handY = CENTER + Math.sin(angle) * RADIUS;

  const applyPoint = useCallback(
    (x: number, y: number) => {
      const a = Math.atan2(y - CENTER, x - CENTER);
      if (mode === 'hour') {
        setDraftHour24(to24h(hourFromAngle(a), isPm));
      } else {
        setDraftMinute(minuteFromAngle(a));
      }
    },
    [isPm, mode],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e: GestureResponderEvent) => {
          applyPoint(e.nativeEvent.locationX, e.nativeEvent.locationY);
        },
        onPanResponderMove: (e: GestureResponderEvent) => {
          applyPoint(e.nativeEvent.locationX, e.nativeEvent.locationY);
        },
        onPanResponderRelease: () => {
          if (mode === 'hour') setMode('minute');
        },
      }),
    [applyPoint, mode],
  );

  const labels = useMemo(() => {
    if (mode === 'hour') {
      return Array.from({ length: 12 }, (_, i) => {
        const n = i === 0 ? 12 : i;
        const a = angleForHour(n);
        return {
          key: n,
          text: String(n),
          x: CENTER + Math.cos(a) * RADIUS,
          y: CENTER + Math.sin(a) * RADIUS,
          selected: n === hour12,
        };
      });
    }
    return Array.from({ length: 12 }, (_, i) => {
      const n = i * 5;
      const a = angleForMinute(n);
      const snapped = Math.round(draftMinute / 5) * 5;
      return {
        key: n,
        text: String(n).padStart(2, '0'),
        x: CENTER + Math.cos(a) * RADIUS,
        y: CENTER + Math.sin(a) * RADIUS,
        selected: (snapped === 60 ? 0 : snapped) === n,
      };
    });
  }, [draftMinute, hour12, mode]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onShow={openSync}
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.timeRow}>
              <Pressable onPress={() => setMode('hour')}>
                <Text style={[styles.timeBig, mode !== 'hour' && styles.timeDim]}>{hour12}</Text>
              </Pressable>
              <Text style={styles.timeBig}>:</Text>
              <Pressable onPress={() => setMode('minute')}>
                <Text style={[styles.timeBig, mode !== 'minute' && styles.timeDim]}>
                  {String(draftMinute).padStart(2, '0')}
                </Text>
              </Pressable>
              <View style={styles.ampmCol}>
                <Pressable
                  onPress={() => {
                    if (isPm) setDraftHour24(draftHour24 - 12);
                  }}
                >
                  <Text style={[styles.ampm, !isPm ? styles.ampmActive : styles.ampmDim]}>AM</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!isPm) setDraftHour24(draftHour24 + 12);
                  }}
                >
                  <Text style={[styles.ampm, isPm ? styles.ampmActive : styles.ampmDim]}>PM</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {!inputMode ? (
            <View style={styles.dialWrap}>
              <View style={styles.dial} {...pan.panHandlers}>
                <Svg width={DIAL} height={DIAL}>
                  <Circle cx={CENTER} cy={CENTER} r={CENTER} fill="#EEEEEE" />
                  <Line
                    x1={CENTER}
                    y1={CENTER}
                    x2={handX}
                    y2={handY}
                    stroke="#000000"
                    strokeWidth={2}
                  />
                  <Circle cx={CENTER} cy={CENTER} r={4} fill="#000000" />
                  <Circle cx={handX} cy={handY} r={20} fill="#000000" />
                </Svg>
                {labels.map((item) => (
                  <View
                    key={item.key}
                    pointerEvents="none"
                    style={[styles.tickLabel, { left: item.x - 16, top: item.y - 16 }]}
                  >
                    <Text style={[styles.tickText, item.selected && styles.tickTextSelected]}>
                      {item.text}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.inputPad}>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.inputBox}
                  keyboardType="number-pad"
                  maxLength={2}
                  value={String(hour12)}
                  onChangeText={(t) => {
                    const n = Number(t);
                    if (!Number.isFinite(n) || n < 1 || n > 12) return;
                    setDraftHour24(to24h(n, isPm));
                  }}
                />
                <Text style={styles.inputColon}>:</Text>
                <TextInput
                  style={styles.inputBox}
                  keyboardType="number-pad"
                  maxLength={2}
                  value={String(draftMinute).padStart(2, '0')}
                  onChangeText={(t) => {
                    const n = Number(t);
                    if (!Number.isFinite(n) || n < 0 || n > 59) return;
                    setDraftMinute(n);
                  }}
                />
              </View>
            </View>
          )}

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toggle keyboard input"
              onPress={() => setInputMode((v) => !v)}
              hitSlop={8}
              style={styles.kbBtn}
            >
              <Keyboard size={22} color="#616161" strokeWidth={2} />
            </Pressable>
            <View style={styles.footerActions}>
              <Pressable onPress={onCancel} hitSlop={8}>
                <Text style={styles.footerBtn}>CANCEL</Text>
              </Pressable>
              <Pressable
                onPress={() => onOk(draftHour24, draftMinute)}
                hitSlop={8}
                style={styles.okPad}
              >
                <Text style={styles.footerBtn}>OK</Text>
              </Pressable>
            </View>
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
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  header: {
    backgroundColor: '#000000',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeBig: {
    color: '#FFFFFF',
    fontSize: 52,
    lineHeight: 60,
    fontFamily: 'Inter_400Regular',
    letterSpacing: 1,
  },
  timeDim: {
    opacity: 0.45,
  },
  ampmCol: {
    marginLeft: 14,
    justifyContent: 'center',
    gap: 2,
  },
  ampm: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.6,
  },
  ampmActive: {
    color: '#FFFFFF',
  },
  ampmDim: {
    color: 'rgba(255,255,255,0.38)',
  },
  dialWrap: {
    alignItems: 'center',
    paddingVertical: 22,
    backgroundColor: '#FFFFFF',
  },
  dial: {
    width: DIAL,
    height: DIAL,
  },
  tickLabel: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickText: {
    color: '#212121',
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  tickTextSelected: {
    color: '#FFFFFF',
    fontFamily: 'Inter_600SemiBold',
  },
  inputPad: {
    minHeight: DIAL + 44,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputBox: {
    width: 72,
    height: 52,
    borderBottomWidth: 2,
    borderBottomColor: '#000000',
    textAlign: 'center',
    fontSize: 28,
    fontFamily: 'Inter_600SemiBold',
    color: '#212121',
  },
  inputColon: {
    fontSize: 28,
    marginHorizontal: 8,
    fontFamily: 'Inter_600SemiBold',
    color: '#212121',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 4,
  },
  kbBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  okPad: {
    marginLeft: 20,
  },
  footerBtn: {
    color: '#212121',
    fontSize: 14,
    letterSpacing: 0.8,
    fontFamily: 'Inter_700Bold',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
});
