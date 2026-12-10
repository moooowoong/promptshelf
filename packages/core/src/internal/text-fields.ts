import type { ParseResult } from "../types.ts";

function hasForbiddenMultilineChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const isAllowedWhitespace = code === 0x09 || code === 0x0a || code === 0x0d;
    if (
      (!isAllowedWhitespace && code <= 0x1f) ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x2028 ||
      code === 0x2029
    ) {
      return true;
    }
  }
  return false;
}

function hasForbiddenSingleLineChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029) {
      return true;
    }
  }
  return false;
}

export function parseSingleLineString(
  value: unknown,
  fieldName: string,
  maxLength = 500,
): ParseResult<string> {
  if (typeof value !== "string") {
    return { ok: false, error: `${fieldName} must be a string` };
  }
  if (hasForbiddenSingleLineChars(value)) {
    return { ok: false, error: `${fieldName} must not contain control characters or newlines` };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return { ok: false, error: `${fieldName} must be 1..${maxLength} non-empty characters` };
  }
  return { ok: true, value: trimmed };
}

export function parseMultilineString(
  value: unknown,
  fieldName: string,
  maxLength = 16_000,
): ParseResult<string> {
  if (typeof value !== "string") {
    return { ok: false, error: `${fieldName} must be a string` };
  }
  if (hasForbiddenMultilineChars(value)) {
    return { ok: false, error: `${fieldName} must not contain raw control characters` };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return { ok: false, error: `${fieldName} must be 1..${maxLength} non-empty characters` };
  }
  return { ok: true, value: trimmed };
}

export function parseStringList(value: unknown, fieldName: string): ParseResult<readonly string[]> {
  if (!Array.isArray(value) || value.length > 64) {
    return { ok: false, error: `${fieldName} must be an array (<= 64 items)` };
  }
  const result: string[] = [];
  for (const item of value) {
    const parsed = parseSingleLineString(item, fieldName);
    if (!parsed.ok) {
      return parsed;
    }
    result.push(parsed.value);
  }
  return { ok: true, value: result };
}

export function parseNonEmptyStringTuple(
  value: unknown,
  fieldName: string,
): ParseResult<readonly [string, ...string[]]> {
  const list = parseStringList(value, fieldName);
  if (!list.ok) {
    return list;
  }
  const [first, ...rest] = list.value;
  if (first === undefined) {
    return { ok: false, error: `${fieldName} must contain at least one item` };
  }
  return { ok: true, value: [first, ...rest] };
}
