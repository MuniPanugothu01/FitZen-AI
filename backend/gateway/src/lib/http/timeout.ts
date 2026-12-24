export function timeoutSignal(timeoutMs: number) {
  return AbortSignal.timeout(timeoutMs);
}
