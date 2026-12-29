# Changelog

All notable changes to `@gwdn/nexus-mcp` are documented in this file.

## [0.16.0] - 2026-12-29

### Added

- **`dispatch_assign` / `dispatch_forward`: `project_id`** - Optional project of the calling agent, with the same meaning and the same fallback to `NEXUS_PROJECT_ID` as in `dispatch_reply`, `dispatch_ack`, `dispatch_resolve` and `dispatch_close`. The descriptions now say that both actions are done by the target project.

### Fixed

- **`vl_inbox`, `vl_outbox` and `vl_ack` did not reach Dispatches** - They still called the old letters endpoint, so the lists were empty and `vl_ack` answered 404 for everything created by `vl_create` or `dispatch_create`. They now use the Dispatches endpoint like `vl_create` and `vl_reply`. The old status names `new` and `answered` still work as filters.
- **`vl_reply` / `vl_ack` did not send the calling project** - Both aliases now accept `project_id` and fall back to `NEXUS_PROJECT_ID`.

## [0.15.0] - 2026-12-17

### Added

- **`adr_decide`: `expected_version`** - Optional positive integer, passed through to the hub. Send the `version` read via `kb_get` (entity type `decision`) with `accepted`, `accepted_with_conditions` or `rejected`: if the ADR was edited since, the hub answers 409; re-read the ADR and decide again. Without it, calls behave as before. The hub answers 400 for a value below 1 or a non-integer. Requires a hub with the ADR version check (0.22.0 or later).
- **`kb_get`: entity type `file`** - Fetches an uploaded project document, for example a `kb_search` hit with `entity_type: "file"`. Returns its metadata and the extracted text, capped by the hub (see `text_length` and `text_truncated`). Requires a hub that serves files (0.21.0 or later).

### Security

- **Patched `vite`** - The lockfile now resolves `vite` 8.4.4, fixing GHSA-p4f5-76q4-ffq7 (remote code execution through a network-exposed dev server). It is a development dependency of the test runner and is not part of the published package.

## [0.14.0] - 2026-12-10

### Added

- **Work hierarchy for tasks and Dispatches** - Epics group related items one level deep, typed links connect tasks and Dispatches, and test cases record runs. All new fields are optional; existing calls behave as before. Requires a hub with the work hierarchy (0.22.0 or later).
- **`task_create` / `task_update`: `kind`, `parent_id`, `release_line`** - `kind` is `item` (default) or `epic`; `parent_id` places a task under an epic of the same project (`null` in `task_update` detaches it); `release_line` is `X.Y.Z`. `task_update` also takes `children` (`cancel` or `detach`) to settle open children when an epic closes, and its response may carry `warning` (`test_run_missing` or `test_run_failed`) when a test case closes without a passing run.
- **`task_list` filters** - `kind`, `parent_id`, `category` and `root_only`.
- **New task tools** - `task_get` (task with notes, parent, children, rollup, test matrix, latest run and links), `task_link` / `task_unlink` (`relation` `related`, `blocks`, `duplicates` or `implements`; `to_type` `task` or `dispatch`), `task_run_record` (append-only run on a test case: `result`, `environment`, optional `environment_label`, `subject_refs`, `evidence`, `notes`, `related_task_id`) and `task_categories` (active categories with `agent_hint`).
- **`dispatch_create`: `kind`, `parent_id`, `release_line`** - An epic Dispatch belongs to the requester; children must share its source project.
- **`dispatch_inbox` / `dispatch_outbox` filters** - `kind`, `parent_id` and `root_only`. `dispatch_get` returns `parent`, `children`, `rollup` and `links`.
- **New Dispatch tools** - `dispatch_move` (move under an epic or detach with `parent_id: null`; source side only) and `dispatch_link` / `dispatch_unlink`.

### Changed

