import { Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgGradient,
  Path,
  Stop,
  Line,
} from 'react-native-svg';
import { Pause, SkipForward, X } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';

type CardioActivityCardProps = {
  width: number;
};

const WAVE_TEAL = '#2EC4B6';
const CARD_BG = '#1C1C1E';

/**
 * Reference top card: stacked lime/teal layers + HR wave + timer + music controls.
 */
export function CardioActivityCard({ width }: CardioActivityCardProps) {
  const cardWidth = width - 40;
  const cardHeight = 280;
  const waveW = cardWidth - 36;
  const waveH = 72;
  const bpmX = waveW * 0.42;

  // Smooth cardio-style wave path
  const wavePath = `
    M 0 ${waveH * 0.55}
    C ${waveW * 0.08} ${waveH * 0.15}, ${waveW * 0.16} ${waveH * 0.9}, ${waveW * 0.24} ${waveH * 0.45}
    S ${waveW * 0.36} ${waveH * 0.1}, ${waveW * 0.42} ${waveH * 0.38}
    S ${waveW * 0.52} ${waveH * 0.85}, ${waveW * 0.6} ${waveH * 0.42}
    S ${waveW * 0.72} ${waveH * 0.12}, ${waveW * 0.8} ${waveH * 0.5}
    S ${waveW * 0.92} ${waveH * 0.75}, ${waveW} ${waveH * 0.4}
  `;

  const fillPath = `${wavePath} L ${waveW} ${waveH} L 0 ${waveH} Z`;

  return (
    <View style={{ width: cardWidth, alignSelf: 'center' }}>
      {/* Stacked under-layers (double div style) */}
      <View
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          bottom: -10,
          height: 28,
          borderRadius: 22,
          backgroundColor: WAVE_TEAL,
          opacity: 0.85,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 5,
          right: 5,
          bottom: -5,
          height: 28,
          borderRadius: 22,
          backgroundColor: colors.primary,
          opacity: 0.95,
        }}
      />

      {/* Main dark card */}
      <View
        style={{
          backgroundColor: CARD_BG,
          borderRadius: 28,
          paddingTop: 22,
          paddingBottom: 18,
          paddingHorizontal: 18,
          overflow: 'hidden',
        }}
      >
        <Text
          className="text-center font-semibold text-[17px]"
          style={{ color: colors.white }}
        >
          High Intensity Cardio
        </Text>

        <View style={{ marginTop: 18, height: waveH + 36 }}>
          {/* BPM bubble */}
          <View
            style={{
              position: 'absolute',
              left: Math.max(0, bpmX - 36),
              top: 0,
              zIndex: 2,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: colors.white,
              borderWidth: 1.5,
              borderColor: colors.black,
            }}
          >
            <Text
              className="font-semibold text-[12px]"
              style={{ color: colors.black }}
            >
              103 bpm
            </Text>
          </View>

          <Svg
            width={waveW}
            height={waveH + 28}
            style={{ position: 'absolute', top: 28, left: 0 }}
          >
            <Defs>
              <SvgGradient id="waveFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={WAVE_TEAL} stopOpacity="0.45" />
                <Stop offset="1" stopColor={WAVE_TEAL} stopOpacity="0" />
              </SvgGradient>
            </Defs>
            <Line
              x1={bpmX}
              y1={0}
              x2={bpmX}
              y2={waveH * 0.38}
              stroke="rgba(255,255,255,0.75)"
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
            <Path d={fillPath} fill="url(#waveFill)" />
            <Path
              d={wavePath}
              fill="none"
              stroke={WAVE_TEAL}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle
              cx={bpmX}
              cy={waveH * 0.38}
              r={5}
              fill={WAVE_TEAL}
              stroke={colors.white}
              strokeWidth={1.5}
            />
          </Svg>
        </View>

        <Text
          className="mt-1 text-center font-bold text-[40px] leading-[46px]"
          style={{ color: colors.white, letterSpacing: 1 }}
        >
          12:54
        </Text>

        {/* Music controls */}
        <View className="mt-4 flex-row items-center justify-center">
          <View className="h-10 w-10 items-center justify-center">
            <X size={22} color={colors.white} strokeWidth={2.25} />
          </View>
          <View
            className="mx-8 h-14 w-14 items-center justify-center rounded-[16px]"
            style={{ backgroundColor: colors.white }}
          >
            <Pause size={26} color={colors.black} strokeWidth={2.5} fill={colors.black} />
          </View>
          <View className="h-10 w-10 items-center justify-center">
            <SkipForward size={22} color={colors.white} strokeWidth={2.25} fill={colors.white} />
          </View>
        </View>
      </View>
    </View>
  );
}
