import {
  STORAGE_CUSTOM_KEY,
  STORAGE_THEME_KEY,
  collectCategories,
  collectTags,
  createPromptId,
  exportVault,
  extractVariables,
  fillPrompt,
  filterPrompts,
  mergePrompts,
  normalizePrompt,
  parseImportedVault,
  validatePrompt,
} from "/src/vault.js";

const state = {
  seed: [],
  custom: [],
  query: "",
  category: "",
  tags: [],
  selectedId: null,
  values: {},
};

const els = {
  search: document.getElementById("search"),
  categoryList: document.getElementById("category-list"),
  tagList: document.getElementById("tag-list"),
  promptGrid: document.getElementById("prompt-grid"),
  resultCount: document.getElementById("result-count"),
  emptyState: document.getElementById("empty-state"),
  detail: document.getElementById("detail"),
  clearFilters: document.getElementById("clear-filters"),
  themeToggle: document.getElementById("theme-toggle"),
  exportBtn: document.getElementById("export-btn"),
  importBtn: document.getElementById("import-btn"),
  importFile: document.getElementById("import-file"),
  addBtn: document.getElementById("add-btn"),
  dialog: document.getElementById("prompt-dialog"),
  form: document.getElementById("prompt-form"),
  cancelDialog: document.getElementById("cancel-dialog"),
  formError: document.getElementById("form-error"),
  categoryOptions: document.getElementById("category-options"),
  toast: document.getElementById("toast"),
};

function allPrompts() {
  return mergePrompts(state.seed, state.custom);
}

function visiblePrompts() {
  return filterPrompts(allPrompts(), {
    query: state.query,
    category: state.category,
    tags: state.tags,
  });
}

function selectedPrompt() {
  return allPrompts().find((prompt) => prompt.id === state.selectedId) || null;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function showToast(message) {
  els.toast.hidden = false;
  els.toast.textContent = message;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2200);
}

function loadCustomPrompts() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_KEY);
    if (!raw) return [];
    const parsed = parseImportedVault(raw);
    return parsed.ok ? parsed.prompts.map((prompt) => ({ ...prompt, source: "custom" })) : [];
  } catch {
    return [];
  }
}

function saveCustomPrompts() {
  localStorage.setItem(
    STORAGE_CUSTOM_KEY,
    JSON.stringify(exportVault({ prompts: state.custom })),
  );
}

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem(STORAGE_THEME_KEY, next);
  els.themeToggle.textContent = next === "dark" ? "Light mode" : "Dark mode";
  els.themeToggle.setAttribute("aria-pressed", String(next === "dark"));
}

function renderFilters() {
  const prompts = allPrompts();
  const categories = collectCategories(prompts);
  const scoped = filterPrompts(prompts, { query: state.query, category: state.category });
  const tags = collectTags(scoped);
  for (const selected of state.tags) {
    if (!tags.some((tag) => tag.name === selected)) {
      tags.push({ name: selected, count: 0 });
    }
  }

  els.categoryList.innerHTML = [
    `<button type="button" class="chip" data-category="" aria-pressed="${state.category === ""}">All (${prompts.length})</button>`,
    ...categories.map(
      (category) =>
        `<button type="button" class="chip" data-category="${escapeHtml(category.name)}" aria-pressed="${
          state.category === category.name
        }">${escapeHtml(category.name)} (${category.count})</button>`,
    ),
  ].join("");

  els.tagList.innerHTML = tags
    .map(
      (tag) =>
        `<button type="button" class="chip" data-tag="${escapeHtml(tag.name)}" aria-pressed="${state.tags.includes(
          tag.name,
        )}">${escapeHtml(tag.name)}</button>`,
    )
    .join("");

  els.categoryOptions.innerHTML = categories
    .map((category) => `<option value="${escapeHtml(category.name)}"></option>`)
    .join("");
}

function renderLibrary() {
  const prompts = visiblePrompts();
  els.resultCount.textContent = `${prompts.length} prompt${prompts.length === 1 ? "" : "s"}`;
  els.emptyState.hidden = prompts.length > 0;
  els.promptGrid.innerHTML = prompts
    .map((prompt) => {
      const vars = extractVariables(prompt.body);
      return `
        <button type="button" class="card" data-id="${escapeHtml(prompt.id)}" aria-current="${
          state.selectedId === prompt.id
        }">
          <p class="card-kicker">${escapeHtml(prompt.category)}</p>
          <h3>${escapeHtml(prompt.title)}</h3>
          <p>${escapeHtml(prompt.description)}</p>
          <div class="meta-row">
            ${prompt.source === "custom" ? '<span class="pill custom">Custom</span>' : ""}
            <span class="pill">${vars.length} variable${vars.length === 1 ? "" : "s"}</span>
            ${prompt.tags.map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join("")}
          </div>
        </button>
      `;
    })
    .join("");
}

