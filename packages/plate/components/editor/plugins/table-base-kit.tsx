import {
  BaseTableCellHeaderPlugin,
  BaseTableCellPlugin,
  BaseTablePlugin,
  BaseTableRowPlugin,
} from '@platejs/table';

import {
  TableCellElementStatic,
  TableCellHeaderElementStatic,
  TableElementStatic,
  TableRowElementStatic,
} from '../../ui/table-node-static';
import { TableAlignPlugin } from './table/table-align';
import { TableCustomWidthPlugin } from './table/table-custom-width';

export const BaseTableKit = [
  // Tables have no indent (`marginLeft`): they start at the text column.
  BaseTablePlugin.configure({
    options: { disableMarginLeft: true },
  }).withComponent(TableElementStatic),
  BaseTableRowPlugin.withComponent(TableRowElementStatic),
  BaseTableCellPlugin.withComponent(TableCellElementStatic),
  BaseTableCellHeaderPlugin.withComponent(TableCellHeaderElementStatic),
  TableCustomWidthPlugin,
  TableAlignPlugin,
];
