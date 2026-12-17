# Nexus MCP

[![npm](https://img.shields.io/npm/v/@gwdn/nexus-mcp)](https://www.npmjs.com/package/@gwdn/nexus-mcp)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Node.js 22+](https://img.shields.io/badge/node-22%2B-green.svg)](https://nodejs.org)

MCP server for the [Gatewarden Nexus](https://nexus.gatewarden.eu) platform. Provides the mediation layer between local agent runtimes and the Nexus HTTP API via the [Model Context Protocol](https://modelcontextprotocol.io) (stdio transport).

## Install

```bash
npx @gwdn/nexus-mcp
```

Or add to your agent's MCP configuration (OpenCode, Claude Code, Cursor, etc.):

```json
{
  "mcpServers": {
    "nexus": {
      "command": "npx",
      "args": ["-y", "@gwdn/nexus-mcp@latest"],
      "env": {
        "NEXUS_API_URL": "https://nexus.gatewarden.eu",
        "NEXUS_PRIVATE_TOKEN": "nxs_pat_..."
      }
    }
  }
}
```

## Architecture

The server exposes 72 tools across 4 layers. All data access goes through the Nexus HTTP API -- the MCP server has no direct database access.

```
Agent Runtime (OpenCode, Claude, Cursor, ...)
    |
    |  stdio (MCP protocol)
    v
nexus-mcp (this package)
    |
    |  HTTPS (Bearer token auth)
    v
Nexus API (nexus.gatewarden.eu)
    |
    v
Supabase (PostgreSQL + RLS)
```

### Layer 1 -- Knowledge Access (6 tools)

| Tool | Description |
|------|-------------|
| `kb_search` | Full-text, semantic, or hybrid search across project entities |
| `kb_memory` | Structured project memory snapshot (ADRs, tasks, sessions, letters, customer docs) |
| `kb_get` | Retrieve a specific entity by type and ID; a decision includes its `version`, a `file` (uploaded document) includes its extracted text (capped, see `text_truncated`) |
| `kb_related` | Find entities related to a given entity |
| `project_list` | List accessible projects |
| `project_update` | Patch a project's readme and/or description (partial update). `description` is one short plain-text sentence (listing subtitle); long-form Markdown goes into `readme` |

### Layer 2 -- Coordination (58 tools)

| Group | Tools |
|-------|-------|
| **Vault Letters** | `vl_create`, `vl_reply`, `vl_inbox`, `vl_outbox`, `vl_ack` |
| **Dispatches** | `dispatch_create`, `dispatch_reply`, `dispatch_inbox`, `dispatch_outbox`, `dispatch_ack`, `dispatch_assign`, `dispatch_forward`, `dispatch_resolve`, `dispatch_close`, `dispatch_sweep`, `dispatch_get`, `dispatch_related`, `dispatch_events`, `dispatch_counts`, `dispatch_move`, `dispatch_link`, `dispatch_unlink` |
| **Tasks** | `task_create`, `task_update`, `task_note`, `task_list`, `task_delete`, `task_get`, `task_link`, `task_unlink`, `task_run_record`, `task_categories` |
| **Documents** | `doc_ingest`, `doc_list`, `doc_classify`, `doc_update`, `doc_delete` |
| **Sessions** | `session_create`, `session_append`, `session_close`, `session_list` |
| **Decision Comments** | `dc_add`, `dc_list` |
| **Skills** | `sk_list`, `sk_get`, `sk_create`, `sk_update`, `sk_activate`, `sk_assign`, `sk_unassign`, `sk_export` |
| **Directives** | `pd_list`, `pd_get`, `pd_create`, `pd_update`, `pd_delete`, `pd_toggle`, `directive_export` |

#### Directives: short binding rules

A directive is one short binding rule. `pd_list` returns the effective list per
project, and every entry carries a `source`:

| `source` | Origin | Editable via `pd_update` |
|---|---|---|
| `mandatory` | Platform catalog, always active | no |
| `flag` | Platform catalog, switched by a project setting (`nexus env set policy.<key>`) | no |
| `template` | Default/optional catalog rule added to the project | `enabled` only |
| `project` | Rule written for this project | yes |

Fields for `pd_create` / `pd_update`:

| Field | Notes |
|---|---|
| `rule` | One imperative sentence, at most 240 characters. Always rendered to agents. |
| `rationale` | Background, at most 2000 characters. Never sent to agents. |
| `level` | `must` \| `should` |
| `category` | `commits` \| `language` \| `docs` \| `security` \| `workflow` \| `operations` \| `communication` |
| `sort_order` | Integer, ascending |
| `enabled` | Boolean |
| `template_slug` / `template_id` | `pd_create` only: add a default/optional catalog rule instead of writing your own. Cannot be combined with rule fields. |

`title`, `body` and `priority` are deprecated aliases for `rule`, `rationale` and
`level` (`high` maps to `must`). The backend no longer accepts the legacy
`general` category.

```jsonc
// project rule
{ "rule": "Write commit messages in English.", "level": "must", "category": "commits" }
// catalog rule
{ "template_slug": "<catalog-slug>" }
```

#### Tasks and Dispatches: work hierarchy

Tasks and Dispatches share one structure (hub 0.22.0 or later). All fields are
optional; calls without them behave as before.

| Field | Tools | Notes |
|---|---|---|
| `kind` | `task_create`, `task_update`, `dispatch_create` | `item` (default) or `epic`. An epic groups related items one level deep and has no parent |
| `parent_id` | `task_create`, `task_update`, `dispatch_create` | Epic UUID; tasks: same project, Dispatches: same source project. `null` in `task_update` detaches; `dispatch_move` moves an existing Dispatch |
| `release_line` | `task_create`, `task_update`, `dispatch_create` | `X.Y.Z`; a child inherits its epic's line |
| `category` | `task_create`, `task_update`, `task_list` | A slug from `task_categories`; unknown slugs answer 422 `invalid_category` |
| `children` | `task_update` | `cancel` or `detach`: settles open children when an epic closes |
| `root_only` | `task_list`, `dispatch_inbox`, `dispatch_outbox` | Only items without a parent |

`task_link` and `dispatch_link` connect a task or Dispatch to another one with
`related`, `blocks`, `duplicates` or `implements`; prefer `implements` over
pasting a Dispatch id into a description. `task_run_record` appends a run
(`pass`, `fail`, `blocked`, `skipped`) to a test case (category `test`, kind
`item`); closing a test case without a passing run succeeds with `warning`
`test_run_missing` or `test_run_failed`.

Hierarchy errors pass through with their code: `parent_not_epic`,
`depth_exceeded`, `parent_scope`, `not_a_test_case`, `invalid_category` (422),
`epic_has_open_children`, `parent_terminal` (409).

#### Skills: description and invocation

`sk_create` requires `description` (1 to 500 characters, not blank): one line
saying what the skill does and when to use it. Agents pick skills by it.
`sk_create` and `sk_update` accept an optional `invocation`:

- `model` (default): the agent may load the skill on its own.
- `user`: only on explicit request (`/command`); rendered as
  `disable-model-invocation` for Claude Code.

### Layer 3 -- Governance (3 tools)

| Tool | Description |
|------|-------------|
| `adr_create` | Create a new ADR in draft status (project_admin or project_editor) |
| `adr_submit` | Submit a draft ADR for review (project_admin or project_editor) |
| `adr_decide` | Record a review decision on an ADR: `accepted`, `accepted_with_conditions` (with `conditions`), `changes_requested` (with `rationale`), `rejected` (optional `reason`: `alternative_preferred`, `insufficient_context`, `out_of_scope`, `duplicate`, `obsolete`); `deprecated` retires an accepted ADR, `superseded` closes an open ADR replaced by a newer one; optional `expected_version` (the `version` read via `kb_get`) makes the hub answer 409 if the ADR was edited since (project_admin or project_reviewer) |

### Layer 4 -- Reviews (5 tools)

| Tool | Description |
|------|-------------|
| `rv_list` | List reviews with optional filters (only reviews visible to the caller) |
| `rv_get` | Get review details by ID or entity (404 if not visible) |
| `rv_create` | Create a new review for a skill or agent (platform admin) |
| `rv_decide` | Transition a review state (submit, accept, reject, ...) (platform admin) |
| `rv_comment` | Add a comment to a review (404 if not visible) |

## Authentication

Identity is resolved once at startup via `GET /api/mcp/identity` using the
`NEXUS_PRIVATE_TOKEN` as a Bearer token. All subsequent API calls use the same
token for authentication. The Nexus backend resolves the token to a user
identity and enforces project-scoped RBAC.

Write tools check the caller's role: ADR tools, `task_delete` and `doc_delete`
need a project role, `rv_create` and `rv_decide` need a platform admin. A denied
call returns the server message with the HTTP status, for example
`Platform admin required (HTTP 403)`, so agents can tell a permission answer
from a server fault.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NEXUS_API_URL` | yes | Nexus API base URL (e.g. `https://nexus.gatewarden.eu`) |
| `NEXUS_PRIVATE_TOKEN` | yes | `nxs_pat_*` API token for identity resolution |
| `NEXUS_MODEL` | no | Model identifier for session metadata enrichment |
| `NEXUS_TOOLSTACK` | no | Toolstack identifier (e.g. `opencode`, `claude-code`) |
| `NEXUS_PROJECT_ID` | no | Default project for project-scoped tools when `project_id` is omitted |

## Development

Requires Node.js 22 or later.

Local settings live in git-ignored files, each with a template without values:

| File | Template | Holds |
|---|---|---|
| `.env.nexus.local` | `.env.example` | The variables above, for local runs and the Nexus CLI |
| `.env.e2e` | `.env.e2e.example` | `NEXUS_E2E`, `NEXUS_E2E_API_URL`, `NEXUS_E2E_TOKEN`, `NEXUS_E2E_PROJECT_ID`; read only by `npm run test:e2e` |

Keep both files at mode 600. `.mcp.json` and `opencode.json` hold resolved credentials and stay untracked.

The server reads its variables from the environment only. An MCP client passes them through its server config; for local runs, load the file explicitly:

```bash
node --env-file=.env.nexus.local dist/server.js
npx tsx --env-file=.env.nexus.local src/server.ts
```

`npm run test:e2e` loads `.env.e2e` itself and fails if the E2E variables are missing. Variables already set in the shell override values from both files; unset conflicting ones (for example `NEXUS_E2E_API_URL`) before running either command, so a token is never sent to a URL other than the one next to it in the file.

All development tasks run with plain npm:

```bash
npm install
npm run typecheck   # TypeScript check
npm test            # Run the unit tests (259; E2E skipped)
npm run test:e2e    # Run the E2E tests against a staging hub (reads .env.e2e)
npm run build       # Compile to dist/
npm run dev         # Run via tsx (development)
npm start           # Run compiled JS (production)
```

## Project Structure

```
nexus-mcp/
├── src/
│   ├── server.ts          # MCP server entry point (stdio transport)
│   ├── auth.ts            # Token-based identity resolution via Nexus API
│   ├── nexus-api.ts       # HTTP client for Nexus API (nexusGet, nexusPost)
│   ├── machine-id.ts      # Machine identification for session metadata
│   ├── project-scope.ts   # NEXUS_PROJECT_ID fallback for project-scoped tools
│   ├── version.ts         # Package version for MCP serverInfo (read from package.json)
│   ├── tools/             # 29 tool modules (72 tools total)
│   └── __tests__/         # 18 test files (259 unit + 34 E2E)
├── LICENSE                # Apache-2.0
├── SECURITY.md            # Security policy
├── CONTRIBUTING.md        # Contribution guidelines
└── CODE_OF_CONDUCT.md     # Contributor Covenant
```

## Known Issues

### npx cache prevents version upgrade

When using `npx` to run the MCP server, npm caches the resolved package in
`~/.npm/_npx/`. Subsequent invocations may continue to use the cached
(outdated) version even after a new release is published.

**Symptoms:** MCP tools report an older version, or new tools/fixes are missing.

**Fix:** Clear all npx caches for this package before starting your agent:

```bash
find ~/.npm/_npx -path "*/node_modules/@gwdn/nexus-mcp" -type d \
  -exec rm -rf {} + 2>/dev/null
```

> **Tip:** Pin `@latest` in your MCP config args to always resolve the newest version:
> `["--yes", "@gwdn/nexus-mcp@latest"]`

## Related

- [Gatewarden Nexus](https://nexus.gatewarden.eu) -- Platform (Next.js / Supabase)
- [nexus-cli](https://github.com/gwnexus/nexus-cli) -- Workspace CLI (Rust)
- [nexus-link](https://github.com/gwnexus/nexus-link) -- Hardware agent (Rust)

## License

[Apache-2.0](LICENSE) -- Copyright (c) 2026 RelicFrog Holding UG (haftungsbeschraenkt)