function renderDetail() {
  const prompt = selectedPrompt();
  if (!prompt) {
    els.detail.innerHTML = `
      <div class="detail-empty">
        <p class="detail-kicker">Ready prompt</p>
        <h2>Select a template</h2>
        <p>Choose a prompt to fill its <code>{{variables}}</code>, preview the result, and copy it in one click.</p>
      </div>
    `;
    return;
  }

  const filled = fillPrompt(prompt, state.values);
  const fields = filled.variables
    .map((name) => {
      const value = state.values[name] || "";
      const long = /notes|query|layout|steps|bullet|draft|reply|issues/i.test(name);
      const control = long
        ? `<textarea id="var-${escapeHtml(name)}" data-var="${escapeHtml(name)}" rows="4">${escapeHtml(value)}</textarea>`
        : `<input id="var-${escapeHtml(name)}" data-var="${escapeHtml(name)}" value="${escapeHtml(value)}" />`;
      return `
        <div class="var-field">
          <label for="var-${escapeHtml(name)}">${escapeHtml(name)}</label>
          ${control}
        </div>
      `;
    })
    .join("");

  els.detail.innerHTML = `
    <div class="detail-head">
      <div>
        <p class="detail-kicker">${escapeHtml(prompt.category)}</p>
        <h2>${escapeHtml(prompt.title)}</h2>
      </div>
      ${
        prompt.source === "custom"
          ? `<button type="button" class="btn danger" id="delete-custom">Delete</button>`
          : ""
      }
    </div>
    <p>${escapeHtml(prompt.description)}</p>
    <div class="meta-row">
      ${prompt.tags.map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join("")}
    </div>
    <div class="var-list">
      ${fields || "<p>This prompt has no variables. Copy it as-is.</p>"}
    </div>
    <div class="preview-label">
      <span>Live preview</span>
      <span>${filled.missing.length ? `${filled.missing.length} unfilled` : "Ready to copy"}</span>
    </div>
    <pre class="preview" id="preview">${escapeHtml(filled.ready)}</pre>
    <div class="copy-row">
      <button type="button" class="btn primary" id="copy-btn">Copy Ready Prompt</button>
    </div>
  `;
}

function render() {
  renderFilters();
  renderLibrary();
  renderDetail();
}

