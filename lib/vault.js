/**
 * Prompt Ops Vault — shared, zero-dependency helpers.
 * Safe to import from Node tests and the browser.
 */

export const VAULT_VERSION = 1;
export const STORAGE_KEY = "prompt-ops-vault.custom";
export const THEME_KEY = "prompt-ops-vault.theme";

const VARIABLE_RE = /\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g;
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function extractVariables(text) {
  if (typeof text !== "string" || text.length === 0) return [];
  const seen = new Set();
  const names = [];
  const re = new RegExp(VARIABLE_RE.source, "g");
  let match;
  while ((match = re.exec(text)) !== null) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      names.push(name);
    }
  }
  return names;
}

export function substituteVariables(template, values = {}, options = {}) {
  if (typeof template !== "string") return "";
  const keepUnfilled = options.keepUnfilled !== false;
  const re = new RegExp(VARIABLE_RE.source, "g");
  return template.replace(re, (full, name) => {
    const raw = values[name];
    if (raw === undefined || raw === null) {
      return keepUnfilled ? `{{${name}}}` : "";
    }
    const value = String(raw);
    if (value.trim() === "") {
      return keepUnfilled ? `{{${name}}}` : "";
    }
    return value;
  });
}

export function humanizeVariable(name) {
  return String(name)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function validatePrompt(prompt, index = 0) {
  const errors = [];
  const label = prompt && typeof prompt.id === "string" ? prompt.id : `#${index}`;

  if (!prompt || typeof prompt !== "object" || Array.isArray(prompt)) {
    return [`Prompt ${label} must be an object`];
  }

  if (typeof prompt.id !== "string" || !ID_RE.test(prompt.id)) {
    errors.push(`Prompt ${label}: id must be kebab-case`);
  }
  if (typeof prompt.title !== "string" || prompt.title.trim() === "") {
    errors.push(`Prompt ${label}: title is required`);
  }
  if (typeof prompt.category !== "string" || prompt.category.trim() === "") {
    errors.push(`Prompt ${label}: category is required`);
  }
  if (typeof prompt.description !== "string" || prompt.description.trim() === "") {
    errors.push(`Prompt ${label}: description is required`);
  }
  if (typeof prompt.body !== "string" || prompt.body.trim() === "") {
    errors.push(`Prompt ${label}: body is required`);
  }
  if (!Array.isArray(prompt.tags) || prompt.tags.length === 0) {
    errors.push(`Prompt ${label}: tags must be a non-empty array`);
  } else if (prompt.tags.some((tag) => typeof tag !== "string" || tag.trim() === "")) {
    errors.push(`Prompt ${label}: every tag must be a non-empty string`);
  }
  if (prompt.audience !== undefined) {
    if (!Array.isArray(prompt.audience) || prompt.audience.some((item) => typeof item !== "string")) {
      errors.push(`Prompt ${label}: audience must be an array of strings`);
    }
  }

  if (typeof prompt.body === "string") {
    const leftover = prompt.body.replace(new RegExp(VARIABLE_RE.source, "g"), "");
    if (/\{\{|\}\}/.test(leftover)) {
      errors.push(`Prompt ${label}: body contains a malformed {{variable}} placeholder`);
    }
  }

  return errors;
}

export function normalizeVault(data) {
  if (Array.isArray(data)) {
    return { version: VAULT_VERSION, prompts: data };
  }
  if (data && typeof data === "object" && Array.isArray(data.prompts)) {
    return {
      version: typeof data.version === "number" ? data.version : VAULT_VERSION,
      prompts: data.prompts,
    };
  }
  throw new Error("Vault JSON must be an array of prompts or an object with a prompts array");
}

export function validateVault(data) {
  const errors = [];
  let vault;
  try {
    vault = normalizeVault(data);
  } catch (err) {
    return { ok: false, errors: [err.message], vault: null };
  }

  if (vault.prompts.length === 0) {
    errors.push("Vault must contain at least one prompt");
  }

  const ids = new Set();
  vault.prompts.forEach((prompt, index) => {
    errors.push(...validatePrompt(prompt, index));
    if (prompt && typeof prompt.id === "string") {
      if (ids.has(prompt.id)) {
        errors.push(`Duplicate prompt id: ${prompt.id}`);
      }
      ids.add(prompt.id);
    }
  });

  return { ok: errors.length === 0, errors, vault };
}

function normalizeText(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function promptHaystack(prompt) {
  return [
    prompt.id,
    prompt.title,
    prompt.category,
    prompt.description,
    prompt.body,
    ...(prompt.tags || []),
    ...(prompt.audience || []),
  ]
    .map(normalizeText)
    .join(" ");
}

export function searchPrompts(prompts, filters = {}) {
  const list = Array.isArray(prompts) ? prompts : [];
  const query = normalizeText(filters.query || "").trim();
  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
  const category = (filters.category || "").trim();
  const tags = Array.isArray(filters.tags)
    ? filters.tags.map((tag) => String(tag).trim()).filter(Boolean)
    : [];

  return list.filter((prompt) => {
    if (category && category !== "All" && prompt.category !== category) {
      return false;
    }
    if (tags.length > 0) {
      const promptTags = new Set((prompt.tags || []).map((tag) => String(tag)));
      const matchesAll = tags.every((tag) => promptTags.has(tag));
      if (!matchesAll) return false;
    }
    if (tokens.length === 0) return true;
    const haystack = promptHaystack(prompt);
    return tokens.every((token) => haystack.includes(token));
  });
}

export function collectCategories(prompts) {
  return [...new Set((prompts || []).map((prompt) => prompt.category).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b)
  );
}

export function collectTags(prompts) {
  const tags = new Set();
  for (const prompt of prompts || []) {
    for (const tag of prompt.tags || []) {
      if (tag) tags.add(tag);
    }
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function uniqueId(base, existingIds) {
  const taken = existingIds instanceof Set ? existingIds : new Set(existingIds || []);
  let id = slugify(base) || "custom-prompt";
  if (!taken.has(id)) return id;
  let n = 2;
  while (taken.has(`${id}-${n}`)) n += 1;
  return `${id}-${n}`;
}

export function exportVault(prompts, extras = {}) {
  const payload = {
    version: VAULT_VERSION,
    name: extras.name || "Prompt Ops Vault",
    exportedAt: extras.exportedAt || new Date().toISOString(),
    prompts: (prompts || []).map((prompt) => ({
      id: prompt.id,
      title: prompt.title,
      category: prompt.category,
      tags: [...(prompt.tags || [])],
      audience: [...(prompt.audience || [])],
      description: prompt.description,
      body: prompt.body,
      custom: Boolean(prompt.custom),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function importVault(raw) {
  const data = typeof raw === "string" ? JSON.parse(raw) : raw;
  const result = validateVault(data);
  if (!result.ok) {
    const error = new Error(`Invalid vault: ${result.errors.join("; ")}`);
    error.details = result.errors;
    throw error;
  }
  return result.vault.prompts.map((prompt) => ({
    ...prompt,
    tags: [...prompt.tags],
    audience: [...(prompt.audience || [])],
  }));
}

export function mergeVaults(seedPrompts, customPrompts) {
  const merged = [];
  const seen = new Set();
  for (const prompt of seedPrompts || []) {
    merged.push({ ...prompt, custom: false });
    seen.add(prompt.id);
  }
  for (const prompt of customPrompts || []) {
    if (seen.has(prompt.id)) continue;
    merged.push({ ...prompt, custom: true });
    seen.add(prompt.id);
  }
  return merged;
}

export function fillState(template, values = {}) {
  const variables = extractVariables(template);
  const filled = {};
  let complete = true;
  for (const name of variables) {
    const value = values[name];
    const present = value !== undefined && value !== null && String(value).trim() !== "";
    filled[name] = present ? String(value) : "";
    if (!present) complete = false;
  }
  return {
    variables,
    values: filled,
    complete,
    preview: substituteVariables(template, filled, { keepUnfilled: true }),
  };
}
