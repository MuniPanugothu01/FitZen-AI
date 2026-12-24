import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

const PAGE = '#F4F4F4';
const GREEN = '#006858';
const TRACK = '#DCDBD9';
const KEY = 'fitzen.unitsMeasures';

type Units = {
  weight: 'Kg' | 'Lb';
  height: 'Ft/In' | 'Cm';
  distance: 'km' | 'miles';
  liquid: 'ml' | 'Lb';
};

const DEFAULT_UNITS: Units = {
  weight: 'Kg',
  height: 'Cm',
  distance: 'km',
  liquid: 'ml',
};

const ROWS: { key: keyof Units; label: string; options: [string, string] }[] = [
  { key: 'weight', label: 'Weight', options: ['Kg', 'Lb'] },
  { key: 'height', label: 'Height', options: ['Ft/In', 'Cm'] },
  { key: 'distance', label: 'Distance', options: ['km', 'miles'] },
  { key: 'liquid', label: 'Liquid Volume', options: ['ml', 'Lb'] },
];

function parseUnits(raw: string | null): Units {
  if (!raw) return DEFAULT_UNITS;
  try {
    const value = JSON.parse(raw) as Partial<Units>;
    return {
      weight: value.weight === 'Lb' ? 'Lb' : 'Kg',
      height: value.height === 'Ft/In' ? 'Ft/In' : 'Cm',
      distance: value.distance === 'miles' ? 'miles' : 'km',
      liquid: value.liquid === 'Lb' ? 'Lb' : 'ml',
    };
  } catch {
    return DEFAULT_UNITS;
  }
}

/**
 * Light Units & Measures screen matching the reference toggles and Save Changes button.
 */
export function UnitsMeasuresScreen() {
  const insets = useSafeAreaInsets();
  const [units, setUnits] = useState<Units>(DEFAULT_UNITS);
  const [saved, setSaved] = useState<Units>(DEFAULT_UNITS);
  const dirty =
    units.weight !== saved.weight ||
    units.height !== saved.height ||
    units.distance !== saved.distance ||
    units.liquid !== saved.liquid;

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      const next = parseUnits(raw);
      setUnits(next);
      setSaved(next);
    });
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/app-settings');
  };

  const save = async () => {
    if (!dirty) return;
    await AsyncStorage.setItem(KEY, JSON.stringify(units));
    goBack();
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={{ height: insets.top, backgroundColor: PAGE }} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          onPress={goBack}
          style={styles.backBtn}
        >
          <BackArrow />
        </Pressable>
        <Text style={styles.title}>Units & Measures</Text>
      </View>

      <View style={styles.body}>
        {ROWS.map((row) => (
          <View key={row.key} style={styles.row}>
            <Text style={styles.rowLabel}>{row.label}</Text>
            <View style={styles.track}>
              {row.options.map((option) => {
                const selected = units[row.key] === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${row.label} ${option}`}
                    onPress={() => setUnits((current) => ({ ...current, [row.key]: option }))}
                    style={styles.segmentHit}
                  >
                    <View style={[styles.segment, selected ? styles.segmentOn : null]}>
                      <Text style={[styles.segmentText, selected ? styles.segmentTextOn : null]}>
                        {option}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save Changes"
        accessibilityState={{ disabled: !dirty }}
        disabled={!dirty}
        onPress={save}
      >
        <View
          style={[
            styles.save,
            dirty ? styles.saveOn : null,
            { marginBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
        >
          <Text style={[styles.saveText, dirty ? styles.saveTextOn : null]}>Save Changes</Text>
        </View>
      </Pressable>
    </View>
  );
}

function BackArrow() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        d="M19 12H5M12 19l-7-7 7-7"
        stroke="#111111"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PAGE,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingLeft: 16,
    paddingRight: 16,
  },
  backBtn: {
    width: 24,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginLeft: 16,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '600',
    color: '#111111',
  },
  body: {
    flex: 1,
    paddingTop: 18,
    paddingHorizontal: 20,
  },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '400',
    color: '#1A1A1A',
  },
  track: {
    width: 136,
    height: 36,
    borderRadius: 18,
    backgroundColor: TRACK,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  segmentHit: {
    width: 68,
    height: 36,
  },
  segment: {
    width: 68,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: {
    backgroundColor: GREEN,
  },
  segmentText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  segmentTextOn: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  save: {
    marginHorizontal: 24,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#E2E2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveOn: {
    backgroundColor: GREEN,
  },
  saveText: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '500',
    color: '#A3A0A1',
  },
  saveTextOn: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
