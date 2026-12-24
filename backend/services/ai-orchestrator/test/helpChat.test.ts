import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { MockProvider, type StructuredRequest } from '../src/providers';
import { createAiHarness, type AiHarness } from './harness';

describe('help chat', () => {
  let h: AiHarness;
  const calls: StructuredRequest[] = [];

  beforeAll(async () => {
    h = await createAiHarness({
      provider: new MockProvider((req) => {
        calls.push(req);
        if (req.task === 'help_nutrition') return { reply: 'A balanced plate with protein and vegetables is a good next meal.' };
        if (req.task === 'help_workout') return { reply: 'Keep today’s session easy and stop if a movement causes pain.' };
        if (req.task === 'help_route') return { intent: 'app_help' };
        return { reply: 'Open Settings, then Units & Measures, to change units.' };
      }),
    });
  });

  afterAll(async () => {
    await h.close();
  });

  const post = async (userId: string, body: object) =>
    request(h.app).post(ROUTES.ai.helpChat).set(INTERNAL_AUTH_HEADER, await h.internal(userId)).send(body);

  it('hands a settings question to the support agent', async () => {
    calls.length = 0;
    const res = await post(h.newUserId(), { message: 'Where do I change units in settings?' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reply: 'Open Settings, then Units & Measures, to change units.', intent: 'app_help' });
    expect(calls.map((call) => call.task)).toEqual(['help_support']);
  });

  it('hands a meal question to the nutrition agent and skips the model for emergencies', async () => {
    calls.length = 0;
    const meal = await post(h.newUserId(), { message: 'What should I eat for lunch?' });
    expect(meal.status).toBe(200);
    expect(meal.body.intent).toBe('nutrition');
    expect(calls.map((call) => call.task)).toEqual(['help_nutrition']);

    calls.length = 0;
    const emergency = await post(h.newUserId(), { message: 'I have chest pain' });
    expect(emergency.status).toBe(200);
    expect(emergency.body.intent).toBe('emergency');
    expect(calls).toHaveLength(0);
  });
});
