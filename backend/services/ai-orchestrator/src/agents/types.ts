import type { z } from 'zod';
import type { AgentTask } from '../providers/types';
import type { Violation } from '../safety';

/**
 * One planning step. Agents have no tools and no data access: they receive a
 * prepared input and return text that is schema-checked and safety-checked.
 * Future agents (progress, coach) implement the same interface.
 */
export interface PlanAgent<I extends object, O> {
  task: AgentTask;
  schemaName: string;
  outputSchema: z.ZodType<O>;
  jsonSchema: Record<string, unknown>;
  system: string;
  check(output: O, input: I): Violation[];
}
