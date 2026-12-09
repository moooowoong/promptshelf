import type { ParseResult } from "../types.ts";

export function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function getOwn(record: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function ensureAllowedKeys(
  record: Readonly<Record<string, unknown>>,
  allowed: ReadonlySet<string>,
  scope: string,
): ParseResult<true> {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      return { ok: false, error: `${scope} contains unexpected field "${key}"` };
    }
  }
  return { ok: true, value: true };
}
