import type { ParseResult, TemplateVariable } from "./types.ts";
import { ensureAllowedKeys, getOwn, isPlainRecord } from "./internal/guards.ts";
import { parseNonEmptyStringTuple, parseSingleLineString } from "./internal/text-fields.ts";

const VARIABLE_KEY_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
export const PLACEHOLDER_SCAN_PATTERN = /\{\{([^{}]+)\}\}/g;

const VARIABLE_KEYS = new Set(["key", "label", "defaultValue", "allowedValues"]);

export function parseTemplateVariables(
  rawVariables: unknown,
  template: string,
): ParseResult<readonly TemplateVariable[]> {
  if (!Array.isArray(rawVariables) || rawVariables.length > 32) {
    return { ok: false, error: "variables must be an array (<= 32 items)" };
  }

  const seenKeys = new Set<string>();
  const variables: TemplateVariable[] = [];

  for (const item of rawVariables) {
    if (!isPlainRecord(item)) {
      return { ok: false, error: "each variable must be an object" };
    }
    const keyCheck = ensureAllowedKeys(item, VARIABLE_KEYS, "variable");
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const key = getOwn(item, "key");
    if (typeof key !== "string" || !VARIABLE_KEY_PATTERN.test(key)) {
      return { ok: false, error: "variable.key must match /^[a-z][a-z0-9_]{0,31}$/" };
    }
    if (seenKeys.has(key)) {
      return { ok: false, error: `duplicate variable key "${key}"` };
    }
    seenKeys.add(key);

    const label = parseSingleLineString(getOwn(item, "label"), `variable(${key}).label`, 128);
    if (!label.ok) {
      return label;
    }

    let allowedValues: readonly [string, ...string[]] | undefined;
    const rawAllowed = getOwn(item, "allowedValues");
    if (rawAllowed !== undefined) {
      const parsedAllowed = parseNonEmptyStringTuple(rawAllowed, `variable(${key}).allowedValues`);
      if (!parsedAllowed.ok) {
        return parsedAllowed;
      }
      allowedValues = parsedAllowed.value;
    }

    let defaultValue: string | undefined;
    const rawDefault = getOwn(item, "defaultValue");
    if (rawDefault !== undefined) {
      const parsedDefault = parseSingleLineString(rawDefault, `variable(${key}).defaultValue`, 256);
      if (!parsedDefault.ok) {
        return parsedDefault;
      }
      if (allowedValues !== undefined && !allowedValues.includes(parsedDefault.value)) {
        return {
          ok: false,
          error: `variable(${key}).defaultValue must be one of allowedValues`,
        };
      }
      defaultValue = parsedDefault.value;
    }

    variables.push({
      key,
      label: label.value,
      ...(defaultValue !== undefined ? { defaultValue } : {}),
      ...(allowedValues !== undefined ? { allowedValues } : {}),
    });
  }

  const referencedKeys = new Set<string>();
  for (const match of template.matchAll(PLACEHOLDER_SCAN_PATTERN)) {
    const rawName = match[1]?.trim() ?? "";
    if (!VARIABLE_KEY_PATTERN.test(rawName)) {
      return { ok: false, error: "invalid placeholder syntax in template" };
    }
    if (!seenKeys.has(rawName)) {
      return { ok: false, error: `template references undeclared variable "${rawName}"` };
    }
    referencedKeys.add(rawName);
  }

  for (const declaredKey of seenKeys) {
    if (!referencedKeys.has(declaredKey)) {
      return {
        ok: false,
        error: `declared variable "${declaredKey}" is never used in template`,
      };
    }
  }

  return { ok: true, value: variables };
}
