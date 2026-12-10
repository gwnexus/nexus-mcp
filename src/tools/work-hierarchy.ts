/**
 * Shared schema fragments for the work hierarchy of tasks and Dispatches:
 * epics with one level of children, typed links, release lines.
 *
 * Validation of relationships (parent must be an epic, same project,
 * depth, closed parents) stays on the hub; its error codes are passed
 * through unchanged (parent_not_epic, depth_exceeded, parent_scope,
 * epic_has_open_children, parent_terminal, not_a_test_case,
 * invalid_category).
 */

import { z } from 'zod'

export const WORK_KINDS = ['item', 'epic'] as const
export const LINK_RELATIONS = ['related', 'blocks', 'duplicates', 'implements'] as const
export const LINK_TARGET_TYPES = ['task', 'dispatch'] as const

export const kindField = z.enum(WORK_KINDS)
  .describe('item (default) or epic. Use an epic to group several related items under one theme; an epic has no parent')

export const releaseLineField = z.string().regex(/^\d+\.\d+\.\d+$/)
  .describe('Release line X.Y.Z. Stored on an epic or an item without epic; a child inherits its epic\'s line')

export const linkRelationField = z.enum(LINK_RELATIONS)
  .describe('related, blocks, duplicates or implements. Use implements instead of pasting a Dispatch id into a task description')

export const linkTargetTypeField = z.enum(LINK_TARGET_TYPES)
  .describe('Type of the linked item: task or dispatch')

export const rootOnlyField = z.boolean()
  .describe('Only items without a parent (epics and unparented items)')
