import {
  TableCellHeaderPlugin,
  TableCellPlugin,
  TablePlugin,
  TableRowPlugin,
} from '@platejs/table/react';

import {
  TableCellElement,
  TableCellHeaderElement,
  TableElement,
  TableRowElement,
} from '../../ui/table-node';
import { TableAlignPlugin } from './table/table-align';
import { TableCalcPlugin } from './table/table-calc-plugin';
import { TableCustomWidthPlugin } from './table/table-custom-width';
import { TableKeysPlugin } from './table/table-keys-plugin';
import { PastedTableWidthPlugin } from './table/table-width-plugin';

export const TableKit = [
  // Tables have no indent (`marginLeft`): they start at the text column.
  TablePlugin.configure({
    options: { disableMarginLeft: true },
  }).withComponent(TableElement),
  TableRowPlugin.withComponent(TableRowElement),
  TableCellPlugin.withComponent(TableCellElement),
  TableCellHeaderPlugin.withComponent(TableCellHeaderElement),
  TableKeysPlugin,
  TableCalcPlugin,
  PastedTableWidthPlugin,
  TableCustomWidthPlugin,
  TableAlignPlugin,
];
