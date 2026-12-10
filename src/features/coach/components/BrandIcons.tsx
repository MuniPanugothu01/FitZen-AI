import Svg, { Circle, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number; color?: string };

export function InstagramIcon({ size = 20, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x={2.75}
        y={2.75}
        width={18.5}
        height={18.5}
        rx={5.25}
        stroke={color}
        strokeWidth={2}
      />
      <Circle cx={12} cy={12} r={4.25} stroke={color} strokeWidth={2} />
      <Circle cx={17.4} cy={6.6} r={1.25} fill={color} />
    </Svg>
  );
}

export function TikTokIcon({ size = 20, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M16.6 2h-3.27v13.27a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6.05.88.14V9.19a6.2 6.2 0 1 0 5.29 6.13V8.6a8.1 8.1 0 0 0 4.4 1.3V6.63A4.4 4.4 0 0 1 16.6 2z"
      />
    </Svg>
  );
}

export function YouTubeIcon({ size = 20, color = '#FFFFFF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.97C18.88 4 12 4 12 4s-6.88 0-8.59.45A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.97C5.12 20 12 20 12 20s6.88 0 8.59-.45a2.78 2.78 0 0 0 1.95-1.97A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58zM9.75 15.27V8.73L15.5 12z"
      />
    </Svg>
  );
}
