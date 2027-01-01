import type { Value } from 'platejs';
import { KEYS } from 'platejs';

import {
  migrateLegacyBold,
  migrateLegacyBoldInValue,
} from '../components/editor/plugins/legacy-bold-plugin';
import { migrateLegacyCodeInValue } from '../components/editor/plugins/legacy-code-plugin';
import {
  migrateLegacyItalic,
  migrateLegacyItalicInValue,
} from '../components/editor/plugins/legacy-italic-plugin';
import { migrateLegacyLinksInValueStatic } from '../components/editor/plugins/legacy-link-plugin';
import {
  migrateLegacyStrikethrough,
  migrateLegacyStrikethroughInValue,
} from '../components/editor/plugins/legacy-strikethrough-plugin';
import { migrateLegacyListsInValue } from '../components/editor/plugins/legacy-list-plugin';
import { migrateLegacyBlockquotesInValue } from '../components/editor/plugins/legacy-blockquote-plugin';
import {
  applyNormalizedValue,
  cloneValueToWritable,
} from '../components/editor/plugins/legacy-utils';
import { migrateLegacyBlockWidthsInValue } from './block-width';
import {
  isVoltoCodeBlock,
  migrateVoltoCodeBlock,
  VOLTO_CODE_BLOCK_TYPE,
} from './volto-code-block';

export {
  isVoltoAccordionBlock,
  migrateVoltoAccordionBlock,
  migrateVoltoDescriptionBlock,
  migrateVoltoGridBlock,
  migrateVoltoTableBlock,
  migrateVoltoTextBlock,
  migrateVoltoTocBlock,
  VOLTO_ACCORDION_BLOCK_TYPE,
  VOLTO_DESCRIPTION_BLOCK_TYPE,
  VOLTO_GRID_BLOCK_TYPE,
  VOLTO_TABLE_BLOCK_TYPE,
  VOLTO_TOC_BLOCK_TYPE,
  type MigrateInnerBlock,
} from './volto-blocks';

export {
  migrateLegacyBlockquotesInValue,
  migrateLegacyBold,
  migrateLegacyBoldInValue,
  migrateLegacyBlockWidthsInValue,
  migrateLegacyCodeInValue,
  migrateLegacyItalic,
  migrateLegacyItalicInValue,
  migrateLegacyLinksInValueStatic,
  migrateLegacyStrikethrough,
  migrateLegacyStrikethroughInValue,
  migrateLegacyListsInValue,
  isVoltoCodeBlock,
  migrateVoltoCodeBlock,
  VOLTO_CODE_BLOCK_TYPE,
};

export const normalizeLegacyValue = (value?: Value, linkType = KEYS.link) => {
  if (!value) return value;

  let mutableValue = cloneValueToWritable(value);

  mutableValue = migrateLegacyBoldInValue(mutableValue);
  mutableValue = migrateLegacyItalicInValue(mutableValue);
  mutableValue = migrateLegacyStrikethroughInValue(mutableValue);
  mutableValue = migrateLegacyCodeInValue(mutableValue);
  mutableValue = migrateLegacyLinksInValueStatic(mutableValue, linkType);
  mutableValue = migrateLegacyListsInValue(mutableValue);
  mutableValue = migrateLegacyBlockquotesInValue(mutableValue);

  applyNormalizedValue(value, mutableValue);
  return mutableValue;
};

export const legacyMigrations = {
  migrateLegacyBlockquotesInValue,
  migrateLegacyBold,
  migrateLegacyBoldInValue,
  migrateLegacyCodeInValue,
  migrateLegacyItalic,
  migrateLegacyItalicInValue,
  migrateLegacyStrikethrough,
  migrateLegacyStrikethroughInValue,
  migrateLegacyBlockWidthsInValue,
  migrateLegacyLinksInValueStatic,
  migrateLegacyListsInValue,
  migrateVoltoCodeBlock,
  normalizeLegacyValue,
};
