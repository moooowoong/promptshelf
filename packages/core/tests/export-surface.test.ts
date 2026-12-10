import { describe, expect, it } from "vitest";
import * as core from "@promptshelf/core";
import { EXPECTED_CORE_EXPORT_NAMES } from "./export-surface.expected.ts";

describe("@promptshelf/core export surface", () => {
  it("exposes exactly the documented runtime export names", () => {
    expect(Object.keys(core).toSorted()).toEqual([...EXPECTED_CORE_EXPORT_NAMES]);
  });
});
