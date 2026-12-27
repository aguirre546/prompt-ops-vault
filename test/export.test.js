import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  exportVault,
  importVault,
  mergeVaults,
  uniqueId,
  validateVault,
} from "../lib/vault.js";

const seed = JSON.parse(
  fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "prompts", "prompts.json"),
    "utf8"
  )
).prompts;

describe("export and import", () => {
  it("exports pretty JSON that round-trips through import", () => {
    const json = exportVault(seed, { exportedAt: "2026-12-27T00:00:00.000Z" });
    assert.match(json, /\n  "prompts": /);
    const parsed = JSON.parse(json);
    assert.equal(parsed.version, 1);
    assert.equal(parsed.exportedAt, "2026-12-27T00:00:00.000Z");
    assert.equal(parsed.prompts.length, seed.length);

    const imported = importVault(json);
    assert.equal(imported.length, seed.length);
    assert.equal(imported[0].id, seed[0].id);
    assert.equal(imported[0].body, seed[0].body);
    assert.equal(validateVault({ prompts: imported }).ok, true);
  });

  it("rejects invalid import payloads", () => {
    assert.throws(() => importVault("{not json"), SyntaxError);
    assert.throws(() => importVault({ prompts: [{ id: "x" }] }), /Invalid vault/);
  });

  it("merges custom prompts without overriding seed ids", () => {
    const merged = mergeVaults(seed, [
      { ...seed[0], title: "Hijack" },
      {
        id: "my-custom-sop",
        title: "My custom SOP",
        category: "Operations",
        tags: ["custom"],
        description: "A personal template",
        body: "Document {{process_name}}",
      },
    ]);
    assert.equal(merged.length, seed.length + 1);
    assert.equal(merged[0].title, seed[0].title);
    assert.equal(merged.at(-1).custom, true);
  });

  it("creates unique kebab-case ids for custom prompts", () => {
    assert.equal(uniqueId("Weekly KPI Narrative", new Set()), "weekly-kpi-narrative");
    assert.equal(
      uniqueId("Weekly KPI Narrative", new Set(["weekly-kpi-narrative"])),
      "weekly-kpi-narrative-2"
    );
  });
});
