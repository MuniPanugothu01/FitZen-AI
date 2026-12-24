export const gatewayRedisKeys = {
  rateLimit: (name: string, subject: string) => `rl:${name}:${subject}`,
  revokedSession: (sessionId: string) => `auth:revoked-sid:${sessionId}`,
  cache: (resource: string, identifier: string) => `fitzen:gateway:v1:cache:public:${resource}:${identifier}`,
};
