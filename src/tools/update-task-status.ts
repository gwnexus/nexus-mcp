/**
 * task_update -- Layer 2 Coordination
 *
 * Updates a task's status, priority, assignee, title, description, or category.
 * All fields except task_id are optional — at least one must be provided.
 * Delegates to POST /api/mcp/tasks (action: task_update).
 */

import { z } from 'zod'
import { nexusPost } from '../nexus-api.js'
import { kindField, releaseLineField } from './work-hierarchy.js'

export const updateTaskStatusSchema = {
  task_id: z.string().uuid().describe('Task UUID to update'),
  status: z
    .enum(['open', 'in_progress', 'blocked', 'done', 'cancelled'])
    .optional()
    .describe('New task status (optional)'),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .optional()
    .describe('Updated priority (optional)'),
  assignee: z
    .string()
    .uuid()
    .optional()
    .describe('UUID of the newly assigned user (optional)'),
  title: z
    .string()
    .max(500)
    .optional()
    .describe('Updated task title (optional)'),
  description: z
    .string()
    .max(100_000)
    .nullable()
    .optional()
    .describe('Updated task description (optional, null to clear)'),
  category: z
    .string()
    .max(100)
    .nullable()
    .optional()
    .describe('Task category slug from task_categories (optional, null to clear). Unknown or inactive slugs answer 422 invalid_category'),
  kind: kindField.optional(),
  parent_id: z.string().uuid().nullable().optional()
    .describe('Epic task UUID to move this task under (optional, null detaches it from its epic)'),
  release_line: releaseLineField.nullable().optional(),
  children: z.enum(['cancel', 'detach']).optional()
    .describe('When closing an epic with open children: cancel them or detach them (optional)'),
  agent_id: z.string().max(200).optional().describe('Agent identifier if applicable'),
}

type UpdateTaskStatusArgs = {
  task_id: string
  status?: string
  priority?: string
  assignee?: string
  title?: string
  description?: string | null
  category?: string | null
  kind?: string
  parent_id?: string | null
  release_line?: string | null
  children?: string
  user_id: string
  agent_id?: string
}

export async function updateTaskStatus(args: UpdateTaskStatusArgs) {
  const result = await nexusPost('/api/mcp/tasks', {
    action: 'task_update',
    task_id: args.task_id,
    status: args.status,
    priority: args.priority,
    assignee: args.assignee,
    title: args.title,
    description: args.description,
    category: args.category,
    kind: args.kind,
    parent_id: args.parent_id,
    release_line: args.release_line,
    children: args.children,
    agent_id: args.agent_id,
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
