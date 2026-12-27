import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  extractVariables,
  fillState,
  humanizeVariable,
  substituteVariables,
} from "../lib/vault.js";

describe("variable extraction and substitution", () => {
  it("extracts unique variables in order of appearance", () => {
    const text = "Hi {{name}}, role {{ role }} at {{company}}. Again {{name}}.";
    assert.deepEqual(extractVariables(text), ["name", "role", "company"]);
  });

  it("ignores text without placeholders and rejects empty input", () => {
    assert.deepEqual(extractVariables("no vars here"), []);
    assert.deepEqual(extractVariables(""), []);
    assert.deepEqual(extractVariables(null), []);
  });

  it("substitutes filled values and keeps unfilled placeholders", () => {
    const template = "Email {{recruiter_name}} about {{role}} at {{company}}.";
    const result = substituteVariables(template, {
      recruiter_name: "Alex",
      role: "analyst",
    });
    assert.equal(result, "Email Alex about analyst at {{company}}.");
  });

  it("treats blank values as unfilled when keepUnfilled is true", () => {
    const result = substituteVariables("Hello {{name}}", { name: "   " });
    assert.equal(result, "Hello {{name}}");
  });

  it("can clear unfilled placeholders when requested", () => {
    const result = substituteVariables("Hello {{name}}", {}, { keepUnfilled: false });
    assert.equal(result, "Hello ");
  });

  it("reports fill completeness for live preview", () => {
    const partial = fillState("{{a}} and {{b}}", { a: "one" });
    assert.equal(partial.complete, false);
    assert.equal(partial.preview, "one and {{b}}");

    const full = fillState("{{a}} and {{b}}", { a: "one", b: "two" });
    assert.equal(full.complete, true);
    assert.equal(full.preview, "one and two");
  });

  it("humanizes variable names for form labels", () => {
    assert.equal(humanizeVariable("recruiter_name"), "Recruiter Name");
  });
});
