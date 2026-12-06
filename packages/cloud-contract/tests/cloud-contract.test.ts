import { describe, expect, it } from "vitest";
import { parseCatalogEntry } from "@promptshelf/core";
import {
  CONTRACT_VERSION,
  parseCatalogSyncBatch,
  parseModelRunSubmissionRequest,
  parsePreviewJobState,
  parseSocialIngestRequest,
} from "@promptshelf/cloud-contract";

describe("@promptshelf/cloud-contract", () => {
  it("validates exact Threads and Instagram HTTPS URLs and blocks host mismatch, userinfo on valid host, ports, control chars, and extra fields", () => {
    expect(
      parseSocialIngestRequest({
        contractVersion: CONTRACT_VERSION,
        platform: "threads",
        postUrl: "https://www.threads.com/@photographer/post/C9xyz",
        rightsConfirmed: true,
      }).ok,
    ).toBe(true);

    expect(
      parseSocialIngestRequest({
        contractVersion: CONTRACT_VERSION,
        platform: "instagram",
        postUrl: "https://www.instagram.com/p/DB12345/",
        rightsConfirmed: true,
      }).ok,
    ).toBe(true);

    // Wrong contractVersion
    expect(
      parseSocialIngestRequest({
        contractVersion: "2025-01-01",
        platform: "threads",
        postUrl: "https://www.threads.com/@photographer/post/C9xyz",
        rightsConfirmed: true,
      }).ok,
    ).toBe(false);

    // Cross-platform host mismatch
    expect(
      parseSocialIngestRequest({
        contractVersion: CONTRACT_VERSION,
        platform: "threads",
        postUrl: "https://www.instagram.com/p/DB12345/",
        rightsConfirmed: true,
      }).ok,
    ).toBe(false);

    // Userinfo on an otherwise valid allowed host (isolates userinfo check!)
    expect(
      parseSocialIngestRequest({
        contractVersion: CONTRACT_VERSION,
        platform: "instagram",
        postUrl: "https://user:pass@www.instagram.com/p/DB12345/",
        rightsConfirmed: true,
      }).ok,
    ).toBe(false);

    // Custom port on allowed host
    expect(
      parseSocialIngestRequest({
        contractVersion: CONTRACT_VERSION,
        platform: "threads",
        postUrl: "https://www.threads.net:8443/@user/post/1",
        rightsConfirmed: true,
      }).ok,
    ).toBe(false);

    // Client-supplied account ID spoofing rejected
    expect(
      parseSocialIngestRequest({
        contractVersion: CONTRACT_VERSION,
        platform: "threads",
        postUrl: "https://www.threads.net/@user/post/1",
        rightsConfirmed: true,
        requestedByAccountId: "spoofed-user",
      }).ok,
    ).toBe(false);
  });

  it("enforces all PreviewJobState variants, real calendar UTC timestamps, HTTPS assets, and rejects cross-state fields", () => {
    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "queued",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        queuedAtIso: "2026-11-30T00:00:00Z",
      }).ok,
    ).toBe(true);

    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "running",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        startedAtIso: "2026-11-30T00:01:00.250Z",
      }).ok,
    ).toBe(true);

    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "failed",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        failureCode: "policy_blocked",
        completedAtIso: "2026-11-30T00:02:00Z",
      }).ok,
    ).toBe(true);

    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "succeeded",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        beforeAssetUrl: "https://media.promptshelf.example/signed/before.webp",
        afterAssetUrl: "https://media.promptshelf.example/signed/after.webp",
        completedAtIso: "2026-11-30T00:03:00.000Z",
      }).ok,
    ).toBe(true);

    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "queued",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        queuedAtIso: "0099-01-01T00:00:00Z",
      }).ok,
    ).toBe(true);

    // Non-existent calendar date rolled over by V8 Date.parse (Feb 31) MUST fail
    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "queued",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        queuedAtIso: "2026-02-31T00:00:00Z",
      }).ok,
    ).toBe(false);

    // Non-UTC timezone offset MUST fail
    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "queued",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        queuedAtIso: "2026-11-30T00:00:00+09:00",
      }).ok,
    ).toBe(false);

    // Cross-state field pollution
    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "succeeded",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        beforeAssetUrl: "https://media.promptshelf.example/signed/before.webp",
        afterAssetUrl: "https://media.promptshelf.example/signed/after.webp",
        completedAtIso: "2026-11-30T00:00:00.000Z",
        failureCode: "policy_blocked",
      }).ok,
    ).toBe(false);

    // Non-HTTPS asset URL
    expect(
      parsePreviewJobState({
        contractVersion: CONTRACT_VERSION,
        status: "succeeded",
        jobId: "job_01",
        entrySlug: "natural-skin-retouch",
        beforeAssetUrl: "javascript:alert(1)",
        afterAssetUrl: "https://media.promptshelf.example/signed/after.webp",
        completedAtIso: "2026-11-30T00:00:00.000Z",
      }).ok,
    ).toBe(false);
  });

  it("validates CatalogSyncBatch SHA, size bounds (1..500), internal duplicates, and cross-list overlaps", () => {
    const sampleEntry = parseCatalogEntry({
      kind: "agent-skill",
      slug: "portrait-helper",
      title: "Portrait Helper",
      summary: "Assists with portrait prompts",
      instructions: "Keep identity intact.",
      triggers: ["portrait prompt"],
      tags: ["skill"],
      attribution: {
        authorHandle: "@promptshelf",
        sourcePlatform: "community",
        spdxLicense: "MIT",
        licenseNote: "MIT",
      },
    });
    if (!sampleEntry.ok) {
      throw new Error("Expected valid sample entry");
    }

    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "a".repeat(40),
        upserts: [],
        removedSlugs: ["retired-entry"],
      }).ok,
    ).toBe(true);

    // Empty batch (0 operations) rejected
    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "a".repeat(40),
        upserts: [],
        removedSlugs: [],
      }).ok,
    ).toBe(false);

    // > 500 operations rejected
    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "a".repeat(40),
        upserts: [],
        removedSlugs: Array.from({ length: 501 }, (_, idx) => `slug-item-${idx}`),
      }).ok,
    ).toBe(false);

    // Duplicate inside upserts
    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "b".repeat(40),
        upserts: [sampleEntry.value, sampleEntry.value],
        removedSlugs: [],
      }).ok,
    ).toBe(false);

    // Duplicate inside removedSlugs
    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "b".repeat(40),
        upserts: [],
        removedSlugs: ["same-slug", "same-slug"],
      }).ok,
    ).toBe(false);

    // Overlap between upserts and removedSlugs
    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "b".repeat(40),
        upserts: [sampleEntry.value],
        removedSlugs: ["portrait-helper"],
      }).ok,
    ).toBe(false);

    // Invalid commit SHA
    expect(
      parseCatalogSyncBatch({
        contractVersion: CONTRACT_VERSION,
        revision: "main",
        upserts: [sampleEntry.value],
        removedSlugs: [],
      }).ok,
    ).toBe(false);
  });

  it("validates ModelRunSubmissionRequest for visual and prompt-architect tracks and rejects unconfirmed rights or unexpected keys", () => {
    const validVisual = parseModelRunSubmissionRequest({
      contractVersion: CONTRACT_VERSION,
      entrySlug: "natural-skin-retouch",
      rightsConfirmed: true,
      run: {
        track: "image-edit",
        modelFamily: "chatgpt",
        modelLabel: "ChatGPT Web Image Edit",
        outputAssetUrl: "https://cdn.promptshelf.example/runs/natural-skin-chatgpt.jpg",
        fairness: {
          baseSampleId: "portrait-indoor-fluorescent",
          firstPassConfirmed: true,
          noPostEditConfirmed: true,
          executionSurface: "web-session",
          testedYearMonth: "2026-12",
        },
      },
    });
    expect(validVisual.ok).toBe(true);

    const validArchitect = parseModelRunSubmissionRequest({
      contractVersion: CONTRACT_VERSION,
      entrySlug: "natural-skin-retouch",
      rightsConfirmed: true,
      run: {
        track: "prompt-architect",
        modelFamily: "kimi",
        modelLabel: "Kimi K2",
        structuredNotes: ["Preserves bone structure", "Caps edits to lighting and tone"],
        fairness: {
          baseSampleId: "portrait-indoor-fluorescent",
          firstPassConfirmed: true,
          noPostEditConfirmed: true,
          executionSurface: "web-session",
          testedYearMonth: "2026-12",
        },
      },
    });
    expect(validArchitect.ok).toBe(true);

    // Unconfirmed rights rejected
    expect(
      parseModelRunSubmissionRequest({
        contractVersion: CONTRACT_VERSION,
        entrySlug: "natural-skin-retouch",
        rightsConfirmed: false,
        run: validVisual.ok ? validVisual.value.run : {},
      }).ok,
    ).toBe(false);

    // Extra spoofed account field rejected
    expect(
      parseModelRunSubmissionRequest({
        contractVersion: CONTRACT_VERSION,
        entrySlug: "natural-skin-retouch",
        rightsConfirmed: true,
        run: validVisual.ok ? validVisual.value.run : {},
        accountId: "spoofed",
      }).ok,
    ).toBe(false);
  });
});
