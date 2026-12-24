import { timeoutSignal } from './timeout';

export async function gatewayFetch(url: URL, init: RequestInit, timeoutMs: number) {
  return fetch(url, { ...init, redirect: 'manual', signal: timeoutSignal(timeoutMs) });
}
