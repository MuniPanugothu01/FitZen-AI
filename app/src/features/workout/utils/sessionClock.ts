export function formatSessionClock(totalSec: number) {
  const safe = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function repDigits(count: number) {
  const padded = String(Math.max(0, Math.min(99, Math.floor(count)))).padStart(2, '0');
  return [padded[0], padded[1]] as const;
}
