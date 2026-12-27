import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  collectCategories,
  collectTags,
  exportVault,
  extractVariables,
  fillPrompt,
  filterPrompts,
  mergePrompts,
  parseImportedVault,
  substituteVariables,
  validatePrompt,
  validateVault,
} from "../src/vault.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const vaultPath = path.join(root, "..", "prompts", "prompts.json");

async function loadSeedVault() {
  const raw = await readFile(vaultPath, "utf8");
  return JSON.parse(raw);
}

describe("prompt schema integrity", () => {
  it("loads a valid seed vault with 12+ unique prompts", async () => {
    const vault = await loadSeedVault();
    const result = validateVault(vault);
    assert.equal(result.ok, true, result.errors.join("; "));
    assert.ok(result.prompts.length >= 12);
    const ids = result.prompts.map((prompt) => prompt.id);
    assert.equal(new Set(ids).size, ids.length);

    const requiredIds = [
      "recruiter-interview-follow-up",
      "executive-status-standup",
      "sql-query-debugger",
      "spreadsheet-formula-builder",
      "messy-data-cleaning-sop",
      "sop-process-documentation",
      "root-cause-five-whys",
      "client-reply-polisher",
      "meeting-notes-to-actions",
      "youtube-title-hook-generator",
      "study-concept-explainer-quiz",
      "resume-bullet-sharpener",
    ];
    for (const id of requiredIds) {
      assert.ok(ids.includes(id), `missing required prompt ${id}`);
    }
  });

  it("requires every seed prompt to declare variables in the body", async () => {
    const { prompts } = validateVault(await loadSeedVault());
    for (const prompt of prompts) {
      const vars = extractVariables(prompt.body);
      assert.ok(vars.length > 0, `${prompt.id} should include {{variables}}`);
      const check = validatePrompt(prompt);
      assert.equal(check.ok, true, check.errors.join("; "));
    }
  });

  it("rejects incomplete prompts and duplicate ids", () => {
    const invalid = validatePrompt({ id: "Bad ID", title: "", tags: [] });
    assert.equal(invalid.ok, false);
    assert.ok(invalid.errors.length >= 3);

    const duplicate = validateVault({
      prompts: [
        {
          id: "same-id",
          title: "One",
          category: "Ops",
          tags: ["a"],
          description: "First",
          body: "Hello {{name}}",
        },
        {
          id: "same-id",
          title: "Two",
          category: "Ops",
          tags: ["b"],
          description: "Second",
          body: "Hi {{name}}",
        },
      ],
    });
    assert.equal(duplicate.ok, false);
    assert.ok(duplicate.errors.some((error) => error.includes("duplicate")));
  });
});

describe("variable extraction and substitution", () => {
  it("extracts unique placeholders in first-seen order", () => {
    const text = "Hi {{name}}, role {{ role }} at {{company}}. Again {{name}}.";
    assert.deepEqual(extractVariables(text), ["name", "role", "company"]);
  });

  it("ignores invalid placeholder syntax", () => {
    assert.deepEqual(extractVariables("{{1bad}} {not} {{also-bad}} {{ok_name}}"), ["ok_name"]);
  });

  it("substitutes filled values and leaves blanks as placeholders", () => {
    const text = "Email {{recruiter_name}} about {{role}}.";
    assert.equal(
      substituteVariables(text, { recruiter_name: "Priya", role: "Analyst" }),
      "Email Priya about Analyst.",
    );
    assert.equal(
      substituteVariables(text, { recruiter_name: "Priya", role: "  " }),
      "Email Priya about {{role}}.",
    );
  });

  it("reports missing variables in a filled prompt", () => {
    const filled = fillPrompt(
      { body: "Debug {{sql_query}} in {{sql_dialect}}." },
      { sql_dialect: "PostgreSQL" },
    );
    assert.deepEqual(filled.variables, ["sql_query", "sql_dialect"]);
    assert.deepEqual(filled.missing, ["sql_query"]);
    assert.equal(filled.ready, "Debug {{sql_query}} in PostgreSQL.");
  });
});

describe("search and filtering", () => {
  const prompts = [
    {
      id: "sql-query-debugger",
      title: "SQL query debugger",
      category: "Analytics",
      tags: ["sql", "debugging"],
      audience: ["operations"],
      description: "Explain a failing query",
      body: "Debug {{sql_query}}",
    },
    {
      id: "standup",
      title: "Daily standup",
      category: "Operations",
      tags: ["status", "reporting"],
      audience: ["founders"],
      description: "Executive update",
      body: "Update {{workstream}}",
    },
    {
      id: "youtube",
      title: "YouTube title generator",
      category: "Content",
      tags: ["youtube", "hooks"],
      audience: ["creators"],
      description: "Write titles and hooks",
      body: "Topic {{video_topic}}",
    },
  ];

  it("matches every search term across title, tags, and body", () => {
    const hits = filterPrompts(prompts, { query: "sql debug" });
    assert.deepEqual(
      hits.map((prompt) => prompt.id),
      ["sql-query-debugger"],
    );
  });

  it("filters by category and intersecting tags", () => {
    assert.equal(filterPrompts(prompts, { category: "Operations" }).length, 1);
    assert.deepEqual(
      filterPrompts(prompts, { tags: ["youtube"] }).map((prompt) => prompt.id),
      ["youtube"],
    );
    assert.equal(filterPrompts(prompts, { category: "Analytics", tags: ["status"] }).length, 0);
  });

  it("collects category and tag counts", () => {
    assert.deepEqual(collectCategories(prompts).map((item) => item.name), [
      "Analytics",
      "Content",
      "Operations",
    ]);
    assert.ok(collectTags(prompts).some((item) => item.name === "sql" && item.count === 1));
  });
});

describe("custom prompts and export", () => {
  it("lets custom prompts override seed prompts by id", () => {
    const merged = mergePrompts(
      [{ id: "standup", title: "Seed", category: "Operations", tags: ["a"], description: "d", body: "b" }],
      [{ id: "standup", title: "Custom", category: "Operations", tags: ["a"], description: "d", body: "b" }],
    );
    assert.equal(merged.length, 1);
    assert.equal(merged[0].title, "Custom");
    assert.equal(merged[0].source, "custom");
  });

  it("exports a round-trippable vault document", async () => {
    const seed = validateVault(await loadSeedVault()).prompts;
    const exported = exportVault({
      prompts: seed,
      exportedAt: "2026-12-27T00:00:00.000Z",
    });
    assert.equal(exported.name, "Prompt Ops Vault");
    assert.equal(exported.exportedAt, "2026-12-27T00:00:00.000Z");
    assert.equal(exported.prompts.length, seed.length);

    const parsed = parseImportedVault(JSON.stringify(exported));
    assert.equal(parsed.ok, true, parsed.errors.join("; "));
    assert.equal(parsed.prompts[0].id, seed[0].id);
    assert.equal(parsed.prompts[0].body, seed[0].body);
  });

  it("rejects invalid import JSON", () => {
    const parsed = parseImportedVault("{not json");
    assert.equal(parsed.ok, false);
    assert.match(parsed.errors[0], /JSON/);
  });
});
