import type {
  CatalogEntry,
  ExternalReferenceMedia,
  ModelBenchmarkRun,
  ParseResult,
  PortraitModelBenchmarkRun,
} from "./types.ts";
import { ensureAllowedKeys, getOwn, isPlainRecord } from "./internal/guards.ts";
import {
  parseMultilineString,
  parseNonEmptyStringTuple,
  parseSingleLineString,
  parseStringList,
} from "./internal/text-fields.ts";
import { parseEntrySlug } from "./identifiers.ts";
import { parseEntryModelRuns, parseReferenceMedia } from "./benchmark.ts";
import { parseAttribution } from "./attribution.ts";
import { parseTemplateVariables } from "./template-variables.ts";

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
