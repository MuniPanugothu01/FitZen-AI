import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number };

/** Shoe-sole path centered at origin (ball + heel), then translated/rotated. */
function solePath(s: number) {
  // Rounded toe pad connected to a smaller heel — reads as a footprint, not dots.
  return [
    `M ${-2.4 * s} ${-5.2 * s}`,
    `C ${-3.1 * s} ${-3.2 * s} ${-3.1 * s} ${-0.6 * s} ${-2.2 * s} ${0.6 * s}`,
    `C ${-2.8 * s} ${1.4 * s} ${-2.6 * s} ${3.8 * s} ${-1.5 * s} ${4.8 * s}`,
    `C ${-0.6 * s} ${5.5 * s} ${0.6 * s} ${5.5 * s} ${1.5 * s} ${4.8 * s}`,
    `C ${2.6 * s} ${3.8 * s} ${2.8 * s} ${1.4 * s} ${2.2 * s} ${0.6 * s}`,
    `C ${3.1 * s} ${-0.6 * s} ${3.1 * s} ${-3.2 * s} ${2.4 * s} ${-5.2 * s}`,
    `C ${1.4 * s} ${-6.2 * s} ${-1.4 * s} ${-6.2 * s} ${-2.4 * s} ${-5.2 * s}`,
    'Z',
  ].join(' ');
}

/** Teal footprints trail — Start Walking */
export function WalkingReminderIcon({ size = 30 }: IconProps) {
  const c = '#26A69A';
  // Two steps, toes pointing up.
  const prints = [
    { x: 11.2, y: 11.5, rot: 0, s: 1.08 },
    { x: 19, y: 18.8, rot: 0, s: 1.08 },
  ];
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      {prints.map((p) => (
        <G key={`${p.x}-${p.y}`} transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`}>
          <Path d={solePath(p.s)} fill={c} />
        </G>
      ))}
    </Svg>
  );
}

/** Blue runner silhouette — Start Workout (Material-style directions_run) */
export function WorkoutReminderIcon({ size = 30 }: IconProps) {
  const c = '#1E88E5';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M13.49 5.48c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-3.6 13.9l1-4.4 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.3 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1l-5.2 2.2v4.7h2v-3.4l1.8-.7-1.6 8.1-4.9-1-.4 2 7 1.4z"
        fill={c}
      />
    </Svg>
  );
}

/** Orange fork & knife — Track Meal */
export function MealReminderIcon({ size = 30 }: IconProps) {
  const c = '#FB8C00';
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      {/* Fork */}
      <Path d="M7.2 4.2h1.6v6.2H7.2V4.2z" fill={c} />
      <Path d="M10 4.2h1.6v6.2H10V4.2z" fill={c} />
      <Path d="M12.8 4.2h1.6v6.2h-1.6V4.2z" fill={c} />
      <Path d="M8.2 10.2h4.8c.7 0 1.2.5 1.2 1.2v1.2H7V11.4c0-.7.5-1.2 1.2-1.2z" fill={c} />
      <Path d="M9.6 12.4h2.4V25.2H9.6V12.4z" fill={c} />
      {/* Knife */}
      <Path
        d="M18.2 4.5c2.8 0 5.2 2.2 5.2 5.4v5.8c0 .9-.5 1.6-1.3 1.9v7.6h-2.4v-7.6c-.8-.3-1.3-1-1.3-1.9V9.9c0-3.2 2.4-5.4 0-5.4h-.2z"
        fill={c}
      />
      <Path d="M19.4 7.2v7.2h1.8V7.2H19.4z" fill="#FFFFFF" opacity={0.35} />
    </Svg>
  );
}

/** Blue water glass — Drink Water */
export function WaterReminderIcon({ size = 30 }: IconProps) {
  const c = '#29B6F6';
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        d="M8 5.5h14l-1.6 17.4c-.15 1.3-1.2 2.2-2.5 2.2h-5.8c-1.3 0-2.35-.9-2.5-2.2L8 5.5z"
        fill={c}
      />
      <Path d="M9.6 10.2h10.8l-.35 4.2H9.95l-.35-4.2z" fill="#81D4FA" />
      <Rect x={9.4} y={7.2} width={11.2} height={2} rx={0.5} fill="#FFFFFF" opacity={0.9} />
    </Svg>
  );
}

/** Purple tile + bathroom scale — Log Weight */
export function WeightReminderIcon({ size = 30 }: IconProps) {
  const purple = '#9C27B0';
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Rect x={1.5} y={1.5} width={27} height={27} rx={6.5} fill={purple} />
      {/* platform */}
      <Rect x={7.5} y={10} width={15} height={12.5} rx={2.2} fill="#FFFFFF" />
      {/* semicircle dial */}
      <Path d="M10.5 16.2a4.5 4.5 0 0 1 9 0H10.5z" fill={purple} />
      <Path d="M15 16.2l2.2-2.6" stroke="#FFFFFF" strokeWidth={1.5} strokeLinecap="round" />
      <Circle cx={15} cy={16.2} r={1.1} fill="#FFFFFF" />
    </Svg>
  );
}

/** Pink clipboard — Update Health Log */
export function HealthLogReminderIcon({ size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        d="M9 5h12c1.7 0 3 1.3 3 3v15c0 1.7-1.3 3-3 3H9c-1.7 0-3-1.3-3-3V8c0-1.7 1.3-3 3-3z"
        fill="#EF9A9A"
      />
      <Rect x={11} y={3.5} width={8} height={3.6} rx={1.4} fill="#E57373" />
      <Path
        d="M10.5 13h9M10.5 17h9M10.5 21h6"
        stroke="#FFFFFF"
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Green circle + pill — Medicine */
export function MedicineReminderIcon({ size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Circle cx={15} cy={15} r={12.5} fill="#A5D6A7" />
      <Path
        d="M10.2 17.2c-1.6-1.6-1.6-4.1 0-5.7l2.8-2.8c1.6-1.6 4.1-1.6 5.7 0l.3.3-8.5 8.5-.3-.3z"
        fill="#FFFFFF"
      />
      <Path
        d="M11.8 18.8c-1.6-1.6-1.6-4.1 0-5.7l5.7-5.7c1.6-1.6 4.1-1.6 5.7 0 1.6 1.6 1.6 4.1 0 5.7l-5.7 5.7c-1.6 1.6-4.1 1.6-5.7 0z"
        fill="#EF5350"
      />
    </Svg>
  );
}
