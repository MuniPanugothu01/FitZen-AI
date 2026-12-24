export type Upstream = 'auth' | 'profile' | 'ai' | 'social' | 'nutrition' | 'media';
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type UpstreamTarget = { name: string; baseUrl: string; audience: string };

export type RouteEntry = {
  method: Method;
  path: string;
  upstream: Upstream;
  auth: boolean;
  sensitive?: boolean;
  devOnly?: boolean;
  bodyLimit?: string;
  timeoutMs?: number;
};