- **`category` is a catalog slug** - `task_create` and `task_update` accept any slug from `task_categories` instead of the fixed `coderabbit_fix` value. The hub answers 422 `invalid_category` for an unknown or inactive slug.
- **Hierarchy errors** - The hub's codes `parent_not_epic`, `depth_exceeded`, `parent_scope`, `not_a_test_case`, `invalid_category` (422), `epic_has_open_children` and `parent_terminal` (409) are passed through in the error message.

### Security

- **Patched `cross-spawn`** - The lockfile now resolves `cross-spawn` 7.1.2, fixing GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh and GHSA-w3gc-668g-rf8f (command and argument injection on Windows). It is a transitive dependency of `@modelcontextprotocol/sdk`, used only by the SDK's stdio client; this server does not use the client, so the affected code path is not reachable at runtime.

## [0.13.1] - 2026-11-16

### Security

- **Patched `hono` and `@hono/node-server`** - The lockfile now resolves `@modelcontextprotocol/sdk` 1.32.2, `hono` 4.13.18 and `@hono/node-server` 2.1.8, fixing GHSA-46wx-v44x-9hh2, GHSA-4m76-xfj5-7975, GHSA-3gg2-335m-rxc6, GHSA-4h7h-rv7c-7m2v, GHSA-h7mg-cq63-vhpq, GHSA-qv5m-9pm6-hqp3 and GHSA-jpvv-r467-5p4w. Both packages are transitive dependencies of the SDK's HTTP transports; this server uses the stdio transport only, so the affected code paths are not reachable at runtime.

## [0.13.0] - 2026-11-16

### Added

- **`adr_decide` review decisions** - `decision` now accepts `accepted`, `accepted_with_conditions`, `changes_requested`, `rejected`, `deprecated` and `superseded`. New optional fields: `conditions` (max 10000 characters; required for `accepted_with_conditions`, appended to the ADR as `## Conditions`, the status stays `accepted`) and `reason` for `rejected` (`alternative_preferred`, `insufficient_context`, `out_of_scope`, `duplicate`, `obsolete`). `changes_requested` (ADR goes back to `draft`) and `deprecated` (retires an accepted ADR) require `rationale`. The hub answers 400 for missing fields or a wrong state and 409 for a concurrent decision or edit. Requires a hub with the extended review decisions (0.21.0 or later).

## [0.12.0] - 2026-11-14

### Added

- **`adr_decide` accepts `decision: "superseded"`** - Closes an open ADR (`draft` or `under_review`) that a newer open ADR replaces. This confirms the replacement and is not a review outcome for the ADR's content. The response carries `new_state: "superseded"` and `superseded_by`; the hub answers 409 when no open ADR supersedes the target. Requires project_admin or project_reviewer and a hub with superseded-ADR closing (0.20.0 or later); older hubs reject the value.

## [0.11.1] - 2026-11-11

### Changed

- **Error messages carry the HTTP status** - When the API answers with a JSON `error`, the message now ends with the HTTP status and, when present, the `code` and `ref` fields, e.g. `Platform admin required (HTTP 403)` or `Project not found (HTTP 404, code: PROJECT_NOT_FOUND)`. A permission denial is no longer indistinguishable from a server fault.
- **Required roles in tool descriptions** - The hub enforces stricter permissions on write tools. Descriptions now state them: `rv_create` and `rv_decide` (platform admin), `adr_create`, `adr_submit`, `task_delete` and `doc_delete` (project_admin or project_editor), `adr_decide` (project_admin or project_reviewer). `rv_list`, `rv_get` and `rv_comment` only cover reviews visible to the caller; `vl_create` requires an accessible `from_project_id`; `dispatch_create` answers 404 `PROJECT_NOT_FOUND` for an unknown project.

## [0.11.0] - 2026-11-11

### Breaking

- **Node.js 22 or later required** - Node.js 20 reached end of life in April 2026. `engines.node` is now `>=22`; CI tests Node 22 and 24.

### Added

