import Svg, { Circle, Line, Path } from 'react-native-svg';

type IconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
};

/**
 * Streaks — reference rocket:
 * rounded capsule pointing up-right, round window, twin side fins,
 * three short thrust dashes trailing the tail.
 */
export function StreaksRocketIcon({
  size = 20,
  color = '#111111',
  strokeWidth = 1.7,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Capsule hull */}
      <Path
        d="M9.1 13.5c1.35-2.85 3.7-5.55 6.85-7.35 1.65 2.7 1.55 5.85-.2 8.55-2.7-1.2-5.15-1.85-6.65-1.2z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Rounded nose */}
      <Path
        d="M16 6.15c1.2-.2 2.45 0 3.55.65-.45 1.1-1.1 2.1-1.9 2.95"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Window */}
      <Circle cx={14.05} cy={10.55} r={1.3} stroke={color} strokeWidth={strokeWidth} />
      {/* Lower-left fin */}
      <Path
        d="M9 13.45C7.05 14.55 5.7 16.15 5.25 18c1.85-.15 3.35-.95 4.25-2.2"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Lower-right fin */}
      <Path
        d="M11.15 15.55c.65 1.8 1.75 3.15 3.25 3.95-.2-1.75-.95-3.2-2.15-4.15"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Three thrust dashes */}
      <Line x1={3.85} y1={16.55} x2={5.7} y2={14.95} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1={3.15} y1={18.15} x2={5.1} y2={16.4} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1={4.65} y1={19.35} x2={6.45} y2={17.7} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** Clock face with a clockwise open ring arrow — Reminders. */
export function RemindersClockIcon({
  size = 20,
  color = '#111111',
  strokeWidth = 1.8,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.7 3.7a8.5 8.5 0 1 0 4.2 4.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <Path
        d="M20.2 4.1l-1.1 4.1-4.1-1.1"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 8.4v4.1l3.4 2"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Unlocked padlock with open shackle — Activate Plan. */
export function ActivatePlanLockIcon({
  size = 20,
  color = '#111111',
  strokeWidth = 1.8,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8.1 10.7V7.8a3.9 3.9 0 0 1 7.7.2"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <Path
        d="M6.5 10.7h11c.9 0 1.6.7 1.6 1.6v7.1c0 .9-.7 1.6-1.6 1.6h-11c-.9 0-1.6-.7-1.6-1.6v-7.1c0-.9.7-1.6 1.6-1.6z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <Path
        d="M12 14v2.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <Circle cx={12} cy={13.5} r={1.05} fill={color} />
    </Svg>
  );
}
