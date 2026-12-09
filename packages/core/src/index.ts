import type {
  CatalogEntry,
  ExternalReferenceMedia,
  ModelBenchmarkRun,
  ParseResult,
  PortraitModelBenchmarkRun,
  TemplateVariable,
} from "./types.ts";
import { ensureAllowedKeys, getOwn, isPlainRecord } from "./internal/guards.ts";
import {
  parseMultilineString,
  parseNonEmptyStringTuple,
  parseSingleLineString,
  parseStringList,
} from "./internal/text-fields.ts";
import { parseEntrySlug } from "./identifiers.ts";
import { parseEntryModelRuns, parseModelBenchmarkRun, parseReferenceMedia } from "./benchmark.ts";
import { parseAttribution } from "./attribution.ts";
import { PLACEHOLDER_SCAN_PATTERN, parseTemplateVariables } from "./template-variables.ts";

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
