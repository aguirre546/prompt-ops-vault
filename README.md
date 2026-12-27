# Prompt Ops Vault

Searchable daily AI prompt and SOP template library with one-click `{{variable}}` filling and copy.

Prompt Ops Vault is a zero-dependency, local-first web app. Seed prompts live in version-controlled JSON so you can add or edit templates with a normal GitHub commit. Custom prompts stay in the browser, and the whole vault can be exported or imported as JSON.

![CI](https://github.com/aguirre546/prompt-ops-vault/actions/workflows/ci.yml/badge.svg)

## Features

- Instant search plus category and tag filters
- Automatic detection of `{{variable}}` placeholders with live input fields and preview
- One-click **Copy Ready Prompt** with visual confirmation
- Custom prompts saved in `localStorage`
- Export and import the vault as JSON
- Light and dark mode
- Unit tests with Node's built-in test runner

## Quick start

Requires Node.js 18 or newer. There are no npm dependencies to install.

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm test
```

## How to use the vault

1. Search or filter the library by category and tag.
2. Open a prompt. Every `{{variable}}` in the template becomes a field.
3. Fill the fields and watch the live preview update.
4. Click **Copy Ready Prompt** and paste the result into your AI tool of choice.
5. Use **Add prompt** for personal templates. They persist in this browser.
6. Use **Export JSON** / **Import JSON** to back up or share a vault.

Press `/` to focus search.

## Contribute a prompt

Seed prompts live in [`prompts/prompts.json`](prompts/prompts.json). To add one:

1. Copy an existing prompt object.
2. Give it a unique kebab-case `id`.
3. Fill in `title`, `category`, `tags`, `description`, and `body`.
4. Mark fill-in blanks as `{{variable_name}}` using letters, numbers, and underscores.
5. Run `npm test` to confirm schema integrity.
6. Open a pull request.

Required prompt shape:

```json
{
  "id": "weekly-kpi-narrative",
  "title": "Weekly KPI narrative for operators",
  "category": "Operations",
  "tags": ["kpi", "metrics"],
  "audience": ["analysts", "founders"],
  "description": "Turn a KPI dump into a weekly narrative.",
  "body": "Write a narrative for {{team_name}} covering {{kpi_notes}}."
}
```

Keep prompts practical and high-signal. Prefer honest constraints: tell the model not to invent metrics, owners, or facts.

## Project layout

```
prompts/prompts.json   Seed library (edit via Git)
lib/vault.js           Shared search, schema, and variable helpers
public/                Static UI
server.js              Zero-dependency Node static server
test/                  node:test suite
```

## License

MIT