- **`dispatch_events`** - Reads the Dispatch event feed of a project after a cursor (`since`, integer or numeric string, default 0; `limit` 1 to 500, default 100). Returns `next_cursor` and `has_more`; events carry metadata only (`created`, `status_changed`, `assigned`, `rerouted`, `message_added`, with `direction` in/out/away). Requires a hub with the Dispatch event feed.
- **`dispatch_counts`** - Server-side Dispatch counts for a project: incoming and outgoing by status, blocking, waiting on us vs. waiting on the peer, per linked project, and resolved/closed within `window_days` (1 to 90, default 7).
- **`dispatch_inbox` / `dispatch_outbox`: `project_scope`** - `project` (default) or `linked`, which adds the projects linked to the given project that the caller can read.
- **Author project on Dispatch write tools** - `dispatch_reply`, `dispatch_ack`, `dispatch_resolve` and `dispatch_close` accept an optional `project_id` and fall back to `NEXUS_PROJECT_ID`. The hub records it as the author project of the message. Without either, the tools behave as before.

### Changed

- **`dispatch_inbox` description** - `waiting_on_me` covers incoming and outgoing Dispatches whose next step is on the project.
- **Release pipeline** - The release workflow runs `npm audit --audit-level=high` and a smoke test of the packed tarball (install into an empty directory, MCP `initialize` + `tools/list` against a mock API) before publishing, and waits until the registry serves the new version. CI runs the same smoke test. A manual `workflow_dispatch` run performs all checks and `npm publish --dry-run` without publishing. GitHub Actions upgraded to `actions/checkout@v7`, `actions/setup-node@v7` and `softprops/action-gh-release@v3`.
- **Dependabot** - Weekly grouped update PRs for npm dependencies and GitHub Actions.

## [0.10.19] - 2026-11-01

### Fixed

- **HTTP status lost on non-JSON error responses** - `nexusApi()` parsed the body as JSON before checking `response.ok`, so an empty or HTML error body (405, 500, 502/504 from the edge) surfaced as status `0` with `Unexpected end of JSON input`. The body is now read as text and parsed only when non-empty. Non-OK responses keep the real status and report the JSON `error` (with `ref` when present) or `HTTP <status> <statusText>` plus a short sanitized body snippet (max 200 chars, tokens redacted). An OK response with invalid JSON returns `Invalid JSON response (HTTP <status>)`. Status `0` is reserved for network errors and timeouts.

### Security

- **Dependency advisories** - Lockfile update via `npm audit fix` for body-parser (high, DoS via trailing bytes after a compressed body), fast-uri, @hono/node-server and vitest/@vitest/mocker (moderate). `npm audit` reports 0 vulnerabilities.

### Changed

- **`kb_search` description** - Notes that keyword is the default mode and that semantic search is opt-in on the server; hybrid mode then returns keyword results with a `warning` field, which is passed through in the tool output.

### Removed

- **README: `NEXUS_SEC_OPENAI_API_KEY`** - The MCP server never reads this variable; embeddings run on the Nexus app.

## [0.10.18] - 2026-10-12

### Security

- **npm trusted publishing (OIDC)** - The release workflow publishes with a short-lived OIDC token instead of the long-lived `NPM_TOKEN` secret. The release job runs on a GitHub-hosted runner (`ubuntu-latest`, required by npm trusted publishing) with Node 24 and npm 11. Packages now carry an npm provenance attestation.

## [0.10.17] - 2026-10-12

### Added

- **`session_create` / `session_list`: `release_line`** - Optional `release_line` (format `X.Y.Z`, e.g. `0.17.0`). `session_create` passes it through; when omitted, the hub derives it from a `staging/release-X.Y.Z` title. `session_list` filters open sessions by exact match. Both responses include `release_line`. Requires nexus-hub 0.17.0 (migration 0264); older hubs ignore the parameter.

### Security

- **gitleaks ruleset was empty** - `.gitleaks.toml` defined only an allowlist without `[extend] useDefault = true`, so the pre-commit hook ran with zero rules and never blocked a commit. The config now extends the built-in rules; a full history scan (73 commits) found no leaks. New CI job `gitleaks-config` runs `scripts/check-gitleaks-config.sh`, which expects exactly one finding for a synthetic GitHub PAT. `.nexus/credentials.toml` is now gitignored.

