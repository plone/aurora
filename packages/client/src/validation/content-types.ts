import { z } from 'zod';

export const createContentTypeDataSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  /** Derived from the title when missing. */
  id: z.string().optional(),
  /** The ID of a Dexterity content type to copy. */
  copy_from: z.string().optional(),
});

/**
 * The settings to change, keyed by field name. Add-ons can add their own
 * settings, so any field passes through. A choice value is its token, or an
 * object with a `token`.
 */
export const updateContentTypeDataSchema = z.record(z.string(), z.unknown());

export const changeContentTypeWorkflowDataSchema = z.object({
  /** The new workflow, or `null` for no workflow. */
  workflow: z.string().nullable().optional(),
  /** Maps the states of the current workflow to states of the new one. */
  state_map: z.record(z.string(), z.string()).optional(),
  /** Follow the default workflow again: `workflow` is ignored. */
  follows_default: z.boolean().optional(),
  /** Change nothing, and return the planned change. */
  dry_run: z.boolean().optional(),
});

export const changeDefaultWorkflowDataSchema = z.object({
  /** The new default workflow, or `null` for no default workflow. */
  default: z.string().nullable(),
  /** Maps the states of the current default workflow to states of the new one. */
  state_map: z.record(z.string(), z.string()).optional(),
  /** Change nothing, and return the planned change. */
  dry_run: z.boolean().optional(),
});
