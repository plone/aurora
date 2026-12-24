import { defineMessages } from '../provider/messages';

export const messages = defineMessages({
  title: {
    id: 'controlpanels.undo.title',
    defaultMessage: 'Undo',
  },
  description: {
    id: 'controlpanels.undo.description',
    defaultMessage:
      "Revert the changes saved in the site's transactions. A transaction is undone as a whole, and undoing it can fail when a later transaction changed the same content.",
  },
  filter: {
    id: 'controlpanels.undo.filter',
    defaultMessage: 'User or path',
  },
  filterPlaceholder: {
    id: 'controlpanels.undo.filterPlaceholder',
    defaultMessage: 'For example, admin or /news',
  },
  date: {
    id: 'controlpanels.undo.date',
    defaultMessage: 'Date',
  },
  transactions: {
    id: 'controlpanels.undo.transactions',
    defaultMessage: 'Transactions',
  },
  columnWhat: {
    id: 'controlpanels.undo.columnWhat',
    defaultMessage: 'What',
  },
  columnWho: {
    id: 'controlpanels.undo.columnWho',
    defaultMessage: 'Who',
  },
  columnWhen: {
    id: 'controlpanels.undo.columnWhen',
    defaultMessage: 'When',
  },
  undoBadge: {
    id: 'controlpanels.undo.undoBadge',
    defaultMessage: 'Undo',
  },
  noDescription: {
    id: 'controlpanels.undo.noDescription',
    defaultMessage: 'No description',
  },
  loading: {
    id: 'controlpanels.undo.loading',
    defaultMessage: 'Loading transactions…',
  },
  loadError: {
    id: 'controlpanels.undo.loadError',
    defaultMessage: "The transactions couldn't be loaded.",
  },
  retry: {
    id: 'controlpanels.undo.retry',
    defaultMessage: 'Try again',
  },
  empty: {
    id: 'controlpanels.undo.empty',
    defaultMessage: 'No transactions found.',
  },
  noMatches: {
    id: 'controlpanels.undo.noMatches',
    defaultMessage: 'No transactions match the filters.',
  },
  selected: {
    id: 'controlpanels.undo.selected',
    defaultMessage: '{{count}} selected',
  },
  undo: {
    id: 'controlpanels.undo.undo',
    defaultMessage: 'Undo',
  },
  confirmTitle: {
    id: 'controlpanels.undo.confirmTitle',
    defaultMessage: 'Undo this transaction?',
  },
  confirmTitleMany: {
    id: 'controlpanels.undo.confirmTitleMany',
    defaultMessage: 'Undo {{count}} transactions?',
  },
  confirmDescription: {
    id: 'controlpanels.undo.confirmDescription',
    defaultMessage:
      'The changes saved in the selected transactions are reverted. The undo is saved as a new transaction, which can be undone in turn.',
  },
  confirmSystem: {
    id: 'controlpanels.undo.confirmSystem',
    defaultMessage:
      'Some of them were made by Zope itself, such as the creation of the site. Undoing them can break the site.',
  },
  cancel: {
    id: 'controlpanels.undo.cancel',
    defaultMessage: 'Cancel',
  },
  undone: {
    id: 'controlpanels.undo.undone',
    defaultMessage: 'Transaction undone',
  },
  undoneMany: {
    id: 'controlpanels.undo.undoneMany',
    defaultMessage: '{{count}} transactions undone',
  },
  undoError: {
    id: 'controlpanels.undo.undoError',
    defaultMessage: "The transactions couldn't be undone",
  },
  pages: {
    id: 'controlpanels.undo.pages',
    defaultMessage: 'Transaction pages',
  },
  previousPage: {
    id: 'controlpanels.undo.previousPage',
    defaultMessage: 'Previous page',
  },
  nextPage: {
    id: 'controlpanels.undo.nextPage',
    defaultMessage: 'Next page',
  },
  page: {
    id: 'controlpanels.undo.page',
    defaultMessage: 'Page',
  },
  siteSetup: {
    id: 'controlpanels.undo.siteSetup',
    defaultMessage: 'Site setup',
  },
  filters: {
    id: 'controlpanels.undo.filters',
    defaultMessage: 'Filters',
  },
  selection: {
    id: 'controlpanels.undo.selection',
    defaultMessage: 'Selection',
  },
  selectHint: {
    id: 'controlpanels.undo.selectHint',
    defaultMessage: 'Select transactions to undo them.',
  },
  undoSelected: {
    id: 'controlpanels.undo.undoSelected',
    defaultMessage: 'Undo selected',
  },
  clearSelection: {
    id: 'controlpanels.undo.clearSelection',
    defaultMessage: 'Clear selection',
  },
  clearFilters: {
    id: 'controlpanels.undo.clearFilters',
    defaultMessage: 'Clear filters',
  },
  shown: {
    id: 'controlpanels.undo.shown',
    defaultMessage: '{{first}}–{{last}} of {{total}}',
  },
});
