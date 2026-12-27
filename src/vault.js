export const VAULT_SCHEMA_VERSION = 1;
export const VAULT_NAME = "Prompt Ops Vault";
export const STORAGE_CUSTOM_KEY = "prompt-ops-vault:custom";
export const STORAGE_THEME_KEY = "prompt-ops-vault:theme";

export const REQUIRED_PROMPT_FIELDS = [
  "id",
  "title",
  "category",
  "tags",
  "description",
  "body",
];

const VARIABLE_RE = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function extractVariables(text) {
  if (typeof text !== "string" || text.length === 0) return [];
  const seen = new Set();
  const names = [];
  for (const match of text.matchAll(VARIABLE_RE)) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      names.push(name);
    }
  }
  return names;
}

export function substituteVariables(text, values = {}) {
  if (typeof text !== "string") return "";
  const source = values && typeof values === "object" ? values : {};
  return text.replace(VARIABLE_RE, (_full, name) => {
    if (!Object.prototype.hasOwnProperty.call(source, name)) {
      return `{{${name}}}`;
    }
    const value = source[name];
    if (value === undefined || value === null) return `{{${name}}}`;
    const rendered = String(value);
    if (rendered.trim() === "") return `{{${name}}}`;
    return rendered;
  });
}

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function createPromptId(title, existingIds = []) {
  const taken = new Set(existingIds);
  const base = slugify(title) || "custom-prompt";
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function uniqueStrings(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const value = String(item).trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

export function normalizeTags(tags) {
  if (Array.isArray(tags)) return uniqueStrings(tags.map((tag) => String(tag).toLowerCase()));
  if (typeof tags === "string") {
    return uniqueStrings(tags.split(",").map((tag) => tag.toLowerCase()));
  }
  return [];
}

export function normalizePrompt(raw, { source } = {}) {
  if (!raw || typeof raw !== "object") return null;
  const title = isNonEmptyString(raw.title) ? raw.title.trim() : "";
  const id = isNonEmptyString(raw.id) ? raw.id.trim() : slugify(title);
  return {
    id,
    title,
    category: isNonEmptyString(raw.category) ? raw.category.trim() : "",
    tags: normalizeTags(raw.tags),
    audience: Array.isArray(raw.audience)
      ? uniqueStrings(raw.audience.map((item) => String(item).toLowerCase()))
      : [],
    description: isNonEmptyString(raw.description) ? raw.description.trim() : "",
    body: typeof raw.body === "string" ? raw.body.replace(/\r\n/g, "\n") : "",
    source: source || raw.source || "seed",
  };
}

export function validatePrompt(prompt, { index } = {}) {
  const errors = [];
  const label = Number.isInteger(index) ? `prompts[${index}]` : "prompt";

  if (!prompt || typeof prompt !== "object") {
    return { ok: false, errors: [`${label} must be an object`] };
  }

  for (const field of REQUIRED_PROMPT_FIELDS) {
    if (!(field in prompt)) errors.push(`${label} is missing "${field}"`);
  }

  if (!isNonEmptyString(prompt.id)) {
    errors.push(`${label}.id must be a non-empty string`);
  } else if (!ID_RE.test(prompt.id)) {
    errors.push(`${label}.id must be kebab-case`);
  }

  if (!isNonEmptyString(prompt.title)) errors.push(`${label}.title must be a non-empty string`);
  if (!isNonEmptyString(prompt.category)) errors.push(`${label}.category must be a non-empty string`);
  if (!isNonEmptyString(prompt.description)) {
    errors.push(`${label}.description must be a non-empty string`);
  }
  if (!isNonEmptyString(prompt.body)) errors.push(`${label}.body must be a non-empty string`);

  if (!Array.isArray(prompt.tags) || prompt.tags.length === 0) {
    errors.push(`${label}.tags must be a non-empty array`);
  } else if (prompt.tags.some((tag) => !isNonEmptyString(tag))) {
    errors.push(`${label}.tags must contain non-empty strings`);
  }

  if (prompt.audience !== undefined) {
    if (!Array.isArray(prompt.audience) || prompt.audience.some((item) => !isNonEmptyString(item))) {
      errors.push(`${label}.audience must be an array of non-empty strings`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function validateVault(data) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, errors: ["vault must be an object"], prompts: [] };
  }

  const list = Array.isArray(data) ? data : data.prompts;
  if (!Array.isArray(list)) {
    return { ok: false, errors: ["vault.prompts must be an array"], prompts: [] };
  }
  if (list.length === 0) errors.push("vault.prompts must contain at least one prompt");

  const prompts = [];
  const ids = new Set();

  list.forEach((raw, index) => {
    const prompt = normalizePrompt(raw);
    const result = validatePrompt(prompt, { index });
    errors.push(...result.errors);
    if (prompt?.id) {
      if (ids.has(prompt.id)) errors.push(`duplicate prompt id "${prompt.id}"`);
      ids.add(prompt.id);
    }
    if (prompt) prompts.push(prompt);
  });

  return { ok: errors.length === 0, errors, prompts };
}

export function promptSearchText(prompt) {
  return [
    prompt?.title,
    prompt?.description,
    prompt?.body,
    prompt?.category,
    ...(prompt?.tags || []),
    ...(prompt?.audience || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function matchesQuery(prompt, query) {
  const terms = String(query || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = promptSearchText(prompt);
  return terms.every((term) => haystack.includes(term));
}

export function filterPrompts(prompts, { query = "", category = "", tags = [] } = {}) {
  const list = Array.isArray(prompts) ? prompts : [];
  const selectedCategory = String(category || "").trim();
  const selectedTags = normalizeTags(tags);

  return list.filter((prompt) => {
    if (selectedCategory && prompt.category !== selectedCategory) return false;
    if (selectedTags.length > 0) {
      const promptTags = new Set(normalizeTags(prompt.tags));
      if (!selectedTags.every((tag) => promptTags.has(tag))) return false;
    }
    return matchesQuery(prompt, query);
  });
}

export function collectCategories(prompts) {
  const counts = new Map();
  for (const prompt of prompts || []) {
    const category = prompt?.category;
    if (!category) continue;
    counts.set(category, (counts.get(category) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
}

export function collectTags(prompts) {
  const counts = new Map();
  for (const prompt of prompts || []) {
    for (const tag of normalizeTags(prompt?.tags)) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
}

export function mergePrompts(seedPrompts = [], customPrompts = []) {
  const merged = new Map();
  for (const raw of seedPrompts) {
    const prompt = normalizePrompt(raw, { source: "seed" });
    if (prompt?.id) merged.set(prompt.id, prompt);
  }
  for (const raw of customPrompts) {
    const prompt = normalizePrompt(raw, { source: "custom" });
    if (prompt?.id) merged.set(prompt.id, prompt);
  }
  return [...merged.values()];
}

export function exportVault({
  name = VAULT_NAME,
  version = VAULT_SCHEMA_VERSION,
  prompts = [],
  exportedAt = new Date().toISOString(),
} = {}) {
  return {
    name,
    version,
    exportedAt,
    prompts: (prompts || []).map((prompt) => {
      const normalized = normalizePrompt(prompt);
      return {
        id: normalized.id,
        title: normalized.title,
        category: normalized.category,
        tags: normalized.tags,
        audience: normalized.audience,
        description: normalized.description,
        body: normalized.body,
        source: normalized.source,
      };
    }),
  };
}

export function parseImportedVault(input) {
  let data = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch {
      return { ok: false, errors: ["import file is not valid JSON"], prompts: [] };
    }
  }

  if (Array.isArray(data)) {
    return validateVault({ prompts: data });
  }
  return validateVault(data);
}

export function fillPrompt(prompt, values = {}) {
  const body = prompt?.body || "";
  return {
    variables: extractVariables(body),
    ready: substituteVariables(body, values),
    missing: extractVariables(body).filter((name) => {
      const value = values?.[name];
      return value === undefined || value === null || String(value).trim() === "";
    }),
  };
}
