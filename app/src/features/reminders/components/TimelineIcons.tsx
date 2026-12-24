import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number; color?: string };

export function AlarmTitleIcon({ size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5.2 6.2 L7.6 8.1" stroke="#E53935" strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M18.8 6.2 L16.4 8.1" stroke="#E53935" strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M8.2 4.6 C7.2 3.2 5.4 3.4 5 4.8" stroke="#E53935" strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M15.8 4.6 C16.8 3.2 18.6 3.4 19 4.8" stroke="#E53935" strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={12} cy={13.2} r={6.6} stroke="#E53935" strokeWidth={1.8} />
      <Path d="M12 13.2 V9.6" stroke="#E53935" strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M12 13.2 L14.8 14.6" stroke="#E53935" strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M8.4 19.4 L7.2 21" stroke="#E53935" strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M15.6 19.4 L16.8 21" stroke="#E53935" strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function MoonIcon({ size = 22, color = '#9A9A9A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Circle cx={11} cy={11} r={10} fill="#F4F4F4" stroke="#D0D0D0" strokeWidth={1.3} />
      <Path
        d="M13.2 5.4A5.4 5.4 0 1 0 16.4 13.6 4.4 4.4 0 0 1 13.2 5.4Z"
        stroke={color}
        strokeWidth={1.4}
        fill="none"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SunIcon({ size = 22, color = '#9A9A9A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22">
      <Circle cx={11} cy={11} r={10} fill="#F4F4F4" stroke="#D0D0D0" strokeWidth={1.3} />
      <Circle cx={11} cy={11} r={2.6} stroke={color} strokeWidth={1.3} fill="none" />
      <Path
        d="M11 4.2v1.5M11 16.3v1.5M4.2 11h1.5M16.3 11h1.5M6.1 6.1l1.1 1.1M14.8 14.8l1.1 1.1M15.9 6.1l-1.1 1.1M7.2 14.8l-1.1 1.1"
        stroke={color}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ExpandArrowsIcon({ size = 16, color = '#6FA83A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7 10 L12 5.5 L17 10" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M7 14 L12 18.5 L17 14" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function StudyBookIcon({ size = 16, color = '#8E8E8E' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4.5 6.2h6.4c1.5 0 2.4.8 2.4 2.1V19c0-1.1-.9-1.8-2.2-1.8H4.5V6.2Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path
        d="M19.5 6.2h-6.4c-1.5 0-2.4.8-2.4 2.1V19c0-1.1.9-1.8 2.2-1.8H19.5V6.2Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function WorkoutGlyphIcon({ size = 16, color = '#E57373' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={2.4} y={9.2} width={2.2} height={5.6} rx={0.8} stroke={color} strokeWidth={1.5} />
      <Rect x={5.2} y={7.4} width={2.4} height={9.2} rx={0.8} stroke={color} strokeWidth={1.5} />
      <Rect x={16.4} y={7.4} width={2.4} height={9.2} rx={0.8} stroke={color} strokeWidth={1.5} />
      <Rect x={19.4} y={9.2} width={2.2} height={5.6} rx={0.8} stroke={color} strokeWidth={1.5} />
      <Path d="M7.6 12 h8.8" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function CheckCircleIcon({ size = 26 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      <Circle cx={13} cy={13} r={13} fill="#B5B5B5" />
      <Path
        d="M7.4 13.3 L11.1 16.8 L18.6 9.1"
        stroke="#FFFFFF"
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export function BellCircleIcon({ size = 26 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      <Circle cx={13} cy={13} r={12.2} fill="#FFFFFF" stroke="#F3C9C9" strokeWidth={1.2} />
      <Path
        d="M13 7.1c-2.4 0-4.1 1.8-4.1 4.1v2.2l-1.2 1.7h10.6L17.1 13.4V11.2c0-2.3-1.7-4.1-4.1-4.1Z"
        stroke="#E57373"
        strokeWidth={1.4}
        fill="none"
        strokeLinejoin="round"
      />
      <Path d="M11.3 17.5c.4.8 1.1 1.2 1.7 1.2s1.3-.4 1.7-1.2" stroke="#E57373" strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

export function ClockTinyIcon({ size = 12, color = '#9A9A9A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8} stroke={color} strokeWidth={1.8} />
      <Path d="M12 8.1 v4.1 L15.1 14" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function RepeatTinyIcon({ size = 12, color = '#9A9A9A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7.2 8.2 H15.4 a3.2 3.2 0 0 1 0 6.4 H13.6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Path d="M9.4 5.8 L7.1 8.2 L9.4 10.6" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function HourglassTinyIcon({ size = 12, color = '#9A9A9A' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7 4.2 h10" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M7 19.8 h10" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path
        d="M8.2 4.2c0 4.6 7.6 4.6 7.6 7.8 0 3.2-7.6 3.2-7.6 7.8"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <Path
        d="M15.8 4.2c0 4.6-7.6 4.6-7.6 7.8 0 3.2 7.6 3.2 7.6 7.8"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function LeafCorner({ flip = false }: { flip?: boolean }) {
  return (
    <Svg
      width={62}
      height={58}
      viewBox="0 0 62 58"
      style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      <Ellipse cx={18} cy={50} rx={16} ry={7} fill="#E8F5D0" />
      <Path d="M8 54 C10 36, 22 28, 18 12 C30 24, 32 40, 16 54 Z" fill="#C5E1A5" />
      <Path d="M20 54 C24 40, 38 36, 40 20 C48 34, 42 48, 28 56 Z" fill="#AED581" />
      <Path d="M4 56 C9 46, 15 42, 16 34" stroke="#9CCC65" strokeWidth={1.4} fill="none" />
    </Svg>
  );
}

export function PlusIcon({ size = 26 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 5 v14 M5 12 h14" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

export function TimelineDot({ active = false }: { active?: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 18 18">
      <Circle
        cx={9}
        cy={9}
        r={7}
        fill={active ? '#FFFFFF' : '#EFEFEF'}
        stroke={active ? '#20A98B' : '#C8C8C8'}
        strokeWidth={2}
      />
      <Circle cx={9} cy={9} r={active ? 3.1 : 2.4} fill={active ? '#20A98B' : '#C8C8C8'} />
    </Svg>
  );
}
