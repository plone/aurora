import type { ElementField, ElementSchema, ElementValues } from './types';

/** How a condition's or action's setting is edited. */
export type FieldControl =
  | { kind: 'text' | 'textarea' | 'number' | 'boolean' | 'folder' }
  | { kind: 'choice'; choices: Array<{ id: string; title: string }> }
  | { kind: 'vocabulary' | 'multiple'; vocabulary: string };

const vocabularyName = (field?: { vocabulary?: { '@id': string } }) =>
  decodeURIComponent(
    field?.vocabulary?.['@id'].match(/\/@vocabularies\/([^?]+)/)?.[1] ?? '',
  );

/**
 * The control for a setting, from its schema. A choice whose source the
 * backend can't list is a folder: Plone's actions only use those to pick the
 * folder to copy or move to.
 */
export function fieldControl(field: ElementField): FieldControl {
  if (field.type === 'boolean') return { kind: 'boolean' };
  if (field.type === 'integer' || field.type === 'number') {
    return { kind: 'number' };
  }
  if (field.type === 'array') {
    const vocabulary = vocabularyName(field.items);
    return vocabulary ? { kind: 'multiple', vocabulary } : { kind: 'text' };
  }
  if (field.choices) {
    return {
      kind: 'choice',
      choices: field.choices.map(([id, title]) => ({ id, title: title ?? id })),
    };
  }
  const vocabulary = vocabularyName(field);
  if (vocabulary) return { kind: 'vocabulary', vocabulary };
  if (field.vocabulary) return { kind: 'folder' };
  return { kind: field.widget === 'textarea' ? 'textarea' : 'text' };
}

/** The values a new condition or action starts with. */
export const defaultValues = (schema: ElementSchema): ElementValues =>
  Object.fromEntries(
    Object.entries(schema.properties).flatMap(([name, field]) =>
      field.default === undefined || field.default === null
        ? []
        : [[name, field.default]],
    ),
  );

/** The required settings without a value. The backend doesn't check them. */
export const missingFields = (
  schema: ElementSchema,
  values: ElementValues,
): string[] =>
  schema.required.filter((name) => {
    const value = values[name];
    return (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '') ||
      (Array.isArray(value) && value.length === 0)
    );
  });

/**
 * Plone titles workflow states and transitions "Publish [publish]". The id
 * only helps when two have the same title.
 */
export function termTitles<T extends { id: string; title: string }>(
  terms: T[],
): T[] {
  const short = (term: T) =>
    term.title.endsWith(` [${term.id}]`)
      ? term.title.slice(0, -` [${term.id}]`.length)
      : term.title;
  const count = new Map<string, number>();
  for (const term of terms) {
    count.set(short(term), (count.get(short(term)) ?? 0) + 1);
  }
  return terms.map((term) =>
    count.get(short(term)) === 1 ? { ...term, title: short(term) } : term,
  );
}
