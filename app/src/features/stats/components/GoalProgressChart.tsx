import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import {
  CHART_Y_TICKS,
  WEEK_WEIGHTS,
} from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  selectedIndex?: number;
};

function catmullRomPath(
  points: { x: number; y: number }[],
): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${p2.x} ${p2.y}`;
  }
  return d;
}

/**
 * Goal Progress line chart matching the stats reference.
 */
export function GoalProgressChart({ selectedIndex = 2 }: Props) {
  const { width: screenW } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const [activeIndex] = useState(selectedIndex);
  const lineColor = colors.text;
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : '#ECEEF0';
  const pointFill = colors.card;

  const chartW = Math.min(screenW - 72, 340);
  const chartH = 180;
  const padL = 28;
  const padR = 8;
  const padT = 28;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const yMin = 76;
  const yMax = 82;

  const points = useMemo(
    () =>
      WEEK_WEIGHTS.map((item, index) => {
        const x = padL + (index / (WEEK_WEIGHTS.length - 1)) * innerW;
        const y =
          padT + ((yMax - item.value) / (yMax - yMin)) * innerH;
        return { x, y, ...item };
      }),
    [innerH, innerW],
  );

  const linePath = useMemo(() => catmullRomPath(points), [points]);
  const active = points[activeIndex];

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Text style={[styles.title, { color: colors.text }]}>Goal Progress</Text>

      <View style={styles.chartWrap}>
        <Svg width={chartW} height={chartH}>
          {CHART_Y_TICKS.map((tick) => {
            const y = padT + ((yMax - tick) / (yMax - yMin)) * innerH;
            return (
              <G key={`y-${tick}`}>
                <Line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke={gridColor}
                  strokeWidth={1}
                />
                <SvgText x={0} y={y + 4} fill={colors.textMuted} fontSize="11">
                  {tick}
                </SvgText>
              </G>
            );
          })}

          <Path
            d={linePath}
            stroke={lineColor}
            strokeWidth={3.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((point, index) => (
            <Circle
              key={point.day}
              cx={point.x}
              cy={point.y}
              r={index === activeIndex ? 6 : 5}
              fill={pointFill}
              stroke={lineColor}
              strokeWidth={2.5}
            />
          ))}

          {active ? (
            <G>
              <Rect
                x={active.x - 30}
                y={active.y - 38}
                width={60}
                height={26}
                rx={8}
                fill={colors.inverse}
              />
              <SvgText
                x={active.x}
                y={active.y - 20}
                fill={isDark ? '#111111' : '#FFFFFF'}
                fontSize="12"
                fontWeight="700"
                textAnchor="middle"
              >
                {`${active.value} kg`}
              </SvgText>
              <Path
                d={`M ${active.x - 6} ${active.y - 12} L ${active.x} ${active.y - 5} L ${active.x + 6} ${active.y - 12} Z`}
                fill={colors.inverse}
              />
            </G>
          ) : null}
        </Svg>

        <View
          style={[
            styles.xLabels,
            { width: chartW, paddingLeft: padL, paddingRight: padR },
          ]}
        >
          {WEEK_WEIGHTS.map((item) => (
            <Text
              key={item.day}
              style={[styles.xLabel, { color: colors.textMuted }]}
            >
              {item.day}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  title: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
    marginBottom: 8,
  },
  chartWrap: {
    alignItems: 'center',
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  xLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
    width: 36,
    textAlign: 'center',
  },
});
