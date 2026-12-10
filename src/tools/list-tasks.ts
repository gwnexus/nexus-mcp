/**
 * task_list -- Layer 2 Coordination
 *
 * List tasks for a project with optional status filtering.
 * Delegates to POST /api/mcp/tasks (action: task_list).
 */

import { z } from 'zod'
import { nexusPost } from '../nexus-api.js'
import { kindField, rootOnlyField } from './work-hierarchy.js'

export const listTasksSchema = {
  project_id: z.string().uuid().optional().describe('Project UUID (falls back to NEXUS_PROJECT_ID env var when omitted)'),
  status_filter: z
    .array(z.enum(['open', 'in_progress', 'blocked', 'done', 'cancelled']))
    .optional()
    .describe('Filter by task status (default: all statuses)'),
  kind: kindField.optional(),
  parent_id: z.string().uuid().optional().describe('Only children of this epic (optional)'),
  category: z.string().max(100).optional().describe('Only tasks with this category slug (optional)'),
  root_only: rootOnlyField.optional(),
  limit: z
    .number()
    .min(1)
    .max(100)
    .default(50)
    .describe('Maximum number of tasks to return (default 50)'),
}

type ListTasksArgs = {
  project_id: string
  status_filter?: string[]
  kind?: string
  parent_id?: string
  category?: string
  root_only?: boolean
  limit?: number
  user_id: string
}

export async function listTasks(args: ListTasksArgs) {
  const result = await nexusPost('/api/mcp/tasks', {
    action: 'task_list',
    project_id: args.project_id,
    status_filter: args.status_filter,
    kind: args.kind,
    parent_id: args.parent_id,
    category: args.category,
    root_only: args.root_only,
    limit: args.limit ?? 50,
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
      { type: 'text' as const, text: JSON.stringify({ schema: 'nexus.task-list.v1', data: result.data }, null, 2) },
    ],
  }
}