function selectPrompt(id) {
  if (state.selectedId !== id) {
    state.selectedId = id;
    state.values = {};
  }
  render();
  const firstField = els.detail.querySelector("[data-var]");
  if (firstField && window.matchMedia("(max-width: 1100px)").matches) {
    els.detail.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function copyReadyPrompt() {
  const prompt = selectedPrompt();
  if (!prompt) return;
  const ready = fillPrompt(prompt, state.values).ready;
  try {
    await navigator.clipboard.writeText(ready);
  } catch {
    const area = document.createElement("textarea");
    area.value = ready;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  const button = document.getElementById("copy-btn");
  if (button) {
    button.textContent = "Copied!";
    setTimeout(() => {
      if (button.isConnected) button.textContent = "Copy Ready Prompt";
    }, 1600);
  }
  showToast("Ready prompt copied to the clipboard.");
}

function downloadExport() {
  const payload = exportVault({ prompts: allPrompts() });
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "prompt-ops-vault.json";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Vault exported as JSON.");
}

async function importVaultFile(file) {
  const text = await file.text();
  const parsed = parseImportedVault(text);
  if (!parsed.ok) {
    showToast(parsed.errors[0] || "Import failed.");
    return;
  }

  const seedIds = new Set(state.seed.map((prompt) => prompt.id));
  const incomingCustom = parsed.prompts
    .filter((prompt) => prompt.source === "custom" || !seedIds.has(prompt.id))
    .map((prompt) => ({ ...prompt, source: "custom" }));

  const byId = new Map(state.custom.map((prompt) => [prompt.id, prompt]));
  for (const prompt of incomingCustom) byId.set(prompt.id, prompt);
  state.custom = [...byId.values()];
  saveCustomPrompts();
  render();
  showToast(`Imported ${incomingCustom.length} custom prompt${incomingCustom.length === 1 ? "" : "s"}.`);
}

function openDialog() {
  els.form.reset();
  els.formError.hidden = true;
  els.dialog.showModal();
  els.form.elements.title.focus();
}

function saveCustomPrompt(event) {
  event.preventDefault();
  const data = new FormData(els.form);
  const draft = normalizePrompt(
    {
      id: createPromptId(data.get("title"), allPrompts().map((prompt) => prompt.id)),
      title: data.get("title"),
      category: data.get("category"),
      tags: data.get("tags"),
      description: data.get("description"),
      body: data.get("body"),
    },
    { source: "custom" },
  );
  const result = validatePrompt(draft);
  if (!result.ok) {
    els.formError.hidden = false;
    els.formError.textContent = result.errors[0];
    return;
  }
  state.custom = [...state.custom.filter((prompt) => prompt.id !== draft.id), draft];
  saveCustomPrompts();
  els.dialog.close();
  selectPrompt(draft.id);
  showToast("Custom prompt saved in this browser.");
}

function deleteSelectedCustom() {
  const prompt = selectedPrompt();
  if (!prompt || prompt.source !== "custom") return;
  state.custom = state.custom.filter((item) => item.id !== prompt.id);
  saveCustomPrompts();
  state.selectedId = null;
  state.values = {};
  render();
  showToast("Custom prompt deleted.");
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderLibrary();
    renderFilters();
  });

  els.categoryList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    state.category = button.dataset.category;
    render();
  });

  els.tagList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tag]");
    if (!button) return;
    const tag = button.dataset.tag;
    state.tags = state.tags.includes(tag)
      ? state.tags.filter((item) => item !== tag)
      : [...state.tags, tag];
    render();
  });

  els.promptGrid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-id]");
    if (card) selectPrompt(card.dataset.id);
  });

  els.detail.addEventListener("input", (event) => {
    const field = event.target.closest("[data-var]");
    if (!field) return;
    state.values[field.dataset.var] = field.value;
    const prompt = selectedPrompt();
    if (!prompt) return;
    const filled = fillPrompt(prompt, state.values);
    const preview = document.getElementById("preview");
    const status = els.detail.querySelector(".preview-label span:last-child");
    if (preview) preview.textContent = filled.ready;
    if (status) status.textContent = filled.missing.length ? `${filled.missing.length} unfilled` : "Ready to copy";
  });

  els.detail.addEventListener("click", (event) => {
    if (event.target.id === "copy-btn") copyReadyPrompt();
    if (event.target.id === "delete-custom") deleteSelectedCustom();
  });

  els.clearFilters.addEventListener("click", () => {
    state.query = "";
    state.category = "";
    state.tags = [];
    els.search.value = "";
    render();
  });

  els.themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  els.exportBtn.addEventListener("click", downloadExport);
  els.importBtn.addEventListener("click", () => els.importFile.click());
  els.importFile.addEventListener("change", () => {
    const file = els.importFile.files?.[0];
    if (file) importVaultFile(file);
    els.importFile.value = "";
  });

  els.addBtn.addEventListener("click", openDialog);
  els.cancelDialog.addEventListener("click", () => els.dialog.close());
  els.form.addEventListener("submit", saveCustomPrompt);

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== els.search && !els.dialog.open) {
      event.preventDefault();
      els.search.focus();
    }
  });
}

async function init() {
  const savedTheme =
    localStorage.getItem(STORAGE_THEME_KEY) ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(savedTheme);
  bindEvents();

  try {
    const response = await fetch("/prompts/prompts.json");
    if (!response.ok) throw new Error("Could not load prompts.json");
    const vault = await response.json();
    const parsed = parseImportedVault(vault);
    if (!parsed.ok) throw new Error(parsed.errors[0] || "Seed vault is invalid");
    state.seed = parsed.prompts.map((prompt) => ({ ...prompt, source: "seed" }));
    state.custom = loadCustomPrompts();
    render();
  } catch (error) {
    els.resultCount.textContent = "Could not load the vault.";
    els.emptyState.hidden = false;
    els.emptyState.textContent = error.message;
  }
}

init();
