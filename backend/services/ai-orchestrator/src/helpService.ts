import { HelpChatRequestSchema, type HelpChatResponse, type HelpIntent } from '@fitzen/contracts';
import { AppError, consumeRateLimit, parseWith, type Logger, type RedisClient } from '@fitzen/backend-shared';
import type { TokenBudget } from './budget';
import {
  EMERGENCY_REPLY,
  classifyHelpIntent,
  helpRouteAgent,
  specialistFor,
  type HelpReplyInput,
} from './agents/helpAgents';
import { runAgent } from './agents/runAgent';
import type { PlanAgent } from './agents/types';
import { ProviderError, type LlmProvider } from './providers/types';
import { newRunId, traceHandoff } from './telemetry';

const HELP_PER_WINDOW = 20;
const HELP_WINDOW_S = 10 * 60;

export function createHelpService(deps: {
  redis: RedisClient;
  provider: LlmProvider | null;
  budget: TokenBudget;
  logger: Logger;
  maxTokens: number;
}) {
  async function run<I extends object, O>(agent: PlanAgent<I, O>, input: I, userId: string, requestId: string, workflowRunId: string) {
    if (!deps.provider) throw new AppError(503, 'AI_UNAVAILABLE', 'Help chat is turned off on this server.');
    const agentDeps = { provider: deps.provider, budget: deps.budget, logger: deps.logger, maxTokens: Math.min(deps.maxTokens, 400) };
    for (let attempt = 0; ; attempt += 1) {
      try {
        return (await runAgent(agent, input, { userId, requestId, workflowRunId }, agentDeps)).output;
      } catch (err) {
        if (!(err instanceof ProviderError)) throw err;
        if (err.kind === 'invalid_output' && attempt === 0) continue;
        if (err.kind === 'budget_exceeded' || err.kind === 'rate_limited') {
          throw new AppError(429, 'RATE_LIMITED', 'Help chat is busy right now. Please try again in a minute.');
        }
        throw new AppError(503, 'AI_UNAVAILABLE', 'Help chat is unavailable right now. Please try again.');
      }
    }
  }

  return {
    async chat(userId: string, body: unknown, requestId: string): Promise<HelpChatResponse> {
      const input = parseWith(HelpChatRequestSchema, body);
      const limit = await consumeRateLimit(deps.redis, `ai-help:${userId}`, HELP_PER_WINDOW, HELP_WINDOW_S);
      if (!limit.allowed) {
        throw new AppError(429, 'RATE_LIMITED', 'You are sending help messages very quickly. Please wait a few minutes.');
      }

      const workflowRunId = newRunId();
      let intent = classifyHelpIntent(input.message);
      if (intent === 'emergency') return { reply: EMERGENCY_REPLY, intent };

      if (!intent) {
        const routed = await run(helpRouteAgent, { message: input.message }, userId, requestId, workflowRunId);
        intent = routed.intent === 'emergency' ? 'emergency' : routed.intent;
        if (intent === 'emergency') return { reply: EMERGENCY_REPLY, intent };
      }

      const specialist = specialistFor(intent);
      const replyInput: HelpReplyInput = { message: input.message, history: input.history, intent };
      const output = await traceHandoff(deps.logger, { workflowRunId, from: 'help_route', to: specialist.task }, () =>
        run(specialist, replyInput, userId, requestId, workflowRunId),
      );
      return { reply: output.reply, intent: intent as HelpIntent };
    },
  };
}

export type HelpService = ReturnType<typeof createHelpService>;
