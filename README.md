# Prompt Ops Vault

Searchable daily AI prompt and SOP template library with one-click variable filling and copy.

Prompt Ops Vault is a zero-dependency, local-first web app. Seed prompts live in version-controlled JSON so anyone can add or edit templates with a GitHub commit. The browser UI fills `{{variables}}`, previews the ready prompt, and copies it in one click.

![CI](https://github.com/aguirre546/prompt-ops-vault/actions/workflows/ci.yml/badge.svg)

## Features

- Instant search plus category and tag filters
- Automatic `{{variable}}` detection with live inputs and real-time preview
- One-click **Copy Ready Prompt** with visual confirmation
- Custom prompts stored in `localStorage`
- Export and import the vault as JSON
- Light and dark mode
- Unit tests using Node's built-in test runner

## Quick start

Requires Node.js 18 or newer. There are no npm dependencies to install.

```bash
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

```bash
npm test
```

## Using the vault

1. Search or filter the library.
2. Select a prompt.
3. Fill the detected variables. The preview updates as you type.
4. Click **Copy Ready Prompt** and paste it into your AI tool of choice.

Custom prompts stay in the current browser. Use **Export** to download the combined vault, and **Import** to bring custom prompts back later or onto another machine.

## Contribute a prompt

Seed prompts live in [`prompts/prompts.json`](prompts/prompts.json).

1. Copy an existing prompt object.
2. Give it a unique kebab-case `id`.
3. Set `title`, `category`, `tags`, `description`, and `body`.
4. Put fill-in fields in the body as `{{variable_name}}`. Use letters, numbers, and underscores only.
5. Run `npm test` to confirm schema integrity.
6. Open a pull request.

Required fields:

| Field | Notes |
| --- | --- |
| `id` | Unique kebab-case identifier |
| `title` | Short name shown in the library |
| `category` | Used by the category filter |
| `tags` | Non-empty array of strings |
| `description` | One-sentence summary |
| `body` | Full prompt text with `{{variables}}` |

Optional: `audience` (`operations`, `founders`, `students`, `creators`).

See [`prompts/README.md`](prompts/README.md) for the file-level notes.

## Project layout

```
prompts/prompts.json   Seed library
src/vault.js           Schema, variables, search, export
public/                Web UI
server.js              Zero-dependency static server
tests/vault.test.js    node:test coverage
```

## License

MIT
