import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

function polar(cx: number, cy: number, r: number, angle: number) {
  return {
    x: cx + r * Math.cos(angle),
    y: cy - r * Math.sin(angle),
  };
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
) {
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, to);
  const delta = Math.abs(from - to);
  const largeArc = delta > Math.PI ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

type Props = {
  caption: string;
  /** null renders a placeholder dash. */
  value: number | null;
  /** 0–1; 0 hides the progress arc. */
  progress: number;
};

/**
 * Semi-circle gauge — light track + dark progress, value in the middle.
 */
export function HomeKcalGauge({ caption, value: centerValue, progress }: Props) {
  const { width: screenW } = useWindowDimensions();
  const size = Math.min(220, screenW * 0.52);
  const stroke = 14;
  const cx = size / 2;
  const cy = size / 2;
  const radius = (size - stroke) / 2 - 4;
  const clamped = Math.max(0.02, Math.min(0.98, progress));

  const startAngle = Math.PI;
  const endAngle = 0;
  const progressAngle = startAngle - clamped * Math.PI;

  const track = arcPath(cx, cy, radius, startAngle, endAngle);
  const value = arcPath(cx, cy, radius, startAngle, progressAngle);
  const tip = polar(cx, cy, radius, progressAngle);
  const height = cy + stroke / 2 + 4;

  return (
    <View style={[styles.wrap, { width: size, height }]}>
      <Svg width={size} height={height}>
        <Path
          d={track}
          stroke="rgba(255,255,255,0.72)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="butt"
        />
        {progress > 0 ? (
          <>
            <Path
              d={value}
              stroke="#1B2A2F"
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="butt"
            />
            <Circle cx={tip.x} cy={tip.y} r={stroke / 2 + 0.5} fill="#1B2A2F" />
          </>
        ) : null}
      </Svg>

      <View style={styles.label} pointerEvents="none">
        <Text style={styles.caption}>{caption}</Text>
        <Text style={styles.value}>{centerValue ?? '—'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  label: {
    position: 'absolute',
    top: '38%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  caption: {
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#1B2A2F',
  },
  value: {
    marginTop: 2,
    fontSize: 42,
    lineHeight: 48,
    fontFamily: 'Inter_700Bold',
    color: '#1B2A2F',
    letterSpacing: -1,
  },
});
