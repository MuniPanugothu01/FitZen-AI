import type { Logger } from '@fitzen/backend-shared';
import type { TokenBudget } from '../budget';
import { ProviderError, type LlmProvider, type TokenUsage } from '../providers/types';
import { agentCompleted, agentFailed, agentStarted, newRunId, type AgentRunMeta } from '../telemetry';
import { fitToLimits, limitsFor } from './fitToLimits';
import type { PlanAgent } from './types';

export type AgentRunDeps = {
  provider: LlmProvider;
  budget: TokenBudget;
  logger: Logger;
  maxTokens: number;
};

/** Rough prompt size (4 chars per token) for the pre-call budget reservation. */
const estimatePromptTokens = (system: string, input: object) => Math.ceil((system.length + JSON.stringify(input).length) / 4);

/**
 * Runs one agent: budget check, provider call, usage accounting, schema
 * validation, then deterministic safety checks. Rejected output throws a
 * retryable `invalid_output` error; only rule names are logged, never text.
 */
export async function runAgent<I extends object, O>(
  agent: PlanAgent<I, O>,
  input: I,
  ctx: { userId: string; requestId: string; workflowRunId?: string },
  deps: AgentRunDeps,
): Promise<{ output: O; usage: TokenUsage; model: string }> {
  const meta: AgentRunMeta = {
    task: agent.task,
    runId: newRunId(),
    ...(ctx.workflowRunId ? { workflowRunId: ctx.workflowRunId } : {}),
    provider: deps.provider.name,
    model: deps.provider.model,
  };
  const started = Date.now();
  agentStarted(deps.logger, meta);
  let rules: string[] | undefined;
  try {
    await deps.budget.reserve(ctx.userId, estimatePromptTokens(agent.system, input) + deps.maxTokens);

    const result = await deps.provider.generateStructured({
      task: agent.task,
      system: agent.system,
      input: input as Record<string, unknown>,
      schemaName: agent.schemaName,
      jsonSchema: agent.jsonSchema,
      maxTokens: deps.maxTokens,
      requestId: ctx.requestId,
    });
    await deps.budget.record(ctx.userId, deps.provider.name, result.usage);

    const fitted = fitToLimits(result.json, limitsFor(agent.outputSchema));
    const parsed = agent.outputSchema.safeParse(fitted.value);
    if (!parsed.success) {
      deps.logger.warn(
        {
          event: 'agent.output_invalid',
          task: agent.task,
          runId: meta.runId,
          issues: parsed.error.issues.length,
          // Field paths and issue codes only; values may echo user data.
          fields: parsed.error.issues.slice(0, 8).map((issue) => `${issue.path.join('.')}:${issue.code}`),
        },
        'agent output failed schema validation',
      );
      throw new ProviderError('invalid_output', `${agent.task} output failed validation`);
    }
    // Shortening only changes text and list lengths, so the original has the same
    // shape; it is checked too so an allergen in a trimmed part is still caught.
    const violations = [
      ...agent.check(parsed.data, input),
      ...(fitted.changed ? agent.check(result.json as O, input) : []),
    ];
    if (fitted.changed) {
      deps.logger.info({ event: 'agent.output_shortened', task: agent.task, runId: meta.runId, fields: fitted.changed }, 'agent output shortened to fit limits');
    }
    if (violations.length) {
      rules = [...new Set(violations.map((v) => v.rule))];
      deps.logger.warn({ event: 'agent.output_rejected', task: agent.task, runId: meta.runId, rules }, 'agent output rejected by safety rules');
      throw new ProviderError('invalid_output', `${agent.task} output failed safety rules`);
    }
    agentCompleted(deps.logger, {
      ...meta,
      model: result.model,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      durationMs: Date.now() - started,
      ...(fitted.changed ? { shortened: true } : {}),
    });
    return { output: parsed.data, usage: result.usage, model: result.model };
  } catch (err) {
    agentFailed(deps.logger, { ...meta, durationMs: Date.now() - started, error: err, ...(rules ? { rules } : {}) });
    throw err;
  }
}
