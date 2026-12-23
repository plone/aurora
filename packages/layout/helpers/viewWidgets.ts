import config from '@plone/registry';
import type { FieldSchema } from '@plone/types';
import type { ComponentType, ReactNode } from 'react';

/** The props of a view widget: it shows a field's value, read-only. */
export interface ViewWidgetProps<TValue = any> {
  /** The field's value, as the content has it. It can be empty. */
  value?: TValue | null;
  className?: string;
  /** Renders the value's text, in place of the text itself. */
  children?: (text: any) => ReactNode;
}

/** A field of a content type's schema, with its name as `id`. */
export type ViewWidgetField = FieldSchema & { id: string };

/**
 * The name of the widget a field gets, from its name, its factory, its widget
 * or its type, as Volto's `getWidget` gives it.
 */
export function getViewWidgetName(field: ViewWidgetField): string {
  if (field.id === 'title') return 'title';
  if (field.id === 'description') return 'description';
  if (field.id === 'subjects') return 'tags';
  switch (field.factory) {
    case 'Choice':
      return 'choices';
    case 'Relation Choice':
      return 'relation';
    case 'Relation List':
      return 'relations';
    case 'Image':
      return 'image';
    case 'File':
      return 'file';
  }
  return field.widget || field.type || field.id;
}

/** The name of a vocabulary, from its URL: what follows `@vocabularies/`. */
const vocabularyName = (vocabulary: unknown): string | undefined => {
  const url = (vocabulary as { '@id'?: unknown } | undefined)?.['@id'];
  return typeof url === 'string' ? url.split('@vocabularies/')[1] : undefined;
};

/**
 * The view widget of a field, from `config.widgets.views`. It looks it up by
 * the field's name, by its vocabulary, by its widget, by its choices or
 * vocabulary, by its type, and falls back to the default view widget.
 *
 * Volto looks up the vocabulary after the widget and the choices, so a view
 * widget registered for a vocabulary is never found for a Choice or List
 * field: Plone Aurora looks it up right after the name.
 */
export function getViewWidget(
  field: ViewWidgetField,
): ComponentType<ViewWidgetProps> {
  const views = config.widgets?.views;
  const byVocabulary = views?.vocabulary as
    Record<string, ComponentType<ViewWidgetProps>> | undefined;
  const vocabulary =
    vocabularyName(field.vocabulary) ??
    vocabularyName(field.widgetOptions?.vocabulary);

  return (
    views?.id?.[field.id] ??
    (vocabulary ? byVocabulary?.[vocabulary] : undefined) ??
    views?.widget?.[getViewWidgetName(field)] ??
    (field.choices || field.vocabulary ? views?.choices : undefined) ??
    (field.type ? views?.type?.[field.type] : undefined) ??
    views?.default
  );
}
