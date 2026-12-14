import { z } from 'zod';

type Limits = {
  maxLength?: number;
  maxItems?: number;
  items?: Limits;
  properties?: Record<string, Limits>;
};

const cache = new WeakMap<z.ZodType, Limits>();

/** Text-length and list-size limits of an output schema, read from its JSON Schema. */
export function limitsFor(schema: z.ZodType): Limits {
  let limits = cache.get(schema);
  if (!limits) {
    limits = z.toJSONSchema(schema, { target: 'draft-07', io: 'output' }) as Limits;
    cache.set(schema, limits);
  }
  return limits;
}

/** Cuts at the last word break that fits, with an ellipsis. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = text.slice(0, max - 1);
  const breakAt = room.lastIndexOf(' ');
  const cut = (breakAt > max * 0.6 ? room.slice(0, breakAt) : room).replace(/[\s,;:.\-–]+$/u, '');
  return `${cut}…`;
}

/**
 * Models do not reliably respect length limits in structured output. This
 * shortens over-long strings and drops extra list items so an otherwise good
 * plan is not thrown away. Numbers, enums and required fields are untouched;
 * the strict schema still validates everything afterwards.
 */
export function fitToLimits(value: unknown, limits: Limits): { value: unknown; changed: string[] | null } {
  const changed: string[] = [];
  const walk = (node: unknown, rule: Limits | undefined, path: string): unknown => {
    if (!rule) return node;
    if (typeof node === 'string' && rule.maxLength !== undefined && node.length > rule.maxLength) {
      changed.push(path);
      return shorten(node, rule.maxLength);
    }
    if (Array.isArray(node)) {
      let list = node;
      if (rule.maxItems !== undefined && list.length > rule.maxItems) {
        changed.push(path);
        list = list.slice(0, rule.maxItems);
      }
      return list.map((item, i) => walk(item, rule.items, `${path}.${i}`));
    }
    if (node && typeof node === 'object' && rule.properties) {
      return Object.fromEntries(
        Object.entries(node as Record<string, unknown>).map(([key, child]) => [
          key,
          walk(child, rule.properties![key], path ? `${path}.${key}` : key),
        ]),
      );
    }
    return node;
  };
  const result = walk(value, limits, '');
  return { value: result, changed: changed.length ? changed : null };
}
