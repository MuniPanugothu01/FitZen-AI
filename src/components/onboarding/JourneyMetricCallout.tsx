import { Text, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { colors } from '@/src/constants/colors';

type CalloutSide = 'left' | 'right';

type JourneyMetricCalloutProps = {
  label: string;
  /** Anchor on body as % of the hero image box */
  anchorX: number;
  anchorY: number;
  /** Bubble top-left as % of the hero image box */
  bubbleX: number;
  bubbleY: number;
  side: CalloutSide;
  containerWidth: number;
  containerHeight: number;
};

/**
 * White body dot → bent white line → dark metric pill.
 */
export function JourneyMetricCallout({
  label,
  anchorX,
  anchorY,
  bubbleX,
  bubbleY,
  side,
  containerWidth,
  containerHeight,
}: JourneyMetricCalloutProps) {
  const ax = (anchorX / 100) * containerWidth;
  const ay = (anchorY / 100) * containerHeight;
  const bx = (bubbleX / 100) * containerWidth;
  const by = (bubbleY / 100) * containerHeight;

  const bubbleMidY = by + 16;
  // Approximate pill width for line join
  const bubbleWidth = Math.min(132, label.length * 8.2 + 28);
  const bubbleEdgeX = side === 'left' ? bx + bubbleWidth : bx;
  const elbowX =
    side === 'left'
      ? bubbleEdgeX + (ax - bubbleEdgeX) * 0.55
      : bx - (bx - ax) * 0.35;
  const elbowY = bubbleMidY;

  const points =
    side === 'left'
      ? `${bubbleEdgeX},${bubbleMidY} ${elbowX},${elbowY} ${ax},${ay}`
      : `${ax},${ay} ${elbowX},${ay} ${elbowX},${elbowY} ${bubbleEdgeX},${bubbleMidY}`;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: containerWidth,
        height: containerHeight,
      }}
    >
      <Svg
        width={containerWidth}
        height={containerHeight}
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <Polyline
          points={points}
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Circle cx={ax} cy={ay} r={4.5} fill={colors.white} />
      </Svg>

      <View
        style={{
          position: 'absolute',
          left: bx,
          top: by,
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 999,
          backgroundColor: 'rgba(32,32,32,0.82)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.14)',
        }}
      >
        <Text
          className="font-medium text-[13px]"
          style={{ color: colors.white }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}
