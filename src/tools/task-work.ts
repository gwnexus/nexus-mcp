/**
 * Task work hierarchy tools -- Layer 2 Coordination
 *
 * task_get, task_link, task_unlink, task_run_record, task_categories
 *
 * All tools delegate to POST /api/mcp/tasks.
 */

import { z } from 'zod'
import { nexusPost } from '../nexus-api.js'
import { linkRelationField, linkTargetTypeField } from './work-hierarchy.js'

function ok(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] }
}

function err(error: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify({ error }, null, 2) }], isError: true }
}

async function taskAction(action: string, payload: Record<string, unknown>) {
  const result = await nexusPost('/api/mcp/tasks', { action, ...payload })
  if (!result.ok) return err(result.error)
  return ok(result.data)
}

const agentIdField = z.string().max(200).optional().describe('Agent identifier if applicable')

// ── task_get ──────────────────────────────────────────────────────────────────

export const taskGetSchema = {
  task_id: z.string().uuid().describe('Task UUID'),
}

export async function taskGet(args: { task_id: string }) {
  const result = await nexusPost('/api/mcp/tasks', { action: 'task_get', task_id: args.task_id })
  if (!result.ok) return err(result.error)
  return ok({ schema: 'nexus.task-get.v1', data: result.data })
}

// ── task_link / task_unlink ───────────────────────────────────────────────────

export const taskLinkSchema = {
  task_id: z.string().uuid().describe('Task UUID the link starts from'),
  relation: linkRelationField,
  to_type: linkTargetTypeField,
  to_id: z.string().uuid().describe('UUID of the linked task or Dispatch'),
  agent_id: agentIdField,
}

export async function taskLink(args: {
  task_id: string
  relation: string
  to_type: string
  to_id: string
  agent_id?: string
}) {
  return taskAction('task_link', {
    task_id: args.task_id,
    relation: args.relation,
    to_type: args.to_type,
    to_id: args.to_id,
    agent_id: args.agent_id,
  })
}

export const taskUnlinkSchema = {
  task_id: z.string().uuid().describe('Task UUID the link belongs to'),
  link_id: z.string().uuid().describe('Link UUID (from task_get links)'),
  agent_id: agentIdField,
}

export async function taskUnlink(args: { task_id: string; link_id: string; agent_id?: string }) {
  return taskAction('task_unlink', {
    task_id: args.task_id,
    link_id: args.link_id,
    agent_id: args.agent_id,
  })
}

// ── task_run_record ───────────────────────────────────────────────────────────

export const taskRunRecordSchema = {
  task_id: z.string().uuid().describe('Test case task UUID (category test, kind item)'),
  result: z.enum(['pass', 'fail', 'blocked', 'skipped']).describe('Outcome of the run'),
  environment: z.enum(['local', 'staging', 'production']).describe('Environment the run executed in'),
  environment_label: z.string().max(200).optional()
    .describe('Free label for the environment, e.g. a deployment or branch name (optional)'),
  subject_refs: z.record(z.string(), z.unknown()).optional()
    .describe('What was tested, e.g. { "commit": "...", "version": "..." } (optional)'),
  evidence: z.array(z.string().max(2000)).max(50).optional()
    .describe('Evidence references such as log or CI URLs, up to 50 (optional)'),
  notes: z.string().max(20_000).optional().describe('Run notes (optional)'),
  related_task_id: z.string().uuid().optional()
    .describe('Task UUID related to this run, e.g. the bug a failure was filed as (optional)'),
  agent_id: agentIdField,
}

export async function taskRunRecord(args: {
  task_id: string
  result: string
  environment: string
  environment_label?: string
  subject_refs?: Record<string, unknown>
  evidence?: string[]
  notes?: string
  related_task_id?: string
  agent_id?: string
}) {
  return taskAction('task_run_record', {
    task_id: args.task_id,
    result: args.result,
    environment: args.environment,
    environment_label: args.environment_label,
    subject_refs: args.subject_refs,
    evidence: args.evidence,
    notes: args.notes,
    related_task_id: args.related_task_id,
    agent_id: args.agent_id,
  })
}

// ── task_categories ───────────────────────────────────────────────────────────

export const taskCategoriesSchema = {}

export async function taskCategories() {
  const result = await nexusPost('/api/mcp/tasks', { action: 'task_categories' })
  if (!result.ok) return err(result.error)
  return ok({ schema: 'nexus.task-categories.v1', data: result.data })
}
