/** Mix two #RRGGBB colors. `t` is how much of `b` to use, from 0 to 1. */
export function mixHex(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  const mix = (i: number) => Math.round(A[i] + (B[i] - A[i]) * t);
  return `#${[mix(0), mix(1), mix(2)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

/** Card photo tone, softened toward the active theme background. */
export function washForTheme(tone: string, isDark: boolean, background: string): string {
  return mixHex(tone, background, isDark ? 0.28 : 0.14);
}

export function washIsDark(hex: string): boolean {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 150;
}

export function nextDeckIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return (index + 1) % count;
}

export function prevDeckIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return (index - 1 + count) % count;
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
