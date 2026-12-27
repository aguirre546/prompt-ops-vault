import {
  STORAGE_KEY,
  THEME_KEY,
  collectCategories,
  collectTags,
  exportVault,
  extractVariables,
  fillState,
  humanizeVariable,
  importVault,
  mergeVaults,
  searchPrompts,
  uniqueId,
  validatePrompt,
} from "/lib/vault.js";

const els = {
  search: document.getElementById("search"),
  categoryFilters: document.getElementById("category-filters"),
  tagFilters: document.getElementById("tag-filters"),
  resultCount: document.getElementById("result-count"),
  promptList: document.getElementById("prompt-list"),
  emptyDetail: document.getElementById("empty-detail"),
  detail: document.getElementById("detail"),
  detailCategory: document.getElementById("detail-category"),
  detailTitle: document.getElementById("detail-title"),
  detailDescription: document.getElementById("detail-description"),
  detailTags: document.getElementById("detail-tags"),
  variableFields: document.getElementById("variable-fields"),
  noVariables: document.getElementById("no-variables"),
  preview: document.getElementById("preview"),
  fillStatus: document.getElementById("fill-status"),
  copyBtn: document.getElementById("copy-btn"),
  copyStatus: document.getElementById("copy-status"),
  resetVars: document.getElementById("reset-vars"),
  clearFilters: document.getElementById("clear-filters"),
  themeToggle: document.getElementById("theme-toggle"),
  exportBtn: document.getElementById("export-btn"),
  importInput: document.getElementById("import-input"),
  addBtn: document.getElementById("add-btn"),
  addDialog: document.getElementById("add-dialog"),
  addForm: document.getElementById("add-form"),
  addError: document.getElementById("add-error"),
  deleteCustom: document.getElementById("delete-custom"),
  toast: document.getElementById("toast"),
};

const state = {
  seed: [],
  custom: loadCustom(),
  selectedId: null,
  query: "",
  category: "All",
  tags: [],
  values: {},
};

function loadCustom() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return importVault(JSON.parse(raw)).map((prompt) => ({ ...prompt, custom: true }));
  } catch {
    return [];
  }
}

function saveCustom() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, prompts: state.custom })
  );
}

function allPrompts() {
  return mergeVaults(state.seed, state.custom);
}

function selectedPrompt() {
  return allPrompts().find((prompt) => prompt.id === state.selectedId) || null;
}

function visiblePrompts() {
  return searchPrompts(allPrompts(), {
    query: state.query,
    category: state.category,
    tags: state.tags,
  });
}

function showToast(message) {
  els.toast.hidden = false;
  els.toast.textContent = message;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2200);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  els.themeToggle.setAttribute("aria-pressed", String(dark));
  els.themeToggle.textContent = dark ? "Light mode" : "Dark mode";
  localStorage.setItem(THEME_KEY, theme);
}

function initTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  const preferred = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  applyTheme(stored || preferred);
}

function renderFilters() {
  const prompts = allPrompts();
  const categories = ["All", ...collectCategories(prompts)];
  els.categoryFilters.replaceChildren(
    ...categories.map((category) =>
      chip(category, state.category === category, () => {
        state.category = category;
        render();
      })
    )
  );

  const tags = collectTags(prompts);
  els.tagFilters.replaceChildren(
    ...tags.map((tag) =>
      chip(tag, state.tags.includes(tag), () => {
        state.tags = state.tags.includes(tag)
          ? state.tags.filter((item) => item !== tag)
          : [...state.tags, tag];
        render();
      })
    )
  );
}

function chip(label, pressed, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "chip";
  button.textContent = label;
  button.setAttribute("aria-pressed", String(pressed));
  button.addEventListener("click", onClick);
  return button;
}

