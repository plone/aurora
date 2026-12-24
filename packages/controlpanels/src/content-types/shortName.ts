import { slugify } from '../shared/slugify';

/**
 * Derives a type's short name from its name: lowercase ASCII letters,
 * digits and underscores, e.g. "Meeting minutes" → "meeting_minutes".
 */
export function toShortName(name: string): string {
  return slugify(name, '_');
}

/** Whether a short name can be used for a new type. */
export function isValidShortName(shortName: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(shortName);
}
