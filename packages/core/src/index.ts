import type {
  CatalogEntry,
  ExternalReferenceMedia,
  ModelBenchmarkRun,
  ParseResult,
  PortraitModelBenchmarkRun,
  SourceAttribution,
  TemplateVariable,
} from "./types.ts";
import { ensureAllowedKeys, getOwn, isPlainRecord } from "./internal/guards.ts";
import {
  parseMultilineString,
  parseNonEmptyStringTuple,
  parseSingleLineString,
  parseStringList,
} from "./internal/text-fields.ts";
import { validatePlatformPostUrl, validateSafeHttpsUrl } from "./url-validation.ts";
import { parseEntrySlug } from "./identifiers.ts";
import { parseEntryModelRuns, parseModelBenchmarkRun, parseReferenceMedia } from "./benchmark.ts";

export type {
  BenchmarkFairnessLock,
  BenchmarkModelFamily,
  BenchmarkSurface,
  BenchmarkTrack,
  CatalogEntry,
  EntrySlug,
  ExternalReferenceMedia,
  ModelBenchmarkRun,
  ParseResult,
  PortraitModelBenchmarkRun,
  SocialPlatform,
  SourceAttribution,
  TemplateVariable,
  YearMonthStamp,
} from "./types.ts";
export { validatePlatformPostUrl, validateSafeHttpsUrl } from "./url-validation.ts";
export { parseEntrySlug, parseYearMonthStamp } from "./identifiers.ts";
export { parseModelBenchmarkRun } from "./benchmark.ts";

const VARIABLE_KEY_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const PLACEHOLDER_SCAN_PATTERN = /\{\{([^{}]+)\}\}/g;

const ATTRIBUTION_KEYS = new Set([
  "authorHandle",
  "sourcePlatform",
  "sourceUrl",
  "spdxLicense",
  "licenseNote",
]);

function parseAttribution(input: unknown): ParseResult<SourceAttribution> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "attribution must be an object" };
  }
  const keyCheck = ensureAllowedKeys(input, ATTRIBUTION_KEYS, "attribution");
  if (!keyCheck.ok) {
    return keyCheck;
  }
  const authorHandle = parseSingleLineString(
    getOwn(input, "authorHandle"),
    "attribution.authorHandle",
    128,
  );
  if (!authorHandle.ok) {
    return authorHandle;
  }
  const licenseNote = parseSingleLineString(
    getOwn(input, "licenseNote"),
    "attribution.licenseNote",
    256,
  );
  if (!licenseNote.ok) {
    return licenseNote;
  }
  const spdxLicense = getOwn(input, "spdxLicense");
  if (spdxLicense !== "MIT" && spdxLicense !== "CC0-1.0") {
    return { ok: false, error: 'attribution.spdxLicense must be "MIT" or "CC0-1.0"' };
  }
  const sourcePlatform = getOwn(input, "sourcePlatform");
  if (sourcePlatform === "threads" || sourcePlatform === "instagram") {
    const sourceUrl = validatePlatformPostUrl({
      platform: sourcePlatform,
      rawUrl: getOwn(input, "sourceUrl"),
      fieldName: "attribution.sourceUrl",
    });
    if (!sourceUrl.ok) {
      return sourceUrl;
    }
    return {
      ok: true,
      value: {
        authorHandle: authorHandle.value,
        sourcePlatform,
        sourceUrl: sourceUrl.value,
        spdxLicense,
        licenseNote: licenseNote.value,
      },
    };
  }
  if (sourcePlatform === "community") {
    const rawUrl = getOwn(input, "sourceUrl");
    if (rawUrl !== undefined) {
      const checkedUrl = validateSafeHttpsUrl({
        rawUrl,
        fieldName: "attribution.sourceUrl",
      });
      if (!checkedUrl.ok) {
        return checkedUrl;
      }
      return {
        ok: true,
        value: {
          authorHandle: authorHandle.value,
          sourcePlatform: "community",
          sourceUrl: checkedUrl.value,
          spdxLicense,
          licenseNote: licenseNote.value,
        },
      };
    }
    return {
      ok: true,
      value: {
        authorHandle: authorHandle.value,
        sourcePlatform: "community",
        spdxLicense,
        licenseNote: licenseNote.value,
      },
    };
  }
  return {
    ok: false,
    error: 'attribution.sourcePlatform must be "threads", "instagram", or "community"',
  };
}