function renderList() {
  const prompts = visiblePrompts();
  els.resultCount.textContent = `${prompts.length} prompt${prompts.length === 1 ? "" : "s"} shown`;

  if (prompts.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = "No prompts match this search. Clear filters or add a custom prompt.";
    els.promptList.replaceChildren(empty);
    return;
  }

  els.promptList.replaceChildren(
    ...prompts.map((prompt) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "prompt-card";
      card.setAttribute("aria-current", String(prompt.id === state.selectedId));
      card.innerHTML = `
        <div class="meta">
          <span>${escapeHtml(prompt.category)}</span>
          <span>${prompt.custom ? "Custom" : `${extractVariables(prompt.body).length} vars`}</span>
        </div>
        <h3>${escapeHtml(prompt.title)}</h3>
        <p>${escapeHtml(prompt.description)}</p>
      `;
      card.addEventListener("click", () => selectPrompt(prompt.id));
      return card;
    })
  );
}

function selectPrompt(id) {
  state.selectedId = id;
  state.values = {};
  els.copyStatus.textContent = "";
  els.copyBtn.classList.remove("copied");
  els.copyBtn.textContent = "Copy Ready Prompt";
  render();
  if (window.matchMedia("(max-width: 900px)").matches) {
    els.detail.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function renderDetail() {
  const prompt = selectedPrompt();
  if (!prompt) {
    els.emptyDetail.hidden = false;
    els.detail.hidden = true;
    return;
  }

  els.emptyDetail.hidden = true;
  els.detail.hidden = false;
  els.detailCategory.textContent = prompt.custom ? `${prompt.category} · Custom` : prompt.category;
  els.detailTitle.textContent = prompt.title;
  els.detailDescription.textContent = prompt.description;
  els.deleteCustom.hidden = !prompt.custom;
  els.detailTags.replaceChildren(
    ...prompt.tags.map((tag) => {
      const span = document.createElement("span");
      span.className = "chip static";
      span.textContent = tag;
      return span;
    })
  );

  const variables = extractVariables(prompt.body);
  els.noVariables.hidden = variables.length > 0;
  els.variableFields.replaceChildren(
    ...variables.map((name) => {
      const label = document.createElement("label");
      const long = /notes|query|body|draft|steps|issues|bullets|message/i.test(name);
      if (long) label.classList.add("wide");
      label.textContent = humanizeVariable(name);
      const field = document.createElement(long ? "textarea" : "input");
      if (long) field.rows = 4;
      else field.type = "text";
      field.name = name;
      field.value = state.values[name] || "";
      field.placeholder = `{{${name}}}`;
      field.addEventListener("input", () => {
        state.values[name] = field.value;
        renderPreview();
      });
      label.append(field);
      return label;
    })
  );

  renderPreview();
}

function renderPreview() {
  const prompt = selectedPrompt();
  if (!prompt) return;
  const filled = fillState(prompt.body, state.values);
  els.preview.textContent = filled.preview;
  if (filled.variables.length === 0) {
    els.fillStatus.textContent = "Ready to copy";
    els.fillStatus.classList.add("ready");
  } else if (filled.complete) {
    els.fillStatus.textContent = "All variables filled";
    els.fillStatus.classList.add("ready");
  } else {
    const remaining = filled.variables.filter((name) => !filled.values[name]).length;
    els.fillStatus.textContent = `${remaining} variable${remaining === 1 ? "" : "s"} left`;
    els.fillStatus.classList.remove("ready");
  }
}

function syncSelectionToVisible() {
  const prompts = visiblePrompts();
  if (prompts.length === 0) {
    state.selectedId = null;
    state.values = {};
    return;
  }
  if (!prompts.some((prompt) => prompt.id === state.selectedId)) {
    state.selectedId = prompts[0].id;
    state.values = {};
  }
}

function render() {
  renderFilters();
  syncSelectionToVisible();
  renderList();
  renderDetail();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function copyReadyPrompt() {
  const prompt = selectedPrompt();
  if (!prompt) return;
  const text = fillState(prompt.body, state.values).preview;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  els.copyBtn.classList.add("copied");
  els.copyBtn.textContent = "Copied";
  els.copyStatus.textContent = "Ready prompt copied to the clipboard.";
  setTimeout(() => {
    els.copyBtn.classList.remove("copied");
    els.copyBtn.textContent = "Copy Ready Prompt";
  }, 1800);
}

function downloadExport() {
  const json = exportVault(allPrompts());
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "prompt-ops-vault.json";
  link.click();
  URL.revokeObjectURL(url);
  showToast("Vault exported");
}

async function onImport(file) {
  const text = await file.text();
  const imported = importVault(text);
  const seedIds = new Set(state.seed.map((prompt) => prompt.id));
  const customIds = new Set(state.custom.map((prompt) => prompt.id));
  let added = 0;
  for (const prompt of imported) {
    if (seedIds.has(prompt.id) || customIds.has(prompt.id)) continue;
    state.custom.push({ ...prompt, custom: true });
    customIds.add(prompt.id);
    added += 1;
  }
  saveCustom();
  render();
  showToast(added ? `Imported ${added} prompt${added === 1 ? "" : "s"}` : "No new prompts to import");
}

function onAddSubmit(event) {
  const submitter = event.submitter;
  if (!submitter || submitter.value === "cancel") return;
  event.preventDefault();
  els.addError.hidden = true;

  const form = new FormData(els.addForm);
  const title = String(form.get("title") || "").trim();
  const category = String(form.get("category") || "").trim();
  const tags = String(form.get("tags") || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  const description = String(form.get("description") || "").trim();
  const body = String(form.get("body") || "").trim();
  const existing = new Set(allPrompts().map((prompt) => prompt.id));
  const prompt = {
    id: uniqueId(title, existing),
    title,
    category,
    tags,
    audience: [],
    description,
    body,
    custom: true,
  };
  const errors = validatePrompt(prompt);
  if (errors.length) {
    els.addError.hidden = false;
    els.addError.textContent = errors[0];
    return;
  }
  state.custom.push(prompt);
  saveCustom();
  els.addForm.reset();
  els.addDialog.close();
  selectPrompt(prompt.id);
  showToast("Custom prompt saved");
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    render();
  });

  els.clearFilters.addEventListener("click", () => {
    state.query = "";
    state.category = "All";
    state.tags = [];
    els.search.value = "";
    render();
  });

  els.resetVars.addEventListener("click", () => {
    state.values = {};
    renderDetail();
  });

  els.copyBtn.addEventListener("click", copyReadyPrompt);

  els.themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  els.exportBtn.addEventListener("click", downloadExport);

  els.importInput.addEventListener("change", async () => {
    const file = els.importInput.files && els.importInput.files[0];
    els.importInput.value = "";
    if (!file) return;
    try {
      await onImport(file);
    } catch (err) {
      showToast(err.message || "Import failed");
    }
  });

  els.addBtn.addEventListener("click", () => {
    els.addError.hidden = true;
    els.addDialog.showModal();
  });

  els.addForm.addEventListener("submit", onAddSubmit);

  els.deleteCustom.addEventListener("click", () => {
    const prompt = selectedPrompt();
    if (!prompt || !prompt.custom) return;
    state.custom = state.custom.filter((item) => item.id !== prompt.id);
    saveCustom();
    state.selectedId = null;
    render();
    showToast("Custom prompt deleted");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== els.search && !event.metaKey && !event.ctrlKey) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA") {
        event.preventDefault();
        els.search.focus();
      }
    }
  });
}

async function boot() {
  initTheme();
  bindEvents();
  const response = await fetch("/prompts/prompts.json");
  if (!response.ok) {
    els.promptList.textContent = "Could not load prompts/prompts.json";
    return;
  }
  const data = await response.json();
  state.seed = data.prompts;
  if (state.seed[0]) state.selectedId = state.seed[0].id;
  render();
}

boot();