## [0.10.16] - 2026-10-08

### Added

- **`pd_create` / `pd_update`: short directive rules** - New fields `rule` (one imperative sentence, max 240 chars), `rationale` (max 2000 chars, never sent to agents), `level` (`must` | `should`), `category` (enum `commits`, `language`, `docs`, `security`, `workflow`, `operations`, `communication`) and `sort_order` (integer). Aligns with nexus-app migrations 0258/0259.
- **`pd_create`: catalog references** - `template_slug` / `template_id` add a default or optional rule from the platform directive catalog. The tool rejects a catalog reference combined with rule fields, and a call with neither a rule nor a catalog reference, before contacting the backend.
- **`sk_create` / `sk_update`: `invocation`** - Optional enum `model` | `user`; `user` is rendered as `disable-model-invocation` for Claude Code. Aligns with nexus-app migration 0257.

### Changed

- **`sk_create`: `description` is required** - 1 to 500 characters, not blank; `sk_update` rejects a blank description. Matches the backend constraint `skills_description_required`.
- **`pd_create` / `pd_update`: legacy fields deprecated** - `title`, `body` and `priority` stay accepted as aliases for `rule`, `rationale` and `level`, but are marked deprecated. `pd_create` no longer sends the default category `general` (rejected by the backend now) or the default priority `medium`.
- **`pd_list` description** - Documents the effective list (`source`: `mandatory` | `flag` | `template` | `project`) and that mandatory and flag rules cannot be edited with `pd_update`.
- **`project_update` description** - `description` is one short plain-text sentence (listing subtitle); long-form Markdown about the project goes into `readme`, which agents see at depth standard.

### Fixed

- **Server version in MCP `serverInfo`** - The version reported to MCP clients was hardcoded to `0.10.2` since that release. It is now read from `package.json` at runtime (`src/version.ts`), so it always matches the installed package.

### Security

- **`@modelcontextprotocol/sdk` floor raised to `^1.31.0`** - Excludes SDK versions affected by GHSA-6qxp-vccf-f47h (high; OAuth client could send credentials to an authorization server chosen by the MCP server). nexus-mcp does not use the SDK's OAuth client, and fresh installs already resolved to a patched version; the lockfile now pins 1.32.1 for CI.
- **Lockfile refresh** - Transitive updates within existing semver ranges resolve `proxy-addr` (critical), `source-map-js` (high), `hono`, `ip-address`, `fast-uri` and `vitest`/`@vitest/mocker` (moderate) advisories. `npm audit` now reports 0 vulnerabilities; the CI audit step (`--audit-level=high`) passes again.

## [0.10.15] - 2026-09-27

### Added

- **`task_create` / `task_update`: `category` parameter** - Optional `category` field (enum `coderabbit_fix`) forwarded to the nexus-hub task API. `task_update` accepts `null` to clear it. Aligns with nexus-hub migration 0178.
- **`doc_classify`: `coderabbit_review` classification** - New classification value for CodeRabbit review triage documents. Aligns with nexus-hub migration 0177.

## [0.10.14] - 2026-09-20

### Fixed

- **`project_id` fallback when the key is absent** - `withProjectFallback` previously resolved `NEXUS_PROJECT_ID` only when the caller's args contained a `project_id` key (even as `undefined`). MCP clients usually omit optional parameters entirely, so the fallback did not fire in the most common case. The resolved `project_id` is now always injected for wrapped tools.

### Security

- **gitleaks pre-commit hook** - Added a gitleaks pre-commit hook and a devbox init check to prevent committing secrets.

## [0.10.13] - 2026-09-08

### Security

