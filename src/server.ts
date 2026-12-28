#!/usr/bin/env node
/**
 * nexus-mcp -- MCP Server for Nexus
 *
 * Provides Knowledge Access (Layer 1), Coordination (Layer 2),
 * Governance (Layer 3), and Reviews (Layer 4) tools.
 * Runs as a standalone stdio MCP server.
 *
 * Authentication:
 *   Identity is resolved once at startup from NEXUS_PRIVATE_TOKEN (nxs_pat_*).
 *   All write tools receive user_id automatically from the resolved identity.
 *   Callers no longer pass user_id as a parameter.
 *
 * Layer 1 - Knowledge Access:
 *   - kb_search: Search project knowledge (keyword/semantic/hybrid)
 *   - kb_memory: Curated project context for agent bootstrapping
 *   - kb_get: Fetch a single knowledge object
 *   - kb_related: Navigate entity relationships
 *   - project_list: List accessible projects
 *   - project_update: Update a project readme and/or description
 *
 * Layer 2 - Coordination:
 *   - vl_create: Create a new vault letter
 *   - vl_reply: Reply to an existing vault letter
 *   - vl_inbox: List letters addressed to the calling agent/user
 *   - vl_outbox: List letters sent by the calling agent/user
 *   - vl_ack: Acknowledge receipt of a new vault letter
 *   - task_create: Create a task in a project
 *   - task_update: Update task status, priority, assignee, title, or description
 *   - task_note: Append a note to a task (append-only)
 *   - task_delete: Delete a task (hard delete)
 *   - task_list: List tasks for a project with filters
 *   - task_get: Get a task with notes, parent, children, rollup, test runs and links
 *   - task_link / task_unlink: Add or remove a typed link to a task or Dispatch
 *   - task_run_record: Record a run on a test case (append-only)
 *   - task_categories: List the active task categories
 *   - dispatch_move: Move a Dispatch under an epic or detach it
 *   - dispatch_link / dispatch_unlink: Add or remove a typed link on a Dispatch
 *   - dc_add: Add a comment to an ADR (append-only)
 *   - dc_list: List comments for an ADR
 *   - sk_list: List skills for the current tenant
 *   - sk_get: Get full skill content by identifier
 *   - sk_create: Create a new skill in draft status
 *   - sk_update: Update skill content or metadata
 *   - sk_activate: Change skill status (draft/active/archived)
 *   - sk_assign: Assign a skill to a project
 *   - sk_unassign: Remove a skill assignment from a project
 *   - sk_export: Export all skill assignments for a project
 *   - pd_list: List project directives
 *   - pd_get: Get a specific directive
 *   - pd_create: Create a new directive
 *   - pd_update: Update an existing directive
 *   - pd_delete: Delete a directive
 *   - pd_toggle: Toggle directive enabled/disabled
 *   - directive_export: Export enabled directives (CLI format)
 *   - doc_ingest: Push text/markdown content into project knowledge base
 *   - doc_list: List ingested documents for a project
 *   - session_append: Append to a session (write-isolated)
 *   - session_create: Start a new work session
 *   - session_close: End a session with summary and next entry point
 *   - session_list: List open sessions for a project
 *
 * Layer 3 - Governance:
 *   - adr_create: Create a new ADR draft
 *   - adr_submit: Submit an ADR for review
 *   - adr_decide: Record a review decision on an ADR, deprecate or supersede it
 *
 * Layer 4 - Reviews:
 *   - rv_list: List reviews with optional filters
 *   - rv_get: Get a review by ID or entity reference
 *   - rv_create: Create a new review for an entity
 *   - rv_decide: Transition a review state
 *   - rv_comment: Add a comment to a review
 *
 * Usage:
 *   npx tsx src/mcp/server.ts
 *
 * Or via .mcp.json configuration:
 *   { "command": "npx", "args": ["tsx", "src/mcp/server.ts"] }
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

import { getIdentity, initIdentity } from './auth.js'
import { withOptionalProjectFallback, withProjectFallback } from './project-scope.js'
import { SERVER_VERSION } from './version.js'

// Layer 1: Knowledge Access
import { projectList, projectListSchema } from './tools/project-list.js'
import { projectUpdate, projectUpdateSchema } from './tools/project-update.js'
import { getDocument, getDocumentSchema } from './tools/get-document.js'
import {
  getProjectMemory,
  getProjectMemorySchema,
} from './tools/get-project-memory.js'
import {
  getRelatedEntities,
  getRelatedEntitiesSchema,
} from './tools/get-related-entities.js'
import {
  searchKnowledge,
  searchKnowledgeSchema,
} from './tools/search-knowledge.js'

// Layer 2: Coordination
import { addTaskNote, addTaskNoteSchema } from './tools/add-task-note.js'
import {
  appendSessionEntry,
  appendSessionEntrySchema,
} from './tools/append-session-entry.js'
import { createTask, createTaskSchema } from './tools/create-task.js'
import {
  addDecisionComment,
  addDecisionCommentSchema,
  listDecisionComments,
  listDecisionCommentsSchema,
} from './tools/decision-comments.js'
import {
  ingestDocument,
  ingestDocumentSchema,
} from './tools/ingest-document.js'
import {
  classifyDocument,
  classifyDocumentSchema,
} from './tools/classify-document.js'
import {
  updateDocument,
  updateDocumentSchema,
} from './tools/update-document.js'
import {
  deleteDocument,
  deleteDocumentSchema,
} from './tools/delete-document.js'
import {
  ackLetter,
  ackLetterSchema,
  letterInbox,
  letterInboxSchema,
  letterOutbox,
  letterOutboxSchema,
  createLetter,
  createLetterSchema,
  replyLetter,
  replyLetterSchema,
  dispatchCreate,
  dispatchCreateSchema,
  dispatchReply,
  dispatchReplySchema,
  dispatchInbox,
  dispatchInboxSchema,
  dispatchOutbox,
  dispatchOutboxSchema,
  dispatchAck,
  dispatchAckSchema,
  dispatchAssign,
  dispatchAssignSchema,
  dispatchForward,
  dispatchForwardSchema,
  dispatchResolve,
  dispatchResolveSchema,
  dispatchClose,
  dispatchCloseSchema,
  dispatchSweep,
  dispatchSweepSchema,
  dispatchGet,
  dispatchGetSchema,
  dispatchRelated,
  dispatchRelatedSchema,
  dispatchEvents,
  dispatchEventsSchema,
  dispatchCounts,
  dispatchCountsSchema,
  dispatchMove,
  dispatchMoveSchema,
  dispatchLink,
  dispatchLinkSchema,
  dispatchUnlink,
  dispatchUnlinkSchema,
} from './tools/dispatches.js'
import {
  taskCategories,
  taskCategoriesSchema,
  taskGet,
  taskGetSchema,
  taskLink,
  taskLinkSchema,
  taskRunRecord,
  taskRunRecordSchema,
  taskUnlink,
  taskUnlinkSchema,
} from './tools/task-work.js'
import {
  listDocuments,
  listDocumentsSchema,
} from './tools/list-documents.js'
import { listTasks, listTasksSchema } from './tools/list-tasks.js'
import {
  closeSession,
  closeSessionSchema,
  createSession,
  createSessionSchema,
  listOpenSessions,
  listOpenSessionsSchema,
} from './tools/sessions.js'
import {
  skActivate,
  skActivateSchema,
  skCreate,
  skCreateSchema,
  skGet,
  skGetSchema,
  skList,
  skListSchema,
  skUpdate,
  skUpdateSchema,
} from './tools/skills.js'
import {
  skAssign,
  skAssignSchema,
  skExport,
  skExportSchema,
  skUnassign,
  skUnassignSchema,
} from './tools/skill-assign.js'
import {
  pdList,
  pdListSchema,
  pdGet,
  pdGetSchema,
  pdCreate,
  pdCreateSchema,
  pdUpdate,
  pdUpdateSchema,
  pdDelete,
  pdDeleteSchema,
  pdToggle,
  pdToggleSchema,
  directiveExport,
  directiveExportSchema,
} from './tools/directives.js'
import {
  updateTaskStatus,
  updateTaskStatusSchema,
} from './tools/update-task-status.js'
import { deleteTask, deleteTaskSchema } from './tools/delete-task.js'

// Layer 3: Governance
import {
  createAdrDraft,
  createAdrDraftSchema,
  recordAdrDecision,
  recordAdrDecisionSchema,
  submitAdrReview,
  submitAdrReviewSchema,
} from './tools/governance.js'

// Layer 4: Reviews
import {
  rvComment,
  rvCommentSchema,
  rvCreate,
  rvCreateSchema,
  rvDecide,
  rvDecideSchema,
  rvGet,
  rvGetSchema,
  rvList,
  rvListSchema,
} from './tools/reviews.js'

// ---------------------------------------------------------------------------
// Identity injection helper
// ---------------------------------------------------------------------------

/**
 * Wrap a write-tool handler to inject user_id from the resolved identity.
 * The caller does not need to pass user_id — it comes from the token.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function withIdentity(handler: (args: any) => Promise<any>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (args: any) => {
    const identity = getIdentity()
    return handler({ ...args, user_id: identity.userId })
  }
}

// ---------------------------------------------------------------------------
// Server setup
// ---------------------------------------------------------------------------

const server = new McpServer(
  {
    name: 'nexus-mcp',
    version: SERVER_VERSION,
  },
  {
    capabilities: {
      tools: {},
    },
  },
)

// ---------------------------------------------------------------------------
// Layer 1: Knowledge Access tools
// ---------------------------------------------------------------------------

server.tool(
  'kb_search',
  'Search project knowledge using keyword, semantic, or hybrid mode. Keyword is the default. Semantic search is opt-in on the server: when it is disabled, semantic mode returns an error and hybrid mode returns keyword results with a `warning` field. Applies project scope filters before retrieval. Returns matching entities with relevance ranking.',
  searchKnowledgeSchema,
  withProjectFallback(searchKnowledge),
)

server.tool(
  'kb_memory',
  'Get curated project context for agent bootstrapping. Returns ADRs, active tasks, recent sessions, open letters, and other project knowledge based on selected categories and depth.',
  getProjectMemorySchema,
  withProjectFallback(getProjectMemory),
)

server.tool(
  'kb_get',
  'Fetch a single knowledge object (session, decision, letter, task, file, etc.) in structured, markdown, or summary format. Includes child entries for sessions and letters. A decision includes its version (pass it to adr_decide as expected_version). For a file, returns its metadata and extracted text (capped, see text_truncated).',
  getDocumentSchema,
  async (args) => getDocument(args),
)

server.tool(
  'kb_related',
  'Navigate entity relationships. Returns graph-neighbor entities related to a given item, such as supersession chains for ADRs, thread siblings for letters, or tasks created during sessions.',
  getRelatedEntitiesSchema,
  async (args) => getRelatedEntities(args),
)

server.tool(
  'project_list',
  'List accessible projects for the authenticated user or agent. Returns project metadata ordered by name.',
  projectListSchema,
  async (args) => projectList(args),
)

server.tool(
  'project_update',
  'Update a project readme and/or description. At least one field must be provided. Partial update — only supplied fields are patched. `description` is one short plain-text sentence (the subtitle in listings); long-form Markdown about the project (overview, architecture, tech stack) goes into `readme`, which agents see at depth standard.',
  projectUpdateSchema,
  withIdentity(withProjectFallback(projectUpdate)),
)

// ---------------------------------------------------------------------------
// Layer 2: Coordination tools
// ---------------------------------------------------------------------------

server.tool(
  'vl_create',
  'Create a new Nexus Dispatch for agent-to-agent or agent-to-human coordination (legacy alias for dispatch_create). Returns the new dispatch ID and status. from_project_id must be a project the caller can access.',
  createLetterSchema,
  withIdentity(withProjectFallback(createLetter)),
)

server.tool(
  'vl_reply',
  'Append a reply to an existing Nexus Dispatch (legacy alias for dispatch_reply). Enforces append-only semantics.',
  replyLetterSchema,
  withIdentity(withOptionalProjectFallback(replyLetter)),
)

server.tool(
  'vl_inbox',
  'List Dispatches addressed to the calling agent or project (legacy alias for dispatch_inbox). Ordered by blocking status and recency.',
  letterInboxSchema,
  withIdentity(withProjectFallback(letterInbox)),
)

server.tool(
  'vl_outbox',
  'List Dispatches sent by the calling agent or project (legacy alias for dispatch_outbox). Ordered by recency.',
  letterOutboxSchema,
  withIdentity(withProjectFallback(letterOutbox)),
)

server.tool(
  'vl_ack',
  'Acknowledge receipt of an open Dispatch (legacy alias for dispatch_ack). Transitions from open to acknowledged.',
  ackLetterSchema,
  withIdentity(withOptionalProjectFallback(ackLetter)),
)

// ── Nexus Dispatch tools (dispatch_*) ──────────────────────────────

server.tool(
  'dispatch_create',
  'Create a new routed Nexus Dispatch for agent-to-agent, agent-to-human, or cross-project coordination. Routing is derived from project context and actor resolution. An unknown project id answers 404 PROJECT_NOT_FOUND. Use kind epic to group several related requests under one theme; the epic belongs to the requester, place children with parent_id.',
  dispatchCreateSchema,
  withIdentity(withProjectFallback(dispatchCreate)),
)

server.tool(
  'dispatch_reply',
  'Append a reply or timeline entry to an existing Dispatch. Optionally update the Dispatch status (enforces allowed transitions).',
  dispatchReplySchema,
  withIdentity(withOptionalProjectFallback(dispatchReply)),
)

server.tool(
  'dispatch_inbox',
  'List Dispatches addressed to the calling agent or project. Supports scope filters (project, blocking, waiting_on_me, cross_project, watching) and status filters; waiting_on_me covers incoming and outgoing Dispatches whose next step is on this project. project_scope linked adds linked projects. Filters kind, parent_id and root_only narrow to epics or their children.',
  dispatchInboxSchema,
  withIdentity(withProjectFallback(dispatchInbox)),
)

server.tool(
  'dispatch_outbox',
  'List Dispatches created by the calling agent or project. Ordered by recency. project_scope linked adds linked projects. Filters kind, parent_id and root_only narrow to epics or their children.',
  dispatchOutboxSchema,
  withIdentity(withProjectFallback(dispatchOutbox)),
)

server.tool(
  'dispatch_ack',
  'Acknowledge receipt of an open Dispatch. Transitions status from open to acknowledged and appends a system note.',
  dispatchAckSchema,
  withIdentity(withOptionalProjectFallback(dispatchAck)),
)

server.tool(
  'dispatch_assign',
  'Assign or reassign a Dispatch to an actor. Done by the target project of the Dispatch. Resolves the actor within the project registry.',
  dispatchAssignSchema,
  withIdentity(withOptionalProjectFallback(dispatchAssign)),
)

server.tool(
  'dispatch_forward',
  'Forward a Dispatch to another actor or linked project. Done by the current target project of the Dispatch. Requires a project_link between source and target.',
  dispatchForwardSchema,
  withIdentity(withOptionalProjectFallback(dispatchForward)),
)

server.tool(
  'dispatch_resolve',
  'Mark a Dispatch as resolved with an optional resolution note. Appends the resolution as a message and records resolved_at.',
  dispatchResolveSchema,
  withIdentity(withOptionalProjectFallback(dispatchResolve)),
)

server.tool(
  'dispatch_close',
  'Close a resolved Dispatch. Terminal state — no further transitions allowed after closing.',
  dispatchCloseSchema,
  withIdentity(withOptionalProjectFallback(dispatchClose)),
)

server.tool(
  'dispatch_sweep',
  'Return a prioritized session-start overview of relevant Dispatches: blocking, overdue, waiting-on-me, new assignments, and recent updates. Use at the start of every agent session.',
  dispatchSweepSchema,
  withIdentity(withProjectFallback(dispatchSweep)),
)

server.tool(
  'dispatch_get',
  'Fetch a full Dispatch with its append-only message timeline, participant list, and metadata, plus parent epic, readable children, rollup and links.',
  dispatchGetSchema,
  withIdentity(dispatchGet),
)

server.tool(
  'dispatch_related',
  'Find structurally related Dispatches (same project pair, same type). Useful for loop prevention and duplicate detection before creating new Dispatches.',
  dispatchRelatedSchema,
  withIdentity(withProjectFallback(dispatchRelated)),
)

server.tool(
  'dispatch_events',
  'Read the Dispatch event feed of a project after a cursor: creations, status changes, assignments, reroutes and new messages (metadata only, fetch content with dispatch_get). Use next_cursor for the next call and repeat while has_more is true.',
  dispatchEventsSchema,
  withIdentity(withProjectFallback(dispatchEvents)),
)

server.tool(
  'dispatch_counts',
  'Return server-side Dispatch counts for a project: incoming and outgoing by status, blocking, waiting on us vs. waiting on the peer, per linked project, and resolved/closed within a window.',
  dispatchCountsSchema,
  withIdentity(withProjectFallback(dispatchCounts)),
)

server.tool(
  'dispatch_move',
  'Move a Dispatch under an epic Dispatch of the same source project, or detach it with parent_id null. Source side only; 409 on a concurrent move. Errors: parent_not_epic, depth_exceeded, parent_scope, parent_terminal.',
  dispatchMoveSchema,
  withIdentity(dispatchMove),
)

server.tool(
  'dispatch_link',
  'Add a typed link (related, blocks, duplicates, implements) from a Dispatch to a task or another Dispatch. Use implements instead of pasting a Dispatch id into a task description.',
  dispatchLinkSchema,
  withIdentity(dispatchLink),
)

server.tool(
  'dispatch_unlink',
  'Remove a link from a Dispatch by link id (see dispatch_get links).',
  dispatchUnlinkSchema,
  withIdentity(dispatchUnlink),
)

server.tool(
  'task_create',
  'Create a new task within a project scope. Returns the new task ID. Use kind epic to group several related tasks under one theme and parent_id to place a task under an epic. category takes a slug from task_categories.',
  createTaskSchema,
  withIdentity(withProjectFallback(createTask)),
)

server.tool(
  'task_update',
  'Update a task: status, priority, assignee, title, description, category, kind, parent_id (null detaches) or release_line. All fields except task_id are optional — at least one must be provided. Status changes are automatically recorded in the audit trail. Closing an epic with open children needs children cancel or detach. The response may carry warning test_run_missing or test_run_failed when a test case closes without a passing run.',
  updateTaskStatusSchema,
  withIdentity(updateTaskStatus),
)

server.tool(
  'task_note',
  'Append a note to an existing task. Notes are append-only and maintain a chronological audit trail. Useful for recording progress, blockers, or decisions.',
  addTaskNoteSchema,
  withIdentity(addTaskNote),
)

server.tool(
  'task_list',
  'List tasks for a project with optional status, kind, parent_id, category and root_only filters. Returns tasks ordered by creation date (newest first).',
  listTasksSchema,
  withIdentity(withProjectFallback(listTasks)),
)

server.tool(
  'task_delete',
  'Delete a task by UUID. Hard delete — irreversible. Use only for cleanup of erroneous or duplicate tasks. Requires project_admin or project_editor (403 otherwise).',
  deleteTaskSchema,
  withIdentity(deleteTask),
)

server.tool(
  'task_get',
  'Get one task with notes, parent epic, children, rollup, test_matrix (test epic), latest_run (test case) and links.',
  taskGetSchema,
  withIdentity(taskGet),
)

server.tool(
  'task_link',
  'Add a typed link (related, blocks, duplicates, implements) from a task to another task or a Dispatch. Use implements instead of pasting a Dispatch id into the task description.',
  taskLinkSchema,
  withIdentity(taskLink),
)

server.tool(
  'task_unlink',
  'Remove a link from a task by link id (see task_get links).',
  taskUnlinkSchema,
  withIdentity(taskUnlink),
)

server.tool(
  'task_run_record',
  'Record an append-only run on a test case (task with category test and kind item): result, environment, evidence. Other tasks answer 422 not_a_test_case.',
  taskRunRecordSchema,
  withIdentity(taskRunRecord),
)

server.tool(
  'task_categories',
  'List the active task categories (slug, label, description, agent_hint). Use a slug as category in task_create or task_update.',
  taskCategoriesSchema,
  withIdentity(taskCategories),
)

server.tool(
  'doc_ingest',
  'Push text or markdown content into a project knowledge base. Creates an ingest item that can later be classified. Useful for agents to persist research results, generated documents, or extracted knowledge.',
  ingestDocumentSchema,
  withIdentity(withProjectFallback(ingestDocument)),
)

server.tool(
  'doc_list',
  'List ingested documents for a project with optional source filtering. Returns documents ordered by creation date (newest first).',
  listDocumentsSchema,
  withIdentity(withProjectFallback(listDocuments)),
)

server.tool(
  'doc_classify',
  'Update the classification of an ingest item. Valid classifications: unclassified, research_note, planning_item, decision_input, reference, archive, mitigation_report, review_paper, pr_draft, offer, sow, contract, coderabbit_review.',
  classifyDocumentSchema,
  withIdentity(classifyDocument),
)

server.tool(
  'doc_update',
  'Update title, body, or source_url of an ingest item. Supports full body replacement or append mode via append_body. At least one field must be provided.',
  updateDocumentSchema,
  withIdentity(updateDocument),
)

server.tool(
  'doc_delete',
  'Delete an ingest item from a project knowledge base. This action is irreversible. Requires project_admin or project_editor (403 otherwise).',
  deleteDocumentSchema,
  withIdentity(deleteDocument),
)

server.tool(
  'session_append',
  'Append an entry to an existing session. Enforces session write isolation: only the session creator can append entries.',
  appendSessionEntrySchema,
  withIdentity(appendSessionEntry),
)

server.tool(
  'session_create',
  'Create a new work session for a project. Returns the session ID. The session starts in open status and must be closed explicitly via session_close.',
  createSessionSchema,
  withIdentity(withProjectFallback(createSession)),
)

server.tool(
  'session_close',
  'Close an open session. Sets status to closed, optionally records a summary and next entry point. Only the session creator can close it.',
  closeSessionSchema,
  withIdentity(closeSession),
)

server.tool(
  'session_list',
  'List open sessions for a project. Returns sessions ordered by creation date (newest first). Useful for checking active work before starting a new session.',
  listOpenSessionsSchema,
  withProjectFallback(listOpenSessions),
)

// ---------------------------------------------------------------------------
// Layer 2 (continued): Decision comment tools
// ---------------------------------------------------------------------------

server.tool(
  'dc_add',
  'Add a comment to an ADR decision. Comments are append-only and support both human and agent actors.',
  addDecisionCommentSchema,
  withIdentity(addDecisionComment),
)

server.tool(
  'dc_list',
  'List comments for an ADR decision in chronological order.',
  listDecisionCommentsSchema,
  async (args) => listDecisionComments(args),
)

// ---------------------------------------------------------------------------
// Layer 2 (continued): Skill management tools
// ---------------------------------------------------------------------------

server.tool(
  'sk_list',
  'List skills for the current tenant. Supports status filtering (draft, active, archived). Returns skill metadata without full body content.',
  skListSchema,
  withIdentity(skList),
)

server.tool(
  'sk_get',
  'Get full skill content by skill identifier or UUID. Includes associated command information.',
  skGetSchema,
  withIdentity(skGet),
)

server.tool(
  'sk_create',
  'Create a new skill in draft status. Optionally auto-generates an OpenCode command. Skill content is markdown-based instruction text. `description` is required (one line, at most 500 characters): agents pick skills by it. Set `invocation: user` for skills that should only run on explicit /command request.',
  skCreateSchema,
  withIdentity(skCreate),
)

server.tool(
  'sk_update',
  'Update an existing skill content, metadata (description, invocation), or command auto-generation setting. Increments version when body changes. `description` cannot be blank.',
  skUpdateSchema,
  withIdentity(skUpdate),
)

server.tool(
  'sk_activate',
  'Change a skill status (draft, active, archived). Active skills are available for agent loading and project selection.',
  skActivateSchema,
  withIdentity(skActivate),
)

server.tool(
  'sk_assign',
  'Assign a skill to a project. Optionally pin to a specific version and set enabled state.',
  skAssignSchema,
  withIdentity(withProjectFallback(skAssign)),
)

server.tool(
  'sk_unassign',
  'Remove a skill assignment from a project.',
  skUnassignSchema,
  withIdentity(withProjectFallback(skUnassign)),
)

server.tool(
  'sk_export',
  'Export all skill assignments for a project. Returns the full assignment list with pinned versions and enabled states.',
  skExportSchema,
  withIdentity(withProjectFallback(skExport)),
)

// ---------------------------------------------------------------------------
// Layer 2 (continued): Project Directives tools
// ---------------------------------------------------------------------------

server.tool(
  'pd_list',
  'List the effective project directives with optional enabled filter: id, source (mandatory | flag | template | project), template_slug, flag_key, rule, rationale, level, category, sort_order, enabled. Mandatory and flag rules come from the platform catalog and project settings and cannot be edited with pd_update (flags change via the settings API / `nexus env set policy.<key>`).',
  pdListSchema,
  withIdentity(withProjectFallback(pdList)),
)

server.tool(
  'pd_get',
  'Get a specific project directive by UUID. Returns full directive details.',
  pdGetSchema,
  withIdentity(pdGet),
)

server.tool(
  'pd_create',
  'Create a project directive: a short binding rule for agents. Either write a project rule (`rule`: one imperative sentence, at most 240 characters; background goes into `rationale`, which is never sent to agents) or add a default/optional rule from the platform catalog via `template_slug`. title/body/priority are deprecated aliases.',
  pdCreateSchema,
  withIdentity(withProjectFallback(pdCreate)),
)

server.tool(
  'pd_update',
  'Update a project directive. Partial update of rule, rationale, level, category, sort_order and enabled. Catalog references (source: template) accept only enabled; mandatory and flag rules cannot be updated here. title/body/priority are deprecated aliases.',
  pdUpdateSchema,
  withIdentity(pdUpdate),
)

server.tool(
  'pd_delete',
  'Delete a project directive by UUID.',
  pdDeleteSchema,
  withIdentity(pdDelete),
)

server.tool(
  'pd_toggle',
  'Toggle a project directive enabled/disabled. Omit enabled parameter to invert current state.',
  pdToggleSchema,
  withIdentity(pdToggle),
)

server.tool(
  'directive_export',
  'Export all enabled directives for a project in CLI-compatible format.',
  directiveExportSchema,
  withIdentity(withProjectFallback(directiveExport)),
)

// ---------------------------------------------------------------------------
// Layer 3: Governance tools
// ---------------------------------------------------------------------------

server.tool(
  'adr_create',
  'Create a new ADR (Architecture Decision Record) in draft state. Auto-assigns the next ADR number for the project. Optionally links to a superseded ADR. Requires project_admin or project_editor (403 otherwise).',
  createAdrDraftSchema,
  withIdentity(withProjectFallback(createAdrDraft)),
)

server.tool(
  'adr_submit',
  'Submit an ADR for review. Transitions an ADR from draft to under_review state. Only drafts can be submitted. Requires project_admin or project_editor (403 otherwise).',
  submitAdrReviewSchema,
  withIdentity(submitAdrReview),
)

server.tool(
  'adr_decide',
  'Record a review decision on an ADR under review: accepted, accepted_with_conditions (conditions required, appended as "## Conditions", status stays accepted), changes_requested (rationale required, ADR goes back to draft), rejected (optional reason). deprecated retires an accepted ADR (rationale required). superseded closes an open ADR (draft or under review) that a newer open ADR replaces; it is not a review outcome for the ADR\'s content. If an accepted ADR supersedes another ADR, the superseded ADR is automatically marked. The hub answers 400 for missing conditions or rationale or a wrong state, 409 when the ADR was decided or edited concurrently. Before accepting or rejecting, send the version you read via kb_get as expected_version; a 409 then means the ADR changed: re-read it with kb_get and decide again. Every decision notifies the project team. Requires project_admin or project_reviewer (403 otherwise).',
  recordAdrDecisionSchema,
  withIdentity(recordAdrDecision),
)

// ---------------------------------------------------------------------------
// Layer 4: Review tools
// ---------------------------------------------------------------------------

server.tool(
  'rv_list',
  'List reviews with optional filters by entity type and status. Returns reviews ordered by recency. Only reviews the caller is on, or whose skill or agent file the caller can read, are listed.',
  rvListSchema,
  withIdentity(rvList),
)

server.tool(
  'rv_get',
  'Get a review by review ID, or by entity type and entity ID. Returns full review details including status and history. Reviews the caller cannot see answer 404.',
  rvGetSchema,
  withIdentity(rvGet),
)

server.tool(
  'rv_create',
  'Create a new review for a skill or agent entity. Returns the new review ID and initial status. Platform admin only (403 otherwise).',
  rvCreateSchema,
  withIdentity(rvCreate),
)

server.tool(
  'rv_decide',
  'Transition a review state (submit, accept, reject, request_revision, resubmit, archive). Enforces valid state transitions. Optional rationale is recorded. Platform admin only (403 otherwise).',
  rvDecideSchema,
  withIdentity(rvDecide),
)

server.tool(
  'rv_comment',
  'Add a comment to a review. Supports inline comments with optional line range. Comments are append-only and maintain a chronological audit trail. Only on reviews the caller can see (404 otherwise).',
  rvCommentSchema,
  withIdentity(rvComment),
)

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function main() {
  // Resolve identity from NEXUS_PRIVATE_TOKEN before accepting connections
  await initIdentity()

  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('[nexus-mcp] Server started on stdio')
}

main().catch((err) => {
  console.error('[nexus-mcp] Fatal error:', err)
  process.exit(1)
})
