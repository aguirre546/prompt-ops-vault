import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectCategories, collectTags, searchPrompts } from "../lib/vault.js";

const vault = JSON.parse(
  fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "prompts", "prompts.json"),
    "utf8"
  )
);
const prompts = vault.prompts;

describe("search and filtering", () => {
  it("returns every prompt when filters are empty", () => {
    assert.equal(searchPrompts(prompts, {}).length, prompts.length);
    assert.equal(searchPrompts(prompts, { query: "   " }).length, prompts.length);
  });

  it("matches query tokens across title, body, tags, and category", () => {
    const sql = searchPrompts(prompts, { query: "sql debugger" });
    assert.equal(sql.length, 1);
    assert.equal(sql[0].id, "sql-query-debugger");

    const sop = searchPrompts(prompts, { query: "six sigma" });
    assert.ok(sop.some((prompt) => prompt.id === "sop-process-documentation"));
  });

  it("filters by category", () => {
    const career = searchPrompts(prompts, { category: "Career" });
    assert.ok(career.length >= 2);
    assert.ok(career.every((prompt) => prompt.category === "Career"));
  });

  it("filters by tags using AND semantics", () => {
    const tagged = searchPrompts(prompts, { tags: ["email", "interview"] });
    assert.equal(tagged.length, 1);
    assert.equal(tagged[0].id, "recruiter-interview-follow-up");
  });

  it("combines query, category, and tags", () => {
    const results = searchPrompts(prompts, {
      query: "resume",
      category: "Career",
      tags: ["metrics"],
    });
    assert.equal(results.length, 1);
    assert.equal(results[0].id, "resume-bullet-sharpener");
  });

  it("returns no results for an unmatched query", () => {
    assert.deepEqual(searchPrompts(prompts, { query: "xyzzy-no-match" }), []);
  });

  it("collects sorted categories and tags", () => {
    const categories = collectCategories(prompts);
    assert.deepEqual(categories, [...categories].sort((a, b) => a.localeCompare(b)));
    assert.ok(categories.includes("Operations"));
    const tags = collectTags(prompts);
    assert.ok(tags.includes("sop"));
    assert.deepEqual(tags, [...tags].sort((a, b) => a.localeCompare(b)));
  });
});