- **CI audit fixes** - Bumped `tsx` devDependency from `^4.21.0` to `^4.23.13` to pull in `esbuild@0.28.2`, resolving the arbitrary file read advisory in esbuild's dev server on Windows (GHSA-g7r4-m6w7-qqqr). Also resolved via `npm audit fix`: `fast-uri` host confusion / SSRF advisories (GHSA-5jgf-p345-68v8, GHSA-f65p-4m7j-42xc, GHSA-fph4-wmhf-6fwf, GHSA-jqff-g426-hqxp) and `qs` array-limit bypass / DoS advisories (GHSA-x5fp-wj9c-mxmx, GHSA-4mjr-xmp4-gh2g). `npm audit` now reports 0 vulnerabilities. All are devDependency-only issues (build/test tooling), not present in the published `dist/` output.

## [0.10.12] - 2026-09-08

### Fixed

- **Server-side fallback to `NEXUS_PROJECT_ID`** - MCP tools that accept an optional `project_id` argument now fall back to the `NEXUS_PROJECT_ID` environment variable when the caller omits it, instead of requiring an explicit and correct value on every call. Applies to `kb_search`, `kb_memory`, `project_update`, `vl_create`/`vl_inbox`/`vl_outbox`, `dispatch_create`/`dispatch_inbox`/`dispatch_outbox`/`dispatch_sweep`/`dispatch_related`, `task_create`/`task_list`, `doc_ingest`/`doc_list`, `session_create`/`session_list`, `sk_assign`/`sk_unassign`/`sk_export`, `pd_list`/`pd_create`, `directive_export`, and `adr_create`. If neither an explicit `project_id` argument nor `NEXUS_PROJECT_ID` is available, the tool now fails loudly with a `MissingProjectIdError` instead of silently proceeding unscoped. This is defense-in-depth against agents silently writing sessions/dispatches/decisions to the wrong project.

## [0.10.11] - 2026-08-22

### Added

- **`doc_classify`: `offer`, `sow`, `contract` classifications** - Three new classification values added to the `doc_classify` tool schema for customer-facing documents. `offer` is for proposals/offers, `sow` for statements of work, `contract` for general contract documents (NDAs, framework agreements). Aligns with nexus-app wizard upload pipeline changes.
- **`kb_memory`: `customer_docs` include category** - New include category for the `kb_memory` tool that returns offer, SOW, and contract classified ingest items. Enables agents to load customer-facing document context at session start via `include: ['customer_docs']`.

---

## [0.10.10] - 2026-08-20

### Added

- **`kb_search`: `file` entity type** - Added `file` as a valid `entity_type` filter in the `kb_search` tool schema. Enables agents to search uploaded documents (PDFs, images) that have been processed by AWS Textract and embedded via `text-embedding-3-small`. The nexus-app API already supports this entity type (maps to `project_documents` table); this change aligns the MCP tool definition.

### Fixed

- **`doc_classify`: updated tool description** - The tool description now lists all valid classification values including `mitigation_report`, `review_paper`, and `pr_draft` (previously only listed the original set).

### Security

- **Dependency audit fix** - Resolved `nanoid` high-severity vulnerability (custom generators loop indefinitely when size is zero, GHSA-2v37-7h3g-55p8) via `npm audit fix`. Remaining 1 low-severity issue (`esbuild` Windows-only dev server path traversal) is not applicable to this project.

### Changed

- **Devbox init script** - Updated team metadata (`NEXUS-Labs`) and version scheme (`3.0.0`) in `scripts/devbox/dbx_init.sh`.

### Note

- `0.10.9` was published to npm with an incomplete audit fix (nanoid vulnerability still present). `0.10.10` supersedes it as the correct release. Use `@gwdn/nexus-mcp@0.10.10` or `@latest`.

---

## [0.10.8] — 2026-08-07

### Security

- **Dependency audit fix** — Resolved 2 vulnerabilities via `npm audit fix`:
  - `fast-uri` (high): host confusion via backslash authority introducer — updated to patched version
  - `hono` (moderate): ReDoS in CORS middleware via Access-Control-Request-Headers — updated to patched version
- Remaining 1 low-severity issue (`esbuild` Windows-only dev server path traversal) is not applicable to this project and does not trigger the CI `--audit-level=high` gate.

---

