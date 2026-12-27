import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractVariables, validatePrompt, validateVault } from "../lib/vault.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const vaultPath = path.join(root, "prompts", "prompts.json");

function loadSeed() {
  return JSON.parse(fs.readFileSync(vaultPath, "utf8"));
}

describe("prompt schema integrity", () => {
  it("loads a valid seed vault with at least 12 prompts", () => {
    const data = loadSeed();
    const result = validateVault(data);
    assert.equal(result.ok, true, result.errors.join("\n"));
    assert.ok(result.vault.prompts.length >= 12);
  });

  it("includes the required everyday prompt titles", () => {
    const titles = loadSeed().prompts.map((prompt) => prompt.title.toLowerCase());
    const required = [
      "recruiter / interview follow-up email",
      "executive status update / daily standup",
      "sql query debugger & explainer",
      "excel / google sheets formula builder",
      "messy data cleaning sop",
      "sop / process documentation writer",
      "root-cause 5-whys analysis helper",
      "client / customer reply polisher",
      "meeting notes to action items",
      "youtube title & hook generator",
      "study concept explainer / quiz maker",
      "resume bullet sharpener",
    ];
    for (const title of required) {
      assert.ok(titles.includes(title), `missing prompt: ${title}`);
    }
  });

  it("gives every seed prompt unique ids, tags, and {{variables}}", () => {
    const prompts = loadSeed().prompts;
    const ids = new Set();
    for (const prompt of prompts) {
      assert.equal(validatePrompt(prompt).length, 0, prompt.id);
      assert.equal(ids.has(prompt.id), false, `duplicate ${prompt.id}`);
      ids.add(prompt.id);
      assert.ok(prompt.tags.length >= 2, `${prompt.id} should have useful tags`);
      assert.ok(
        extractVariables(prompt.body).length >= 3,
        `${prompt.id} should expose fill-in variables`
      );
    }
  });

  it("rejects malformed prompts and duplicate ids", () => {
    const bad = validatePrompt({
      id: "Not Valid",
      title: "",
      category: "Ops",
      tags: [],
      description: "x",
      body: "Hello {{broken",
    });
    assert.ok(bad.length >= 3);

    const dup = validateVault({
      prompts: [
        {
          id: "same-id",
          title: "One",
          category: "Ops",
          tags: ["a"],
          description: "First",
          body: "Do {{task}}",
        },
        {
          id: "same-id",
          title: "Two",
          category: "Ops",
          tags: ["b"],
          description: "Second",
          body: "Do {{task}}",
        },
      ],
    });
    assert.equal(dup.ok, false);
    assert.ok(dup.errors.some((error) => error.includes("Duplicate")));
  });
});
