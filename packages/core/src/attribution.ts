import type { ParseResult, SourceAttribution } from "./types.ts";
import { ensureAllowedKeys, getOwn, isPlainRecord } from "./internal/guards.ts";
import { parseSingleLineString } from "./internal/text-fields.ts";
import { validatePlatformPostUrl, validateSafeHttpsUrl } from "./url-validation.ts";

const ATTRIBUTION_KEYS = new Set([
  "authorHandle",
  "sourcePlatform",
  "sourceUrl",
  "spdxLicense",
  "licenseNote",
]);

export function parseAttribution(input: unknown): ParseResult<SourceAttribution> {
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