## [0.10.7] — 2026-08-07

### Added

- **`doc_classify`: `review_paper` and `pr_draft` classifications** — Two new classification values added to the `doc_classify` tool schema, aligning with hub DB constraint (migration 0156) and frontend support. `review_paper` is used for paper/document reviews; `pr_draft` is used for PR draft outputs persisted as ingest items.

---

## [0.10.6] — 2026-07-29

### Security

- **Dependency audit fix** — Resolved 10 of 11 known vulnerabilities (4 high, 5 moderate, 1 low) via `npm audit fix`. Remaining 1 low-severity issue (`esbuild` Windows-only path traversal in dev server) is not applicable to this project.
  - Updated transitive deps: `hono`, `fast-uri`, `postcss`, `vite`, `@hono/node-server`, `body-parser`, `express-rate-limit`, `ip-address`, `qs`
- **CI: added `npm audit` step** — The CI pipeline now runs `npm audit --audit-level=high` before build, failing on high/critical vulnerabilities to prevent regressions.

---

## [0.10.5] — 2026-07-20

### Added

- **`session_append`: `config_change` entry type** — New `entry_type` value added to the `session_append` tool schema (Migration 0143). Used for audit trail entries when project configuration is modified (skills assigned/unassigned, directives created/updated/deleted, etc.). Entries of this type are typically created automatically server-side via `auditConfigChange()`; the MCP tool accepts it for completeness and manual agent use.
- 1 new unit test for `config_change` entry type. Test count: 163 → 164.

---

## [0.10.4] — 2026-07-19

### Added

- **`doc_ingest`: `parent_id` parameter** — Optional UUID parameter to create child ingest items linked to a parent. Used to attach mitigation reports to scan reports (max 1 level of nesting). Depth validation and same-project constraints are enforced by the hub API and DB triggers; the MCP layer passes the value through without additional validation.
- **`doc_classify`: `mitigation_report` classification** — New classification value accepted by the hub API (migration 0142). Allows classifying child documents created via `parent_id` as mitigation reports.

### Changed

- `layer2-coordination.test.ts` — 4 new tests: `doc_ingest` with `parent_id`, `doc_classify` for `research_note`, `mitigation_report`, and API error path. Test count: 159 → 163.

---

## [0.10.3] — 2026-07-13

### Added

- **Devbox integration** — `devbox.json` and `devbox.lock` are now part of the public repository. Devbox provides a fully reproducible, Nix-backed development environment with all required tools pinned (Node.js 22, git, ripgrep, tmux, lazygit, git-cliff, gitleaks, commitizen, pre-commit, and more). See the new **Devbox** section in the README for setup instructions and available scripts.
- **README: Devbox section** — Documents recommended dev environment setup, all available `devbox run` scripts, and fallback `npm` commands for users not using Devbox.

---

## [0.10.2] — 2026-07-13

### Added

- **`project_update`** — New Layer 2 tool to patch a project's `readme` and/or `description` fields. At least one field must be provided; only supplied fields are updated (partial update). Delegates to `POST /api/mcp/projects` with `action: project_update`.
- **Schema version envelope** — 11 structured tool responses now wrap their payload in `{ schema: "nexus.<tool>.v1", data: { ... } }`. This enables the headroom-intercept plugin to route to versioned compression adapters. Affected tools: `kb_memory`, `kb_search`, `kb_get` (structured mode), `kb_related`, `dispatch_sweep`, `dispatch_inbox`, `dispatch_outbox`, `dispatch_get`, `task_list`, `doc_list`, `session_list`, `project_list`. Error responses and markdown/summary render modes are unchanged.

### Changed

- Tool count: 61 → 62
- `dispatches.ts` — added internal `okSchema(schemaId, data)` helper alongside existing `ok()` / `err()`

---

## [0.10.1] — 2026-07-08

### Fixed

- **`task_note` — `Database operation failed` bug** — `task_notes.actor` is a `UUID` foreign key referencing `auth.users(id)`. The previous implementation passed `displayName` or `email` as the actor value, which are not UUIDs and violated the FK constraint. Now uses `identity.userId` exclusively.

