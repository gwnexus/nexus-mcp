/**
 * task_create -- Layer 2 Coordination
 *
 * Creates a new task within a project scope.
 * Delegates to POST /api/mcp/tasks (action: task_create).
 */

import { z } from 'zod'
import { nexusPost } from '../nexus-api.js'
import { kindField, releaseLineField } from './work-hierarchy.js'

export const createTaskSchema = {
  project_id: z.string().uuid().optional().describe('Project UUID (falls back to NEXUS_PROJECT_ID env var when omitted)'),
  title: z.string().max(500).describe('Task title'),
  description: z.string().max(100_000).optional().describe('Task description'),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .default('medium')
    .describe('Task priority'),
  assignee: z.string().uuid().optional().describe('UUID of the assigned user'),
  status: z
    .enum(['open', 'in_progress', 'blocked', 'done', 'cancelled'])
    .default('open')
    .describe('Initial task status'),
  category: z
    .string()
    .max(100)
    .optional()
    .describe('Task category slug from task_categories (optional). Unknown or inactive slugs answer 422 invalid_category'),
  kind: kindField.optional(),
  parent_id: z.string().uuid().optional()
    .describe('Epic task UUID in the same project to place this task under (optional)'),
  release_line: releaseLineField.optional(),
  agent_id: z.string().max(200).optional().describe('Agent identifier if applicable'),
}

type CreateTaskArgs = {
  project_id: string
  title: string
  description?: string
  priority?: string
  assignee?: string
  status?: string
  category?: string
  kind?: string
  parent_id?: string
  release_line?: string
  user_id: string
  agent_id?: string
}

export async function createTask(args: CreateTaskArgs) {
  const result = await nexusPost('/api/mcp/tasks', {
    action: 'task_create',
    project_id: args.project_id,
    title: args.title,
    description: args.description,
    priority: args.priority ?? 'medium',
    assignee: args.assignee,
    status: args.status ?? 'open',
    category: args.category,
    kind: args.kind,
    parent_id: args.parent_id,
    release_line: args.release_line,
  })

  if (!result.ok) {
    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({ error: result.error }, null, 2),
        },
      ],
      isError: true,
    }
  }

  return {
    content: [
      { type: 'text' as const, text: JSON.stringify(result.data, null, 2) },
    ],
  }
}
