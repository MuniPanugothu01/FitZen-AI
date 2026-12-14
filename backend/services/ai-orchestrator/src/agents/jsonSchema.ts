import { z } from 'zod';

const KEEP = new Set(['type', 'properties', 'required', 'items', 'enum', 'additionalProperties', 'description']);

/**
 * JSON Schema for strict structured output: every property required, no extra
 * properties, and only widely supported keywords. Length and range limits are
 * enforced afterwards by the zod schema, not by the provider.
 */
export function toStrictJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema, { target: 'draft-07', io: 'output' }) as Record<string, unknown>;
  return clean(raw) as Record<string, unknown>;
}

function clean(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(clean);
  if (!node || typeof node !== 'object') return node;
  const source = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (!KEEP.has(key)) continue;
    if (key === 'properties') {
      out.properties = Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, clean(v)]));
    } else {
      out[key] = clean(value);
    }
  }
  if (out.type === 'object') {
    out.additionalProperties = false;
    out.required = Object.keys((out.properties as Record<string, unknown>) ?? {});
  }
  return out;
}
