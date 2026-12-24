import Svg, { Circle, Path } from 'react-native-svg';

/** Waving Indian flag for the +91 phone field. */
export function IndiaFlagIcon({ width = 26, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 26 18">
      <Path
        d="M1.2 2.2 C 6 0.6, 10 3.6, 14.2 2.1 C 18.2 0.7, 22 3.2, 24.8 2.4 V 7.1 C 21.8 8, 18.2 5.4, 14.2 6.8 C 10 8.3, 6 5.2, 1.2 6.8 Z"
        fill="#FF9933"
      />
      <Path
        d="M1.2 6.8 C 6 5.2, 10 8.3, 14.2 6.8 C 18.2 5.4, 21.8 8, 24.8 7.1 V 11.4 C 21.8 12.3, 18.2 9.7, 14.2 11.1 C 10 12.6, 6 9.5, 1.2 11.1 Z"
        fill="#FFFFFF"
      />
      <Path
        d="M1.2 11.1 C 6 9.5, 10 12.6, 14.2 11.1 C 18.2 9.7, 21.8 12.3, 24.8 11.4 V 16.2 C 22 15.2, 18.2 17.4, 14.2 15.8 C 10 14.3, 6 17.2, 1.2 15.6 Z"
        fill="#138808"
      />
      <Circle cx={13} cy={9} r={1.7} stroke="#000080" strokeWidth={0.55} fill="none" />
      <Circle cx={13} cy={9} r={0.35} fill="#000080" />
    </Svg>
  );
}

export function MailGlyph({ size = 24, color = '#2F2F2F' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 6.5h16c.8 0 1.5.7 1.5 1.5v8c0 .8-.7 1.5-1.5 1.5H4c-.8 0-1.5-.7-1.5-1.5V8c0-.8.7-1.5 1.5-1.5z"
        stroke={color}
        strokeWidth={1.7}
      />
      <Path d="M3.2 7.2L12 13.2l8.8-6" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
    </Svg>
  );
}

/** Rounded L elbows with a center gap so “Or” sits between the two lines. */
export function OrSocialConnectors({ width = 248, height = 42 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 248 42">
      <Path
        d="M108 11 H 62 Q 46 11 46 27 V 40"
        stroke="#D8D8D8"
        strokeWidth={1.2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M140 11 H 186 Q 202 11 202 27 V 40"
        stroke="#D8D8D8"
        strokeWidth={1.2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
