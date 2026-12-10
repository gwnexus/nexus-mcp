/**
 * ADR Governance tools -- Layer 3
 *
 * Manages the ADR lifecycle:
 *   draft -> under_review -> accepted | rejected -> superseded -> archived
 *
 * Delegates to POST /api/mcp/governance.
 */

import { z } from 'zod'
import { nexusPost } from '../nexus-api.js'

// ---------------------------------------------------------------------------
// create_adr_draft -> adr_create
// ---------------------------------------------------------------------------

export const createAdrDraftSchema = {
  project_id: z.string().uuid().optional().describe('Project UUID (falls back to NEXUS_PROJECT_ID env var when omitted)'),
  title: z.string().max(500).describe('ADR title'),
  context: z
    .string()
    .max(100_000)
    .describe('Context / motivation for the decision (markdown)'),
  decision: z.string().max(100_000).describe('The decision content (markdown)'),
  consequences: z
    .string()
    .max(100_000)
    .optional()
    .describe('Expected consequences of the decision (markdown)'),
  supersedes: z
    .string()
    .uuid()
    .optional()
    .describe('UUID of the ADR this one supersedes'),
  agent_id: z.string().max(200).optional().describe('Agent identifier if applicable'),
}

type CreateAdrDraftArgs = {
  project_id: string
  title: string
  context: string
  decision: string
  consequences?: string
  supersedes?: string
  user_id: string
  agent_id?: string
}

export async function createAdrDraft(args: CreateAdrDraftArgs) {
  const result = await nexusPost('/api/mcp/governance', {
    action: 'adr_create',
    project_id: args.project_id,
    title: args.title,
    context: args.context,
    decision: args.decision,
    consequences: args.consequences,
    supersedes: args.supersedes,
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

// ---------------------------------------------------------------------------
// submit_adr_review -> adr_submit
// ---------------------------------------------------------------------------

export const submitAdrReviewSchema = {
  adr_id: z.string().uuid().describe('ADR UUID to submit for review'),
}

type SubmitAdrReviewArgs = {
  adr_id: string
  user_id: string
}

export async function submitAdrReview(args: SubmitAdrReviewArgs) {
  const result = await nexusPost('/api/mcp/governance', {
    action: 'adr_submit',
    adr_id: args.adr_id,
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

// ---------------------------------------------------------------------------
// record_adr_decision -> adr_decide
// ---------------------------------------------------------------------------

export const recordAdrDecisionSchema = {
  adr_id: z.string().uuid().describe('ADR UUID'),
  decision: z
    .enum([
      'accepted',
      'accepted_with_conditions',
      'changes_requested',
      'rejected',
      'deprecated',
      'superseded',
    ])
    .describe(
      'Review decision on an ADR under review: accepted, accepted_with_conditions (needs conditions), changes_requested (needs rationale; back to draft), rejected (optional reason). deprecated retires an accepted ADR (needs rationale). superseded closes an open ADR that a newer open ADR replaces.',
    ),
  rationale: z
    .string()
    .max(10_000)
    .optional()
    .describe(
      'Rationale for the decision. Required for changes_requested (posted as a decision comment) and deprecated',
    ),
  conditions: z
    .string()
    .max(10_000)
    .optional()
    .describe(
      'Conditions attached to the acceptance. Required for accepted_with_conditions; appended to the ADR as "## Conditions", the status stays accepted',
    ),
  reason: z
    .enum([
      'alternative_preferred',
      'insufficient_context',
      'out_of_scope',
      'duplicate',
      'obsolete',
    ])
    .optional()
    .describe('Optional reason for a rejected decision'),
  expected_version: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe(
      'The ADR version you read (the version field from kb_get with entity_type decision). Send it with accepted, accepted_with_conditions or rejected: if the ADR was edited since, the hub answers 409; re-read the ADR, then decide again. Omit to skip the check',
    ),
}

type RecordAdrDecisionArgs = {
  adr_id: string
  decision: string
  rationale?: string
  conditions?: string
  reason?: string
  expected_version?: number
  user_id: string
}

export async function recordAdrDecision(args: RecordAdrDecisionArgs) {
  const result = await nexusPost('/api/mcp/governance', {
    action: 'adr_decide',
    adr_id: args.adr_id,
    decision: args.decision,
    rationale: args.rationale,
    conditions: args.conditions,
    reason: args.reason,
    expected_version: args.expected_version,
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