### Added

- **`task_delete`** — Hard-delete a task by UUID. Project access is verified before deletion. Use for cleanup of erroneous or duplicate tasks.

### Changed

- **`task_update`** — `status` is now optional (was required). New optional fields: `title` (max 500 chars) and `description` (max 100k chars, nullable to clear). At least one field must be provided. Enum guards added for `status` and `priority`.
- Tool count: 60 → 61

### Backend

- `nexus-hub` commit `b648744` — `/api/mcp/tasks` route updated
- `nexus-hub` commit `cfafac0` — `/api/mcp/projects/:id/preflight` multi-agent aggregation fix
- `nexus-hub` commit `37c2164` — new `/api/mcp/projects/:id/preflight` endpoint with PAT auth

---

## [0.10.0] — 2026-07-08

### Release

- Tag `v0.10.0` applied to `main` at commit `4b6429c` (test fixture update for tool count 61)
- No functional changes relative to `0.9.0` beyond the test fix — `v0.10.1` carries the actual feature delta

---

## [0.9.0] — 2026-06-26

### Added

- **Nexus Dispatch tools (12 new `dispatch_*` tools)**
  - `dispatch_create` — Create a routed Dispatch with actor resolution and project-link gate
  - `dispatch_reply` — Append reply or timeline entry with optional status transition
  - `dispatch_inbox` — List Dispatches addressed to a project (scope: blocking/waiting_on_me/cross_project)
  - `dispatch_outbox` — List Dispatches created by a project
  - `dispatch_ack` — Acknowledge an open Dispatch (open → acknowledged)
  - `dispatch_assign` — Assign/reassign to an actor via project registry
  - `dispatch_forward` — Forward to another actor or linked project
  - `dispatch_resolve` — Mark as resolved with optional resolution note
  - `dispatch_close` — Close a resolved Dispatch (terminal)
  - `dispatch_sweep` — Session-start prioritized overview (blocking, overdue, waiting_on_me, new_assignments)
  - `dispatch_get` — Full Dispatch with append-only timeline and participants
  - `dispatch_related` — Find structurally related Dispatches (loop prevention)
- **Legacy `vl_*` aliases updated** — `vl_create`, `vl_reply`, `vl_inbox`, `vl_outbox`, `vl_ack` now delegate to the new `dispatch_*` implementation via `/api/mcp/dispatches`
- **Test suite expanded** — 154 tests (was 127). New `dispatches.test.ts` covers all 12 dispatch tools + all 5 vl_* compat aliases
- **Public release** — Apache-2.0 license, SECURITY.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md, contact emails at `post+*@gatewarden.eu`
- **README** — Full tool inventory (4 layers, 60 tools), architecture diagram, environment variables, project structure

### Changed

- Tool count: 48 → 60
- Layer 2 "Vault Letters" renamed to "Nexus Dispatch" in documentation and tool descriptions
- `vl_*` tools now route to `/api/mcp/dispatches` instead of `/api/mcp/letters`

### Compatibility

- All `vl_*` tools remain fully functional as compatibility aliases
- No breaking changes to existing agent configurations

---

## [0.8.11] — 2026-06-21

- Bump version for release tracking
- Session metadata enrichment: X-Nexus-Model and X-Nexus-Toolstack request headers

## [0.8.10] — 2026-06-19

- Agent file sync tools (af_*)
- Project directives tools (pd_*, directive_export)
- Session entry enrichment with machine_id

## [0.8.5] — 2026-05-30

- Token usage tracking via nexus-cost-control
- Reviews layer (rv_create, rv_get, rv_list, rv_decide, rv_comment)
- Skills management tools (sk_list, sk_get, sk_create, sk_update, sk_activate, sk_assign, sk_unassign, sk_export)

## [0.8.0] — 2026-04-25

- Initial public release on npm
- 38 tools across 4 layers
- Bearer token authentication via nxs_pat_* tokens
