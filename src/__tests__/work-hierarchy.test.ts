/**
 * Tests for the work hierarchy: epics, parents, links, test runs and
 * categories on task and Dispatch tools.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { mockApiError, mockApiSuccess, parseToolResponse, TEST_IDS } from './helpers'

vi.mock('../nexus-api.js', () => ({
  nexusPost: vi.fn(),
}))

import { nexusPost } from '../nexus-api.js'

const EPIC_ID = 'eeeeeeee-1111-4222-8333-444444444444'
const LINK_ID = 'ffffffff-1111-4222-8333-444444444444'

function lastPayload() {
  const calls = vi.mocked(nexusPost).mock.calls
  return calls[calls.length - 1]
}

beforeEach(() => {
  vi.mocked(nexusPost).mockReset()
  vi.mocked(nexusPost).mockResolvedValue(mockApiSuccess({ ok: true }))
})

describe('task_create hierarchy fields', () => {
  it('forwards kind, parent_id, release_line and a free category', async () => {
    const { createTask } = await import('../tools/create-task.js')
    await createTask({
      project_id: TEST_IDS.projectId,
      title: 'Child',
      kind: 'item',
      parent_id: EPIC_ID,
      release_line: '0.22.0',
      category: 'test',
      user_id: TEST_IDS.userId,
    })
    expect(lastPayload()).toEqual([
      '/api/mcp/tasks',
      expect.objectContaining({
        action: 'task_create',
        kind: 'item',
        parent_id: EPIC_ID,
        release_line: '0.22.0',
        category: 'test',
      }),
    ])
  })

  it('accepts any category string in the schema and rejects a bad release line', async () => {
    const { createTaskSchema } = await import('../tools/create-task.js')
    const schema = z.object(createTaskSchema)
    expect(schema.safeParse({ title: 't', category: 'docs' }).success).toBe(true)
    expect(schema.safeParse({ title: 't', release_line: '0.22' }).success).toBe(false)
    expect(schema.safeParse({ title: 't', kind: 'story' }).success).toBe(false)
  })

  it('passes hub error codes through unchanged', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiError('Unknown task category (HTTP 422, code: invalid_category)', 422),
    )
    const { createTask } = await import('../tools/create-task.js')
    const result = await createTask({
      project_id: TEST_IDS.projectId,
      title: 't',
      category: 'nope',
      user_id: TEST_IDS.userId,
    })
    expect(result.isError).toBe(true)
    expect(parseToolResponse(result).error).toContain('invalid_category')
  })
})

describe('task_update hierarchy fields', () => {
  it('forwards parent_id null to detach and children mode', async () => {
    const { updateTaskStatus } = await import('../tools/update-task-status.js')
    await updateTaskStatus({
      task_id: TEST_IDS.taskId,
      parent_id: null,
      status: 'done',
      children: 'detach',
      user_id: TEST_IDS.userId,
    })
    const body = lastPayload()[1] as Record<string, unknown>
    expect(body).toHaveProperty('parent_id', null)
    expect(body.children).toBe('detach')
  })

  it('surfaces a close warning from the hub', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({ action: 'task_update', task_id: TEST_IDS.taskId, warning: 'test_run_missing' }),
    )
    const { updateTaskStatus } = await import('../tools/update-task-status.js')
    const result = await updateTaskStatus({ task_id: TEST_IDS.taskId, status: 'done', user_id: TEST_IDS.userId })
    expect(parseToolResponse(result).warning).toBe('test_run_missing')
  })

  it('omits new fields when not given (existing calls unchanged)', async () => {
    const { updateTaskStatus } = await import('../tools/update-task-status.js')
    await updateTaskStatus({ task_id: TEST_IDS.taskId, status: 'in_progress', user_id: TEST_IDS.userId })
    const body = JSON.parse(JSON.stringify(lastPayload()[1]))
    expect(body).toEqual({ action: 'task_update', task_id: TEST_IDS.taskId, status: 'in_progress' })
  })
})

describe('task_list hierarchy filters', () => {
  it('forwards kind, parent_id, category and root_only', async () => {
    const { listTasks } = await import('../tools/list-tasks.js')
    await listTasks({
      project_id: TEST_IDS.projectId,
      kind: 'epic',
      parent_id: EPIC_ID,
      category: 'test',
      root_only: true,
      user_id: TEST_IDS.userId,
    })
    expect(lastPayload()[1]).toEqual(
      expect.objectContaining({ kind: 'epic', parent_id: EPIC_ID, category: 'test', root_only: true }),
    )
  })
})

describe('task work tools', () => {
  it('task_get returns the task under a schema id', async () => {
    vi.mocked(nexusPost).mockResolvedValue(mockApiSuccess({ task: { id: TEST_IDS.taskId }, children: [] }))
    const { taskGet } = await import('../tools/task-work.js')
    const result = await taskGet({ task_id: TEST_IDS.taskId })
    expect(lastPayload()).toEqual(['/api/mcp/tasks', { action: 'task_get', task_id: TEST_IDS.taskId }])
    expect(parseToolResponse(result).schema).toBe('nexus.task-get.v1')
  })

  it('task_link and task_unlink send relation, target and link id', async () => {
    const { taskLink, taskUnlink } = await import('../tools/task-work.js')
    await taskLink({ task_id: TEST_IDS.taskId, relation: 'implements', to_type: 'dispatch', to_id: TEST_IDS.dispatchId })
    expect(lastPayload()[1]).toEqual(expect.objectContaining({
      action: 'task_link', relation: 'implements', to_type: 'dispatch', to_id: TEST_IDS.dispatchId,
    }))
    await taskUnlink({ task_id: TEST_IDS.taskId, link_id: LINK_ID })
    expect(lastPayload()[1]).toEqual(expect.objectContaining({ action: 'task_unlink', link_id: LINK_ID }))
  })

  it('task_run_record validates result and environment and forwards evidence', async () => {
    const { taskRunRecord, taskRunRecordSchema } = await import('../tools/task-work.js')
    const schema = z.object(taskRunRecordSchema)
    expect(schema.safeParse({ task_id: TEST_IDS.taskId, result: 'ok', environment: 'staging' }).success).toBe(false)
    expect(schema.safeParse({ task_id: TEST_IDS.taskId, result: 'pass', environment: 'dev' }).success).toBe(false)
    await taskRunRecord({
      task_id: TEST_IDS.taskId,
      result: 'pass',
      environment: 'staging',
      subject_refs: { version: '0.14.0' },
      evidence: ['https://ci.example/run/1'],
    })
    expect(lastPayload()[1]).toEqual(expect.objectContaining({
      action: 'task_run_record', result: 'pass', environment: 'staging', evidence: ['https://ci.example/run/1'],
    }))
  })

  it('task_categories takes no arguments', async () => {
    vi.mocked(nexusPost).mockResolvedValue(mockApiSuccess({ categories: [{ slug: 'test' }] }))
    const { taskCategories } = await import('../tools/task-work.js')
    const result = await taskCategories()
    expect(lastPayload()).toEqual(['/api/mcp/tasks', { action: 'task_categories' }])
    expect(parseToolResponse(result).data.categories[0].slug).toBe('test')
  })
})

describe('Dispatch hierarchy', () => {
  it('dispatch_create schema accepts kind, parent_id and release_line', async () => {
    const { dispatchCreateSchema } = await import('../tools/dispatches.js')
    const parsed = z.object(dispatchCreateSchema).parse({
      title: 't', body: 'b', kind: 'epic', release_line: '0.22.0',
    })
    expect(parsed.kind).toBe('epic')
    expect(parsed.release_line).toBe('0.22.0')
  })

  it('dispatch_inbox and dispatch_outbox schemas keep the new filters', async () => {
    const { dispatchInboxSchema, dispatchOutboxSchema } = await import('../tools/dispatches.js')
    const filters = { kind: 'item', parent_id: EPIC_ID, root_only: false }
    expect(z.object(dispatchInboxSchema).parse(filters)).toEqual(filters)
    expect(z.object(dispatchOutboxSchema).parse(filters)).toEqual(filters)
  })

  it('dispatch_move sends parent_id null to detach', async () => {
    const { dispatchMove, dispatchMoveSchema } = await import('../tools/dispatches.js')
    expect(z.object(dispatchMoveSchema).safeParse({ dispatch_id: TEST_IDS.dispatchId }).success).toBe(false)
    await dispatchMove({ dispatch_id: TEST_IDS.dispatchId, parent_id: null })
    expect(lastPayload()[1]).toEqual(expect.objectContaining({ action: 'dispatch_move', parent_id: null }))
  })

  it('dispatch_link and dispatch_unlink use the dispatches endpoint', async () => {
    const { dispatchLink, dispatchUnlink } = await import('../tools/dispatches.js')
    await dispatchLink({ dispatch_id: TEST_IDS.dispatchId, relation: 'related', to_type: 'task', to_id: TEST_IDS.taskId })
    expect(lastPayload()).toEqual(['/api/mcp/dispatches', expect.objectContaining({ action: 'dispatch_link', to_type: 'task' })])
    await dispatchUnlink({ dispatch_id: TEST_IDS.dispatchId, link_id: LINK_ID })
    expect(lastPayload()[1]).toEqual(expect.objectContaining({ action: 'dispatch_unlink', link_id: LINK_ID }))
  })

  it('passes 409 epic_has_open_children through as an error', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiError('Epic has open children (HTTP 409, code: epic_has_open_children)', 409),
    )
    const { dispatchMove } = await import('../tools/dispatches.js')
    const result = await dispatchMove({ dispatch_id: TEST_IDS.dispatchId, parent_id: EPIC_ID })
    expect(result.isError).toBe(true)
    expect(parseToolResponse(result).error).toContain('epic_has_open_children')
  })
})
