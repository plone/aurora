import { beforeAll, describe, expect, it } from 'vitest';
import config from '@plone/registry';
import installWidgets from '../config/widgets';
import {
  ArrayViewWidget,
  BooleanViewWidget,
  DatetimeViewWidget,
  DescriptionViewWidget,
  FileViewWidget,
  RelationsViewWidget,
  RelationViewWidget,
  RichTextViewWidget,
  SelectViewWidget,
  TextViewWidget,
  TitleViewWidget,
  TokenViewWidget,
} from '../components/ViewWidgets';
import { getViewWidget, getViewWidgetName } from './viewWidgets';

describe('getViewWidgetName', () => {
  it('names the widget of the title, description and tags fields', () => {
    expect(getViewWidgetName({ id: 'title', type: 'string' })).toBe('title');
    expect(getViewWidgetName({ id: 'description', type: 'string' })).toBe(
      'description',
    );
    expect(getViewWidgetName({ id: 'subjects', type: 'array' })).toBe('tags');
  });

  it('names the widget of a field by its factory', () => {
    expect(getViewWidgetName({ id: 'kind', factory: 'Choice' })).toBe(
      'choices',
    );
    expect(getViewWidgetName({ id: 'page', factory: 'Relation Choice' })).toBe(
      'relation',
    );
    expect(getViewWidgetName({ id: 'pages', factory: 'Relation List' })).toBe(
      'relations',
    );
    expect(getViewWidgetName({ id: 'photo', factory: 'Image' })).toBe('image');
    expect(getViewWidgetName({ id: 'doc', factory: 'File' })).toBe('file');
  });

  it('falls back to the widget, the type, then the name of the field', () => {
    expect(
      getViewWidgetName({ id: 'text', widget: 'richtext', type: 'object' }),
    ).toBe('richtext');
    expect(getViewWidgetName({ id: 'count', type: 'integer' })).toBe('integer');
    expect(getViewWidgetName({ id: 'other' })).toBe('other');
  });
});

describe('getViewWidget', () => {
  beforeAll(() => {
    installWidgets(config);
  });

  it('finds the view widget of a field by its name', () => {
    expect(getViewWidget({ id: 'file', type: 'object' })).toBe(FileViewWidget);
    expect(getViewWidget({ id: 'relatedItems', type: 'array' })).toBe(
      RelationsViewWidget,
    );
    expect(getViewWidget({ id: 'subjects', type: 'array' })).toBe(
      TokenViewWidget,
    );
  });

  it('finds the view widget of a field by its widget', () => {
    expect(getViewWidget({ id: 'title', type: 'string' })).toBe(
      TitleViewWidget,
    );
    expect(getViewWidget({ id: 'description', type: 'string' })).toBe(
      DescriptionViewWidget,
    );
    expect(
      getViewWidget({ id: 'text', widget: 'richtext', type: 'object' }),
    ).toBe(RichTextViewWidget);
    expect(
      getViewWidget({ id: 'start', widget: 'datetime', type: 'string' }),
    ).toBe(DatetimeViewWidget);
    expect(
      getViewWidget({ id: 'page', factory: 'Relation Choice', type: 'object' }),
    ).toBe(RelationViewWidget);
  });

  it('finds the select view widget for a field with choices or a vocabulary', () => {
    expect(
      getViewWidget({
        id: 'color',
        type: 'unknown',
        choices: [['red', 'Red']],
      }),
    ).toBe(SelectViewWidget);
    expect(
      getViewWidget({
        id: 'language',
        type: 'unknown',
        vocabulary: { '@id': 'http://localhost/@vocabularies/languages' },
      }),
    ).toBe(SelectViewWidget);
  });

  it('finds the view widget of a field by its type', () => {
    expect(getViewWidget({ id: 'flag', type: 'boolean' })).toBe(
      BooleanViewWidget,
    );
    expect(getViewWidget({ id: 'items', type: 'array', widget: 'other' })).toBe(
      ArrayViewWidget,
    );
  });

  it('falls back to the default view widget', () => {
    expect(getViewWidget({ id: 'count', type: 'integer' })).toBe(
      TextViewWidget,
    );
  });

  it('keeps a view widget registered before', () => {
    const Custom = () => null;
    const views = config.widgets.views;
    config.widgets.views = { ...views, id: { ...views.id, file: Custom } };
    try {
      installWidgets(config);
      expect(getViewWidget({ id: 'file', type: 'object' })).toBe(Custom);
    } finally {
      config.widgets.views = views;
    }
  });

  it('finds a view widget registered for the vocabulary of a Choice or List field', () => {
    const Languages = () => null;
    const views = config.widgets.views;
    config.widgets.views = {
      ...views,
      vocabulary: {
        'plone.app.vocabularies.SupportedContentLanguages': Languages,
      },
    };
    const vocabulary = {
      '@id':
        'http://localhost/@vocabularies/plone.app.vocabularies.SupportedContentLanguages',
    };
    try {
      expect(
        getViewWidget({
          id: 'language',
          type: 'string',
          factory: 'Choice',
          vocabulary,
        }),
      ).toBe(Languages);
      expect(
        getViewWidget({
          id: 'languages',
          type: 'array',
          factory: 'List',
          widgetOptions: { vocabulary },
        }),
      ).toBe(Languages);
    } finally {
      config.widgets.views = views;
    }
  });
});