const VARIABLE_KEYS = new Set(["key", "label", "defaultValue", "allowedValues"]);

function parseTemplateVariables(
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

const PORTRAIT_ENTRY_KEYS = new Set([
  "kind",
  "slug",
  "title",
  "summary",
  "targetModels",
  "template",
  "preservationLocks",
  "variables",
  "tags",
  "attribution",
  "referenceMedia",
  "modelRuns",
]);

const GENERAL_ENTRY_KEYS = new Set([
  "kind",
  "slug",
  "title",
  "summary",
  "targetModels",
  "template",
  "variables",
  "tags",
  "attribution",
  "referenceMedia",
  "modelRuns",
]);

const SKILL_ENTRY_KEYS = new Set([
  "kind",
  "slug",
  "title",
  "summary",
  "instructions",
  "triggers",
  "tags",
  "attribution",
]);

export function parseCatalogEntry(input: unknown): ParseResult<CatalogEntry> {
  if (!isPlainRecord(input)) {
    return { ok: false, error: "entry must be an object" };
  }

  const slug = parseEntrySlug(getOwn(input, "slug"));
  if (!slug.ok) {
    return slug;
  }
  const title = parseSingleLineString(getOwn(input, "title"), "title", 200);
  if (!title.ok) {
    return title;
  }
  const summary = parseMultilineString(getOwn(input, "summary"), "summary", 1000);
  if (!summary.ok) {
    return summary;
  }
  const tags = parseStringList(getOwn(input, "tags"), "tags");
  if (!tags.ok) {
    return tags;
  }
  const attribution = parseAttribution(getOwn(input, "attribution"));
  if (!attribution.ok) {
    return attribution;
  }

  const kind = getOwn(input, "kind");
  if (kind === "portrait-retouch") {
    const keyCheck = ensureAllowedKeys(input, PORTRAIT_ENTRY_KEYS, "portrait-retouch entry");
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const targetModels = parseNonEmptyStringTuple(getOwn(input, "targetModels"), "targetModels");
    if (!targetModels.ok) {
      return targetModels;
    }
    const template = parseMultilineString(getOwn(input, "template"), "template");
    if (!template.ok) {
      return template;
    }
    const preservationLocks = parseNonEmptyStringTuple(
      getOwn(input, "preservationLocks"),
      "preservationLocks",
    );
    if (!preservationLocks.ok) {
      return preservationLocks;
    }
    const variables = parseTemplateVariables(getOwn(input, "variables"), template.value);
    if (!variables.ok) {
      return variables;
    }
    let referenceMedia: ExternalReferenceMedia | undefined;
    const rawRefMedia = getOwn(input, "referenceMedia");
    if (rawRefMedia !== undefined) {
      const parsedRef = parseReferenceMedia(rawRefMedia);
      if (!parsedRef.ok) {
        return parsedRef;
      }
      referenceMedia = parsedRef.value;
    }
    let modelRuns: readonly [PortraitModelBenchmarkRun, ...PortraitModelBenchmarkRun[]] | undefined;
    const rawRuns = getOwn(input, "modelRuns");
    if (rawRuns !== undefined) {
      const parsedRuns = parseEntryModelRuns({
        rawRuns,
        entryKind: "portrait-retouch",
        referenceMedia,
      });
      if (!parsedRuns.ok) {
        return parsedRuns;
      }
      modelRuns = parsedRuns.value as unknown as readonly [
        PortraitModelBenchmarkRun,
        ...PortraitModelBenchmarkRun[],
      ];
    }
    return {
      ok: true,
      value: {
        kind: "portrait-retouch",
        slug: slug.value,
        title: title.value,
        summary: summary.value,
        targetModels: targetModels.value,
        template: template.value,
        preservationLocks: preservationLocks.value,
        variables: variables.value,
        tags: tags.value,
        attribution: attribution.value,
        ...(referenceMedia !== undefined ? { referenceMedia } : {}),
        ...(modelRuns !== undefined ? { modelRuns } : {}),
      },
    };
  }

  if (kind === "general-prompt") {
    const keyCheck = ensureAllowedKeys(input, GENERAL_ENTRY_KEYS, "general-prompt entry");
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const targetModels = parseNonEmptyStringTuple(getOwn(input, "targetModels"), "targetModels");
    if (!targetModels.ok) {
      return targetModels;
    }
    const template = parseMultilineString(getOwn(input, "template"), "template");
    if (!template.ok) {
      return template;
    }
    const variables = parseTemplateVariables(getOwn(input, "variables"), template.value);
    if (!variables.ok) {
      return variables;
    }
    let referenceMedia: ExternalReferenceMedia | undefined;
    const rawRefMedia = getOwn(input, "referenceMedia");
    if (rawRefMedia !== undefined) {
      const parsedRef = parseReferenceMedia(rawRefMedia);
      if (!parsedRef.ok) {
        return parsedRef;
      }
      referenceMedia = parsedRef.value;
    }
    let modelRuns: readonly [ModelBenchmarkRun, ...ModelBenchmarkRun[]] | undefined;
    const rawRuns = getOwn(input, "modelRuns");
    if (rawRuns !== undefined) {
      const parsedRuns = parseEntryModelRuns({
        rawRuns,
        entryKind: "general-prompt",
        referenceMedia,
      });
      if (!parsedRuns.ok) {
        return parsedRuns;
      }
      modelRuns = parsedRuns.value;
    }
    return {
      ok: true,
      value: {
        kind: "general-prompt",
        slug: slug.value,
        title: title.value,
        summary: summary.value,
        targetModels: targetModels.value,
        template: template.value,
        variables: variables.value,
        tags: tags.value,
        attribution: attribution.value,
        ...(referenceMedia !== undefined ? { referenceMedia } : {}),
        ...(modelRuns !== undefined ? { modelRuns } : {}),
      },
    };
  }

  if (kind === "agent-skill") {
    const keyCheck = ensureAllowedKeys(input, SKILL_ENTRY_KEYS, "agent-skill entry");
    if (!keyCheck.ok) {
      return keyCheck;
    }
    const instructions = parseMultilineString(getOwn(input, "instructions"), "instructions");
    if (!instructions.ok) {
      return instructions;
    }
    const triggers = parseNonEmptyStringTuple(getOwn(input, "triggers"), "triggers");
    if (!triggers.ok) {
      return triggers;
    }
    return {
      ok: true,
      value: {
        kind: "agent-skill",
        slug: slug.value,
        title: title.value,
        summary: summary.value,
        instructions: instructions.value,
        triggers: triggers.value,
        tags: tags.value,
        attribution: attribution.value,
      },
    };
  }

  return {
    ok: false,
    error: 'kind must be "portrait-retouch", "general-prompt", or "agent-skill"',
  };
}

export function renderPrompt(options: {
  readonly entry: Extract<CatalogEntry, { readonly kind: "portrait-retouch" | "general-prompt" }>;
  readonly values?: Readonly<Record<string, string>>;
}): ParseResult<string> {
  const { entry, values = {} } = options;
  if (!isPlainRecord(values)) {
    return { ok: false, error: "values must be a plain object" };
  }

  const declaredByKey = new Map(entry.variables.map((variable) => [variable.key, variable]));

  for (const providedKey of Object.keys(values)) {
    if (!declaredByKey.has(providedKey)) {
      return { ok: false, error: `unknown variable "${providedKey}"` };
    }
  }

  const resolvedValues = new Map<string, string>();
  for (const variable of entry.variables) {
    let provided: string | undefined;
    if (Object.hasOwn(values, variable.key)) {
      const rawVal: unknown = values[variable.key];
      if (typeof rawVal !== "string") {
        return { ok: false, error: `value for variable "${variable.key}" must be a string` };
      }
      provided = rawVal.trim();
    }

    const candidate = provided ?? variable.defaultValue;
    if (candidate === undefined || candidate.length === 0) {
      return { ok: false, error: `missing required value for variable "${variable.key}"` };
    }
    if (variable.allowedValues !== undefined && !variable.allowedValues.includes(candidate)) {
      return {
        ok: false,
        error: `value "${candidate}" is not allowed for variable "${variable.key}"`,
      };
    }
    resolvedValues.set(variable.key, candidate);
  }

  // Single-pass replacement guarantees user values containing {{...}} are never re-evaluated.
  const renderedBody = entry.template.replaceAll(
    PLACEHOLDER_SCAN_PATTERN,
    (_full, rawKey: string) => {
      const key = rawKey.trim();
      return resolvedValues.get(key) ?? "";
    },
  );

  if (entry.kind === "portrait-retouch") {
    const locksSection = entry.preservationLocks.map((lock) => `- ${lock}`).join("\n");
    return {
      ok: true,
      value: `${renderedBody}\n\n[Preservation Locks]\n${locksSection}`,
    };
  }

  return { ok: true, value: renderedBody };
}

function formatVariablesSection(variables: readonly TemplateVariable[]): string {
  if (variables.length === 0) {
    return "";
  }
  const lines = variables.map((v) => {
    const defaultNote = v.defaultValue !== undefined ? ` — default: ${v.defaultValue}` : "";
    const allowedNote =
      v.allowedValues !== undefined ? ` — allowed: ${v.allowedValues.join(", ")}` : "";
    return `- \`{{${v.key}}}\` (${v.label})${defaultNote}${allowedNote}`;
  });
  return ["## Variables", ...lines, ""].join("\n");
}

export function toSkillMarkdown(options: { readonly entry: CatalogEntry }): string {
  const { entry } = options;
  const frontmatter = [
    "---",
    `name: ${JSON.stringify(entry.slug)}`,
    `description: ${JSON.stringify(entry.summary)}`,
    "---",
  ].join("\n");

  const attributionFooter = [
    "## Attribution & License",
    `- Author: ${entry.attribution.authorHandle}`,
    `- License: ${entry.attribution.spdxLicense} (${entry.attribution.licenseNote})`,
    ...(entry.attribution.sourceUrl !== undefined
      ? [`- Source: ${entry.attribution.sourceUrl}`]
      : []),
  ].join("\n");

  switch (entry.kind) {
    case "portrait-retouch": {
      const locks = entry.preservationLocks.map((lock) => `- ${lock}`).join("\n");
      const variableSection = formatVariablesSection(entry.variables);
      return [
        frontmatter,
        "",
        `# ${entry.title}`,
        "",
        "## Prompt Template",
        entry.template,
        "",
        ...(variableSection.length > 0 ? [variableSection] : []),
        "## Preservation Locks",
        locks,
        "",
        attributionFooter,
        "",
      ].join("\n");
    }
    case "general-prompt": {
      const variableSection = formatVariablesSection(entry.variables);
      return [
        frontmatter,
        "",
        `# ${entry.title}`,
        "",
        "## Prompt Template",
        entry.template,
        "",
        ...(variableSection.length > 0 ? [variableSection] : []),
        attributionFooter,
        "",
      ].join("\n");
    }
    case "agent-skill": {
      const triggers = entry.triggers.map((trigger) => `- ${trigger}`).join("\n");
      return [
        frontmatter,
        "",
        `# ${entry.title}`,
        "",
        "## Triggers",
        triggers,
        "",
        "## Instructions",
        entry.instructions,
        "",
        attributionFooter,
        "",
      ].join("\n");
    }
    default: {
      const exhaustiveCheck: never = entry;
      return exhaustiveCheck;
    }
  }
}

export function applyModelRunToEntry(options: {
  readonly entry: CatalogEntry;
  readonly run: ModelBenchmarkRun;
  readonly onExistingModel?: "replace" | "reject";
}): ParseResult<CatalogEntry> {
  const { entry, run, onExistingModel = "replace" } = options;
  if (entry.kind === "agent-skill") {
    return { ok: false, error: "agent-skill entries do not support modelRuns" };
  }

  const parsedRun = parseModelBenchmarkRun(run);
  if (!parsedRun.ok) {
    return parsedRun;
  }

  const existingRuns: readonly ModelBenchmarkRun[] = entry.modelRuns ?? [];
  const existingIdx = existingRuns.findIndex(
    (item) => item.modelFamily === parsedRun.value.modelFamily,
  );
  if (existingIdx !== -1 && onExistingModel === "reject") {
    return {
      ok: false,
      error: `modelFamily "${parsedRun.value.modelFamily}" already exists on entry "${entry.slug}"`,
    };
  }

  const nextRuns: ModelBenchmarkRun[] =
    existingIdx === -1
      ? [...existingRuns, parsedRun.value]
      : existingRuns.map((item, idx) => (idx === existingIdx ? parsedRun.value : item));

  const nextReferenceMedia: ExternalReferenceMedia = entry.referenceMedia ?? {
    baseSampleId: parsedRun.value.fairness.baseSampleId,
  };

  return parseCatalogEntry({
    ...entry,
    referenceMedia: nextReferenceMedia,
    modelRuns: nextRuns,
  });
}
