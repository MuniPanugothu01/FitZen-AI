import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line, Path } from 'react-native-svg';
import { ArrowLeft, Pause, Play, Square, Trash2 } from 'lucide-react-native';
import type { WorkoutVariation } from '@/src/features/workout/data/workoutDetailSeed';
import { formatSessionClock, repDigits } from '@/src/features/workout/utils/sessionClock';

const VIDEO_BG = '#FEFEFE';
const INK = '#1A1A1A';
const WAVE = [10, 18, 12, 26, 16, 30, 14, 22, 28, 12, 20, 32, 15, 24, 11, 19, 27, 13, 21, 9];

type Props = {
  variation: WorkoutVariation;
  onBack: () => void;
  onDiscard: () => void;
};

export function ActiveExerciseView({ variation, onBack, onDiscard }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const target = variation.reps ?? 20;
  const [reps, setReps] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const digits = repDigits(reps);
  const frame = Math.min(width, 430);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [paused]);

  const addRep = () => setReps((value) => Math.min(target, value + 1));

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style="dark" />
      <View style={[styles.frame, { maxWidth: frame }]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            style={styles.roundBtn}
          >
            <ArrowLeft size={20} color={INK} strokeWidth={2.4} />
          </Pressable>
          <Text style={styles.title} numberOfLines={1}>
            {variation.title}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Discard exercise"
            onPress={onDiscard}
            style={styles.roundBtn}
          >
            <Trash2 size={18} color={INK} strokeWidth={2.2} />
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel="Count a rep" onPress={addRep}>
          <ExerciseMedia variation={variation} paused={paused} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${reps} reps`}
          onPress={addRep}
          style={styles.digitRow}
        >
          <FlipDigit value={digits[0]} />
          <FlipDigit value={digits[1]} />
        </Pressable>

        <RepGauge width={frame} />

        <View style={styles.repsPill}>
          <View style={styles.dot} />
          <Text style={styles.repsText}>
            {reps} of {target} reps
          </Text>
        </View>

        <View style={styles.spacer} />

        <View style={[styles.dock, { marginBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.timerPill}>
            <View style={styles.dot} />
            <Text style={styles.timerText}>{formatSessionClock(elapsed)}</Text>
          </View>
          <View style={styles.controls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stop exercise"
              onPress={onBack}
              style={styles.stopBtn}
            >
              <Square size={14} color={INK} fill={INK} strokeWidth={0} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={paused ? 'Resume exercise' : 'Pause exercise'}
              onPress={() => setPaused((value) => !value)}
              style={styles.pauseBtn}
            >
              {paused ? (
                <Play size={18} color="#FFFFFF" fill="#FFFFFF" strokeWidth={0} />
              ) : (
                <Pause size={18} color="#FFFFFF" fill="#FFFFFF" strokeWidth={0} />
              )}
            </Pressable>
            <View style={styles.waveCard}>
              <Waveform progress={Math.min(1, (elapsed % 60) / 60)} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function ExerciseMedia({
  variation,
  paused,
}: {
  variation: WorkoutVariation;
  paused: boolean;
}) {
  if (variation.video) return <LoopVideo source={variation.video} paused={paused} />;
  return (
    <Image
      source={variation.image}
      contentFit="contain"
      style={styles.hero}
    />
  );
}

function LoopVideo({ source, paused }: { source: number; paused: boolean }) {
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);

  return (
    <View style={styles.heroClip}>
      <VideoView
        player={player}
        style={styles.heroVideo}
        contentFit="contain"
        nativeControls={false}
        surfaceType="textureView"
      />
    </View>
  );
}

function FlipDigit({ value }: { value: string }) {
  return (
    <View style={styles.digitCard}>
      <Text style={styles.digitText}>{value}</Text>
      <View style={styles.digitSeam} />
    </View>
  );
}

function RepGauge({ width }: { width: number }) {
  const inset = 0.14;
  const tick = width * 0.05;
  const rx = (width / 2 - 10) / Math.cos(inset) - tick;
  const ry = width * 0.192;
  const cx = width / 2;
  const height = ry + width * 0.08;
  const cy = height - 4;
  const start = Math.PI - inset;
  const sweep = Math.PI - inset * 2;
  const ticks = useMemo(() => {
    const count = 29;
    return Array.from({ length: count }, (_, index) => {
      const angle = start - (index / (count - 1)) * sweep;
      const nx = Math.cos(angle);
      const ny = -Math.sin(angle);
      const x = cx + nx * rx;
      const y = cy + ny * ry;
      return { x1: x, y1: y, x2: x + nx * tick, y2: y + ny * tick };
    }).filter((_, index) => index !== Math.floor(count / 2));
  }, [cx, cy, rx, ry, start, sweep, tick]);

  const needleHalf = width * 0.0165;
  const needleTop = 1;
  const needleTip = cy - ry + width * 0.118;
  const taperAt = needleTip - width * 0.048;
  const needle = [
    `M ${cx - needleHalf} ${needleTop + needleHalf}`,
    `A ${needleHalf} ${needleHalf} 0 0 1 ${cx + needleHalf} ${needleTop + needleHalf}`,
    `L ${cx + needleHalf * 0.62} ${taperAt}`,
    `L ${cx} ${needleTip}`,
    `L ${cx - needleHalf * 0.62} ${taperAt}`,
    'Z',
  ].join(' ');

  return (
    <View style={styles.gauge}>
      <Svg width={width} height={height}>
        {ticks.map((mark, index) => (
          <Line
            key={index}
            x1={mark.x1}
            y1={mark.y1}
            x2={mark.x2}
            y2={mark.y2}
            stroke="#CFCFCF"
            strokeWidth={Math.max(2.2, width * 0.0068)}
            strokeLinecap="round"
          />
        ))}
        <Path d={needle} fill="#F08A2A" />
      </Svg>
    </View>
  );
}

function Waveform({ progress }: { progress: number }) {
  const playhead = Math.round(progress * (WAVE.length - 1));
  return (
    <View style={styles.waveRow}>
      {WAVE.map((height, index) => (
        <View
          key={index}
          style={[
            styles.waveBar,
            {
              height,
              backgroundColor: index === playhead ? '#F08A2A' : '#C8C8C8',
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: VIDEO_BG,
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: INK,
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
  },
  hero: {
    width: '100%',
    height: 332,
    backgroundColor: VIDEO_BG,
  },
  heroClip: {
    width: '100%',
    height: 332,
    overflow: 'hidden',
    alignItems: 'center',
    backgroundColor: VIDEO_BG,
  },
  heroVideo: {
    width: '108%',
    height: 412,
    marginTop: -58,
    backgroundColor: VIDEO_BG,
  },
  digitRow: {
    marginTop: -12,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
  },
  digitCard: {
    width: 108,
    height: 148,
    borderRadius: 12,
    backgroundColor: '#171717',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  digitText: {
    color: '#FFFFFF',
    fontSize: 76,
    lineHeight: 84,
    fontFamily: 'Inter_700Bold',
  },
  digitSeam: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 2,
    marginTop: -1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  gauge: {
    marginTop: 0,
    marginHorizontal: -22,
    alignItems: 'center',
  },
  repsPill: {
    alignSelf: 'center',
    marginTop: -26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F08A2A',
  },
  repsText: {
    color: '#8A8A8A',
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  spacer: {
    flex: 1,
  },
  dock: {
    paddingTop: 16,
  },
  timerPill: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  timerText: {
    color: '#8A8A8A',
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
  },
  controls: {
    height: 78,
    borderRadius: 39,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  stopBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F1F1F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveCard: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F4F4F4',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 34,
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
});
