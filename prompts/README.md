# Prompt files

`prompts.json` is the version-controlled source of truth for the seed library.

Each prompt object needs:

- `id` — unique kebab-case identifier
- `title`
- `category`
- `tags` — non-empty array of lowercase strings
- `description`
- `body` — prompt text; use `{{variable_name}}` placeholders

Optional:

- `audience` — e.g. `operations`, `founders`, `students`, `creators`

Add or edit prompts in this file and commit the change. The web UI loads this file on startup. Browser-only custom prompts live in `localStorage` and can be exported as JSON.
