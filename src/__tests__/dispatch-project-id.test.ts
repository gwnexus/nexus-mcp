/**
 * Tests that Dispatch write tools send the calling project to the hub.
 *
 * Runs the tools as server.ts registers them, so the schema, the
 * NEXUS_PROJECT_ID fallback and the request body are covered together.
 */

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { mockApiSuccess } from './helpers'

type Handler = (args: Record<string, unknown>) => Promise<unknown>

const { tools } = vi.hoisted(() => ({
  tools: new Map<string, { schema: unknown; handler: unknown }>(),
}))

vi.mock('@modelcontextprotocol/sdk/server/mcp.js', () => ({
  McpServer: class {
    tool(name: string, _description: string, schema: unknown, handler: unknown) {
      tools.set(name, { schema, handler })
    }
    async connect() {}
  },
}))
vi.mock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
  StdioServerTransport: class {},
}))
vi.mock('../auth.js', () => ({
  initIdentity: vi.fn().mockResolvedValue(undefined),
  getIdentity: () => ({ userId: 'user' }),
}))
vi.mock('../nexus-api.js', () => ({ nexusPost: vi.fn() }))

import { nexusPost } from '../nexus-api.js'

const ENV_PROJECT_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
const EXPLICIT_PROJECT_ID = '11111111-2222-4333-8444-555555555555'
const ID = '33333333-4444-4555-8666-777777777777'

const CASES: [string, Record<string, unknown>][] = [
  ['dispatch_reply', { dispatch_id: ID, body: 'x' }],
  ['dispatch_ack', { dispatch_id: ID }],
  ['dispatch_assign', { dispatch_id: ID, to_actor: 'some-agent' }],
  ['dispatch_forward', { dispatch_id: ID, to_project_id: ID }],
  ['dispatch_resolve', { dispatch_id: ID }],
  ['dispatch_close', { dispatch_id: ID }],
  ['vl_reply', { letter_id: ID, body: 'x' }],
  ['vl_ack', { letter_id: ID }],
]

/** Calls a registered tool like the SDK does and returns the body as sent. */
async function sentBody(name: string, args: Record<string, unknown>) {
  const tool = tools.get(name)
  if (!tool) throw new Error(`Tool not registered: ${name}`)
  // The SDK drops arguments the schema does not declare.
  const parsed = z.object(tool.schema as z.ZodRawShape).parse(args)
  await (tool.handler as Handler)(parsed)
  expect(nexusPost).toHaveBeenCalledTimes(1)
  return JSON.parse(JSON.stringify(vi.mocked(nexusPost).mock.calls[0][1]))
}

describe.each(CASES)('%s: calling project', (name, args) => {
  const originalEnv = process.env.NEXUS_PROJECT_ID

  beforeAll(async () => {
    await import('../server.js')
  })

  beforeEach(() => {
    vi.mocked(nexusPost).mockReset().mockResolvedValue(mockApiSuccess({}))
    process.env.NEXUS_PROJECT_ID = ENV_PROJECT_ID
  })

  afterEach(() => {
    if (originalEnv === undefined) delete process.env.NEXUS_PROJECT_ID
    else process.env.NEXUS_PROJECT_ID = originalEnv
  })

  it('sends an explicit project_id', async () => {
    const body = await sentBody(name, { ...args, project_id: EXPLICIT_PROJECT_ID })
    expect(body.project_id).toBe(EXPLICIT_PROJECT_ID)
  })

  it('falls back to NEXUS_PROJECT_ID', async () => {
    const body = await sentBody(name, args)
    expect(body.project_id).toBe(ENV_PROJECT_ID)
  })

  it('sends no project_id when neither is set', async () => {
    delete process.env.NEXUS_PROJECT_ID
    const body = await sentBody(name, args)
    expect(body).not.toHaveProperty('project_id')
  })
})

describe('vl_* aliases as registered', () => {
  beforeAll(async () => {
    await import('../server.js')
  })

  beforeEach(() => {
    vi.mocked(nexusPost).mockReset().mockResolvedValue(mockApiSuccess({}))
  })

  it.each([
    ['vl_inbox', 'dispatch_inbox', { project_id: ID }],
    ['vl_outbox', 'dispatch_outbox', { project_id: ID }],
    ['vl_ack', 'dispatch_ack', { letter_id: ID }],
    ['vl_reply', 'dispatch_reply', { letter_id: ID, body: 'x' }],
  ])('%s calls %s on the Dispatches endpoint', async (name, action, args) => {
    const body = await sentBody(name, args)
    expect(body.action).toBe(action)
    expect(vi.mocked(nexusPost).mock.calls[0][0]).toBe('/api/mcp/dispatches')
  })

  it.each(['vl_inbox', 'vl_outbox'])('%s translates the old status names', async (name) => {
    const body = await sentBody(name, { project_id: ID, status_filter: ['new', 'answered', 'blocked'] })
    expect(body.status_filter).toEqual(['open', 'resolved', 'blocked'])
  })
})
