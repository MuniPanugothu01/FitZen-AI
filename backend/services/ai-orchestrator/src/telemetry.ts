import { randomUUID } from 'node:crypto';
import type { Logger } from '@fitzen/backend-shared';
import { ProviderError, type AgentTask, type LlmProvider } from './providers/types';

/**
 * Agent, LLM and tool events. Metadata only: ids, model, durations, token
 * counts and error categories. Prompts, inputs, outputs and tool arguments
 * are never passed here. Request, trace and job ids come from the logger's
 * context mixin.
 */

export const AGENT_IDS: Record<AgentTask, string> = {
  nutrition: 'nutrition-planner',
  workout: 'workout-planner',
  food_estimate: 'food-estimator',
  food_suggest: 'food-suggester',
  help_route: 'help-router',
  help_support: 'help-support',
  help_nutrition: 'help-nutrition',
  help_workout: 'help-workout',
};

export const newRunId = () => randomUUID();

/** A stable, non-sensitive category for an error (never its message). */
export function errorCategory(err: unknown): string {
  if (err instanceof ProviderError) return err.kind;
  const name = (err as Error | undefined)?.name;
  if (name === 'TimeoutError' || name === 'AbortError') return 'timeout';
  if (name === 'AppError') return `app_${(err as { code?: string }).code ?? 'error'}`.toLowerCase();
  if (name === 'ContextError' || name === 'ImageProviderError') return `${name === 'ContextError' ? 'context' : 'image'}_${(err as { kind?: string }).kind ?? 'error'}`;
  return 'internal';
}

/** `provider` is null when AI is switched off; the agents are then reported as disabled. */
export function announceAgents(logger: Logger, tasks: AgentTask[], provider: Pick<LlmProvider, 'name' | 'model'> | null) {
  for (const task of tasks) {
    logger.info(
      {
        event: 'agent.initialized',
        agentId: AGENT_IDS[task],
        agentType: task,
        status: provider ? 'enabled' : 'disabled',
        ...(provider ? { provider: provider.name, model: provider.model } : {}),
      },
      'agent initialized',
    );
  }
}

export type AgentRunMeta = { task: AgentTask; runId: string; workflowRunId?: string; provider: string; model: string };

export function agentStarted(logger: Logger, meta: AgentRunMeta) {
  logger.info({ event: 'agent.started', agentId: AGENT_IDS[meta.task], agentType: meta.task, ...meta }, 'agent started');
}

export function agentCompleted(
  logger: Logger,
  meta: AgentRunMeta & { durationMs: number; inputTokens: number; outputTokens: number; shortened?: boolean },
) {
  logger.info(
    { event: 'agent.completed', agentId: AGENT_IDS[meta.task], agentType: meta.task, status: 'success', ...meta },
    'agent completed',
  );
}

export function agentFailed(logger: Logger, meta: AgentRunMeta & { durationMs: number; error: unknown; rules?: string[] }) {
  const { error, ...rest } = meta;
  const category = errorCategory(error);
  logger.warn(
    {
      event: category === 'timeout' ? 'agent.timeout' : 'agent.failed',
      agentId: AGENT_IDS[meta.task],
      agentType: meta.task,
      status: 'failure',
      errorCategory: category,
      retryable: error instanceof ProviderError ? error.retryable : false,
      ...rest,
    },
    'agent failed',
  );
}

export type HandoffMeta = { workflowRunId: string; from: AgentTask; to: AgentTask };

/** Runs the receiving agent of a handoff, emitting started/completed/failed around it. */
export async function traceHandoff<T>(logger: Logger, meta: HandoffMeta, fn: () => Promise<T>): Promise<T> {
  const base = { ...meta, fromAgentId: AGENT_IDS[meta.from], toAgentId: AGENT_IDS[meta.to] };
  const started = Date.now();
  logger.info({ event: 'agent.handoff.started', ...base }, 'agent handoff started');
  try {
    const result = await fn();
    logger.info({ event: 'agent.handoff.completed', ...base, durationMs: Date.now() - started }, 'agent handoff completed');
    return result;
  } catch (err) {
    logger.warn(
      { event: 'agent.handoff.failed', ...base, errorCategory: errorCategory(err), durationMs: Date.now() - started },
      'agent handoff failed',
    );
    throw err;
  }
}

/**
 * Wraps a call to an external capability (profile context, image search).
 * Only the tool name, duration and outcome are logged.
 */
export async function traceTool<T>(logger: Logger, tool: string, fn: () => Promise<T>, meta: Record<string, string | number> = {}): Promise<T> {
  const started = Date.now();
  logger.debug({ event: 'tool.execution.started', tool, ...meta }, 'tool started');
  try {
    const result = await fn();
    logger.info({ event: 'tool.execution.completed', tool, status: 'success', durationMs: Date.now() - started, ...meta }, 'tool completed');
    return result;
  } catch (err) {
    logger.warn(
      { event: 'tool.execution.failed', tool, status: 'failure', errorCategory: errorCategory(err), durationMs: Date.now() - started, ...meta },
      'tool failed',
    );
    throw err;
  }
}
