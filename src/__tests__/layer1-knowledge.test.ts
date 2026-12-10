/**
 * Tests for Layer 1 Knowledge Access tools:
 * - kb_search
 * - kb_memory
 * - kb_get
 * - kb_related
 *
 * All tools now delegate to the Nexus API via nexusPost().
 * Tests mock the nexus-api module.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApiError, mockApiSuccess, parseToolResponse, TEST_IDS } from './helpers'

vi.mock('../nexus-api.js', () => ({
  nexusPost: vi.fn(),
}))

import { nexusPost } from '../nexus-api.js'

// ---------------------------------------------------------------------------
// kb_search
// ---------------------------------------------------------------------------

describe('Layer 1: kb_search', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('should return matching results for keyword search', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        total_results: 1,
        results: [
          {
            entity_type: 'task',
            entity_id: TEST_IDS.taskId,
            title: 'Fix authentication bug',
            relevance: 'exact',
          },
        ],
      }),
    )

    const { searchKnowledge } = await import('../tools/search-knowledge.js')
    const result = await searchKnowledge({
      query: 'authentication bug',
      project_id: TEST_IDS.projectId,
      entity_types: ['task'],
    })

    expect(result.isError).toBeUndefined()
    const parsed = parseToolResponse(result)
    expect(parsed.schema).toBe('nexus.kb-search.v1')
    expect(parsed.data.total_results).toBe(1)
    expect(parsed.data.results[0].entity_type).toBe('task')
    expect(parsed.data.results[0].entity_id).toBe(TEST_IDS.taskId)
  })

  it('should return empty results when no matches', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({ total_results: 0, results: [] }),
    )

    const { searchKnowledge } = await import('../tools/search-knowledge.js')
    const result = await searchKnowledge({
      query: 'nonexistent term xyz123',
      project_id: TEST_IDS.projectId,
    })

    const parsed = parseToolResponse(result)
    expect(parsed.data.total_results).toBe(0)
    expect(parsed.data.results).toEqual([])
  })

  it('should pass a server warning through to the tool output', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        total_results: 0,
        results: [],
        warning: 'Semantic search is not enabled on this server. Showing keyword results.',
      }),
    )

    const { searchKnowledge } = await import('../tools/search-knowledge.js')
    const result = await searchKnowledge({
      query: 'test',
      project_id: TEST_IDS.projectId,
      search_mode: 'hybrid',
    })

    expect(result.isError).toBeUndefined()
    const parsed = parseToolResponse(result)
    expect(parsed.data.warning).toBe(
      'Semantic search is not enabled on this server. Showing keyword results.',
    )
  })

  it('should pass correct parameters to the API', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({ total_results: 0, results: [] }),
    )

    const { searchKnowledge } = await import('../tools/search-knowledge.js')
    await searchKnowledge({
      query: 'test',
      project_id: TEST_IDS.projectId,
      entity_types: ['task', 'decision'],
      search_mode: 'hybrid',
      limit: 5,
    })

    expect(nexusPost).toHaveBeenCalledWith('/api/mcp/search', {
      project_id: TEST_IDS.projectId,
      query: 'test',
      entity_types: ['task', 'decision'],
      search_mode: 'hybrid',
      limit: 5,
    })
  })

  it('should handle API errors gracefully', async () => {
    vi.mocked(nexusPost).mockResolvedValue(mockApiError('connection lost'))

    const { searchKnowledge } = await import('../tools/search-knowledge.js')
    const result = await searchKnowledge({
      query: 'test',
      project_id: TEST_IDS.projectId,
    })

    expect(result.isError).toBe(true)
    const parsed = parseToolResponse(result)
    expect(parsed.error).toBe('connection lost')
  })
})

// ---------------------------------------------------------------------------
// kb_memory
// ---------------------------------------------------------------------------

describe('Layer 1: kb_memory', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('should return curated project context', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        project_id: TEST_IDS.projectId,
        depth: 'standard',
        categories_included: ['adrs', 'active_tasks'],
        memory: {
          project: { id: TEST_IDS.projectId, name: 'Test Project' },
          adrs: [{ id: TEST_IDS.adrId, title: 'Use PostgreSQL', status: 'accepted' }],
          active_tasks: [{ id: TEST_IDS.taskId, title: 'Open task', status: 'open' }],
        },
      }),
    )

    const { getProjectMemory } = await import('../tools/get-project-memory.js')
    const result = await getProjectMemory({
      project_id: TEST_IDS.projectId,
      include: ['adrs', 'active_tasks'],
    })

    expect(result.isError).toBeUndefined()
    const parsed = parseToolResponse(result)
    expect(parsed.schema).toBe('nexus.kb-memory.v1')
    expect(parsed.data.project_id).toBe(TEST_IDS.projectId)
    expect(parsed.data.memory.adrs).toHaveLength(1)
    expect(parsed.data.memory.active_tasks).toHaveLength(1)
  })

  it('should pass depth parameter to the API', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({ project_id: TEST_IDS.projectId, depth: 'light', memory: {} }),
    )

    const { getProjectMemory } = await import('../tools/get-project-memory.js')
    await getProjectMemory({
      project_id: TEST_IDS.projectId,
      include: ['adrs'],
      depth: 'light',
    })

    expect(nexusPost).toHaveBeenCalledWith('/api/mcp/memory', {
      project_id: TEST_IDS.projectId,
      include: ['adrs'],
      depth: 'light',
    })
  })

  it('should handle API errors', async () => {
    vi.mocked(nexusPost).mockResolvedValue(mockApiError('Project not found'))

    const { getProjectMemory } = await import('../tools/get-project-memory.js')
    const result = await getProjectMemory({
      project_id: TEST_IDS.projectId,
      include: ['adrs'],
    })

    expect(result.isError).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// kb_get
// ---------------------------------------------------------------------------

describe('Layer 1: kb_get', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('should fetch a document in structured mode', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        entity_type: 'session',
        entity_id: TEST_IDS.sessionId,
        document: { id: TEST_IDS.sessionId, title: 'Test Session', status: 'open' },
        entries: [{ id: TEST_IDS.entryId, entry_type: 'note', summary: 'A note' }],
      }),
    )

    const { getDocument } = await import('../tools/get-document.js')
    const result = await getDocument({
      entity_type: 'session',
      entity_id: TEST_IDS.sessionId,
    })

    expect(result.isError).toBeUndefined()
    const parsed = parseToolResponse(result)
    expect(parsed.schema).toBe('nexus.kb-get.v1')
    expect(parsed.data.entity_type).toBe('session')
    expect(parsed.data.entity_id).toBe(TEST_IDS.sessionId)
  })

  it('should fetch a document in markdown mode', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        entity_type: 'decision',
        entity_id: TEST_IDS.adrId,
        format: 'markdown',
        content: '# Use PostgreSQL\n\nSome content',
      }),
    )

    const { getDocument } = await import('../tools/get-document.js')
    const result = await getDocument({
      entity_type: 'decision',
      entity_id: TEST_IDS.adrId,
      render_mode: 'markdown',
    })

    expect(result.isError).toBeUndefined()
    expect(result.content[0].text).toContain('# Use PostgreSQL')
  })

  it('should fetch an uploaded file with its extracted text', async () => {
    const fileId = '44444444-4444-4444-8444-444444444444'
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        entity_type: 'file',
        entity_id: fileId,
        document: {
          id: fileId,
          title: 'spec.pdf',
          original_name: 'spec.pdf',
          extracted_text: 'Extracted content',
          text_length: 17,
          text_truncated: false,
        },
      }),
    )

    const { getDocument } = await import('../tools/get-document.js')
    const result = await getDocument({ entity_type: 'file', entity_id: fileId })

    expect(nexusPost).toHaveBeenCalledWith('/api/mcp/documents', {
      action: 'kb_get',
      entity_type: 'file',
      entity_id: fileId,
      render_mode: 'structured',
    })
    expect(result.isError).toBeUndefined()
    const parsed = parseToolResponse(result)
    expect(parsed.data.document.extracted_text).toBe('Extracted content')
    expect(parsed.data.document.text_truncated).toBe(false)
  })

  it('should accept entity_type file in the schema', async () => {
    const { z } = await import('zod')
    const { getDocumentSchema } = await import('../tools/get-document.js')
    const schema = z.object(getDocumentSchema)
    const entity_id = '44444444-4444-4444-8444-444444444444'
    for (const entity_type of [
      'session',
      'decision',
      'letter',
      'task',
      'research_note',
      'planning_item',
      'ingest_item',
      'file',
    ]) {
      expect(schema.safeParse({ entity_type, entity_id }).success).toBe(true)
    }
    expect(schema.safeParse({ entity_type: 'image', entity_id }).success).toBe(false)
  })

  it('should return error for not found entity', async () => {
    vi.mocked(nexusPost).mockResolvedValue(mockApiError('Document not found', 404))

    const { getDocument } = await import('../tools/get-document.js')
    const result = await getDocument({
      entity_type: 'session',
      entity_id: TEST_IDS.sessionId,
    })

    expect(result.isError).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// kb_related
// ---------------------------------------------------------------------------

describe('Layer 1: kb_related', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('should return related entities for a session', async () => {
    vi.mocked(nexusPost).mockResolvedValue(
      mockApiSuccess({
        source: {
          entity_type: 'session',
          entity_id: TEST_IDS.sessionId,
          project_id: TEST_IDS.projectId,
        },
        total_related: 1,
        related: [
          {
            relation: 'task_in_project',
            entity_type: 'task',
            entity_id: TEST_IDS.taskId,
            title: 'Related task',
            status: 'open',
            created_at: '2026-04-12',
          },
        ],
      }),
    )

    const { getRelatedEntities } = await import('../tools/get-related-entities.js')
    const result = await getRelatedEntities({
      entity_type: 'session',
      entity_id: TEST_IDS.sessionId,
    })

    expect(result.isError).toBeUndefined()
    const parsed = parseToolResponse(result)
    expect(parsed.schema).toBe('nexus.kb-related.v1')
    expect(parsed.data.source.entity_type).toBe('session')
    expect(parsed.data.source.entity_id).toBe(TEST_IDS.sessionId)
    expect(parsed.data.total_related).toBe(1)
    expect(parsed.data.related[0].entity_type).toBe('task')
  })

  it('should handle API errors', async () => {
    vi.mocked(nexusPost).mockResolvedValue(mockApiError('Entity not found', 404))

    const { getRelatedEntities } = await import('../tools/get-related-entities.js')
    const result = await getRelatedEntities({
      entity_type: 'session',
      entity_id: TEST_IDS.sessionId,
    })

    expect(result.isError).toBe(true)
  })
})
