import Svg, { Circle, Path } from 'react-native-svg';

type IconProps = { size?: number; color?: string };

export function DottedRing({ size = 32, color = '#8E8E93' }: IconProps) {
  const r = size / 2 - 1.4;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray="1.4 3.1"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

export function PencilIcon({ size = 16, color = '#E8E8E8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.2 5.2 L18.8 9.8 L8.6 20 H4 V15.4 L14.2 5.2 Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path d="M12.6 6.8 L17.2 11.4" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function MoreDotsIcon({ size = 16, color = '#E8E8E8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={6} cy={12} r={1.7} fill={color} />
      <Circle cx={12} cy={12} r={1.7} fill={color} />
      <Circle cx={18} cy={12} r={1.7} fill={color} />
    </Svg>
  );
}

export function DoneCheckIcon({ size = 18 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18">
      <Circle cx={9} cy={9} r={9} fill="#FF6A2A" />
      <Path
        d="M5.1 9.2 L7.7 11.7 L12.9 6.3"
        stroke="#FFFFFF"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export function FlameIcon({ size = 13, color = '#FF6A2A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12.1 2.2c1.1 3.4-.2 5.1.8 7.4.6-1.3 1.8-2.2 1.8-2.2 1.9 2.2 3.5 4.4 3.5 7.3A6.2 6.2 0 0 1 12 21.2 6.2 6.2 0 0 1 5.8 14.7c0-3.8 2.5-6.1 4.1-8.6.5 1.5.4 2.8.4 2.8C11.6 6.6 12.4 4.6 12.1 2.2Z"
        fill={color}
      />
    </Svg>
  );
}

export function CrownIcon({ size = 12, color = '#C8C8C8' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.6 16.8 L5.4 8.2 L9.4 12.2 L12 6.4 L14.6 12.2 L18.6 8.2 L20.4 16.8 Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M4.2 18.6 h15.6" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function ChevronIcon({
  size = 14,
  color = '#D0D0D0',
  dir = 'left',
}: IconProps & { dir?: 'left' | 'right' }) {
  const d = dir === 'left' ? 'M14.2 6.2 L8.6 12 L14.2 17.8' : 'M9.8 6.2 L15.4 12 L9.8 17.8';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={d} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
