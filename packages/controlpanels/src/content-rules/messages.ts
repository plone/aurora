import { defineMessages } from '../provider/messages';

export const messages = defineMessages({
  title: {
    id: 'controlpanels.contentRules.title',
    defaultMessage: 'Content rules',
  },
  description: {
    id: 'controlpanels.contentRules.description',
    defaultMessage:
      'Rules do something for you when content changes: send an email, move a page, publish it.',
  },
  addRule: {
    id: 'controlpanels.contentRules.addRule',
    defaultMessage: 'Add rule',
  },
  siteSetup: {
    id: 'controlpanels.contentRules.siteSetup',
    defaultMessage: 'Site setup',
  },
  filter: {
    id: 'controlpanels.contentRules.filter',
    defaultMessage: 'Filter rules',
  },
  filterPlaceholder: {
    id: 'controlpanels.contentRules.filterPlaceholder',
    defaultMessage: 'Name, action or place',
  },
  show: {
    id: 'controlpanels.contentRules.show',
    defaultMessage: 'Show',
  },
  showAll: {
    id: 'controlpanels.contentRules.showAll',
    defaultMessage: 'All {{count}}',
  },
  showAttention: {
    id: 'controlpanels.contentRules.showAttention',
    defaultMessage: 'Need attention {{count}}',
  },
  showOff: {
    id: 'controlpanels.contentRules.showOff',
    defaultMessage: 'Off {{count}}',
  },
  columnRule: {
    id: 'controlpanels.contentRules.columnRule',
    defaultMessage: 'Rule',
  },
  columnWhat: {
    id: 'controlpanels.contentRules.columnWhat',
    defaultMessage: 'What it does',
  },
  columnWhere: {
    id: 'controlpanels.contentRules.columnWhere',
    defaultMessage: 'Where',
  },
  columnOn: {
    id: 'controlpanels.contentRules.columnOn',
    defaultMessage: 'On',
  },
  columnActions: {
    id: 'controlpanels.contentRules.columnActions',
    defaultMessage: 'Actions',
  },
  loading: {
    id: 'controlpanels.contentRules.loading',
    defaultMessage: 'Loading…',
  },
  loadError: {
    id: 'controlpanels.contentRules.loadError',
    defaultMessage: "The rules couldn't be loaded.",
  },
  retry: {
    id: 'controlpanels.contentRules.retry',
    defaultMessage: 'Try again',
  },
  noMatches: {
    id: 'controlpanels.contentRules.noMatches',
    defaultMessage: 'No rules match.',
  },
  empty: {
    id: 'controlpanels.contentRules.empty',
    defaultMessage: 'There are no rules yet.',
  },
  ifSummary: {
    id: 'controlpanels.contentRules.ifSummary',
    defaultMessage: 'If {{conditions}}',
  },
  thenSummary: {
    id: 'controlpanels.contentRules.thenSummary',
    defaultMessage: 'Then {{actions}}',
  },
  wholeSite: {
    id: 'controlpanels.contentRules.wholeSite',
    defaultMessage: 'Whole site',
  },
  morePlaces: {
    id: 'controlpanels.contentRules.morePlaces',
    defaultMessage: 'and {{count}} more',
  },
  actionsFor: {
    id: 'controlpanels.contentRules.actionsFor',
    defaultMessage: 'Actions for {{title}}',
  },
  edit: {
    id: 'controlpanels.contentRules.edit',
    defaultMessage: 'Edit',
  },
  delete: {
    id: 'controlpanels.contentRules.delete',
    defaultMessage: 'Delete',
  },
  ruleOn: {
    id: 'controlpanels.contentRules.ruleOn',
    defaultMessage: '{{title}}: on',
  },
  siteSwitch: {
    id: 'controlpanels.contentRules.siteSwitch',
    defaultMessage: 'Run content rules on this site',
  },
  siteSwitchHelp: {
    id: 'controlpanels.contentRules.siteSwitchHelp',
    defaultMessage: 'When off, no rule runs, whatever its own switch says.',
  },
  statusOff: {
    id: 'controlpanels.contentRules.statusOff',
    defaultMessage: 'Off',
  },
  statusNoPlace: {
    id: 'controlpanels.contentRules.statusNoPlace',
    defaultMessage: 'No place',
  },
  statusNoActions: {
    id: 'controlpanels.contentRules.statusNoActions',
    defaultMessage: 'No actions',
  },
  statusPaused: {
    id: 'controlpanels.contentRules.statusPaused',
    defaultMessage: 'Paused',
  },
  statusRunning: {
    id: 'controlpanels.contentRules.statusRunning',
    defaultMessage: 'Running',
  },
  statusOffHelp: {
    id: 'controlpanels.contentRules.statusOffHelp',
    defaultMessage:
      'This rule is off, so it does nothing yet. Turn it on when it is ready.',
  },
  statusNoPlaceHelp: {
    id: 'controlpanels.contentRules.statusNoPlaceHelp',
    defaultMessage:
      "This rule is on, but it can't run: add the place where it applies.",
  },
  statusNoActionsHelp: {
    id: 'controlpanels.contentRules.statusNoActionsHelp',
    defaultMessage: 'This rule is on, but it does nothing: add an action.',
  },
  statusPausedHelp: {
    id: 'controlpanels.contentRules.statusPausedHelp',
    defaultMessage:
      "This rule is on, but it isn't active in any of its places.",
  },
  statusRunningHelp: {
    id: 'controlpanels.contentRules.statusRunningHelp',
    defaultMessage: 'This rule runs in: {{places}}.',
  },
  saveError: {
    id: 'controlpanels.contentRules.saveError',
    defaultMessage: "The change couldn't be saved",
  },
  created: {
    id: 'controlpanels.contentRules.created',
    defaultMessage: '{{title}} created',
  },
  deleted: {
    id: 'controlpanels.contentRules.deleted',
    defaultMessage: '{{title}} deleted',
  },
  saved: {
    id: 'controlpanels.contentRules.saved',
    defaultMessage: 'Changes saved',
  },
  addTitle: {
    id: 'controlpanels.contentRules.addTitle',
    defaultMessage: 'Add rule',
  },
  addHelp: {
    id: 'controlpanels.contentRules.addHelp',
    defaultMessage:
      'Next, you choose what the rule does. It stays off until you turn it on.',
  },
  name: {
    id: 'controlpanels.contentRules.name',
    defaultMessage: 'Name',
  },
  namePlaceholder: {
    id: 'controlpanels.contentRules.namePlaceholder',
    defaultMessage: 'Tell the press team about news',
  },
  when: {
    id: 'controlpanels.contentRules.when',
    defaultMessage: 'When',
  },
  whenHelp: {
    id: 'controlpanels.contentRules.whenHelp',
    defaultMessage: "This can't be changed later.",
  },
  chooseEvent: {
    id: 'controlpanels.contentRules.chooseEvent',
    defaultMessage: 'Choose what starts the rule',
  },
  where: {
    id: 'controlpanels.contentRules.where',
    defaultMessage: 'Where',
  },
  siteEventHelp: {
    id: 'controlpanels.contentRules.siteEventHelp',
    defaultMessage: 'Events about users happen on the whole site.',
  },
  create: {
    id: 'controlpanels.contentRules.create',
    defaultMessage: 'Create rule',
  },
  cancel: {
    id: 'controlpanels.contentRules.cancel',
    defaultMessage: 'Cancel',
  },
  groupContent: {
    id: 'controlpanels.contentRules.groupContent',
    defaultMessage: 'Content',
  },
  groupComments: {
    id: 'controlpanels.contentRules.groupComments',
    defaultMessage: 'Comments',
  },
  groupUsers: {
    id: 'controlpanels.contentRules.groupUsers',
    defaultMessage: 'Users',
  },
  groupOther: {
    id: 'controlpanels.contentRules.groupOther',
    defaultMessage: 'Other',
  },
  eventAdded: {
    id: 'controlpanels.contentRules.eventAdded',
    defaultMessage: 'Content is added',
  },
  eventModified: {
    id: 'controlpanels.contentRules.eventModified',
    defaultMessage: 'Content is changed',
  },
  eventWorkflow: {
    id: 'controlpanels.contentRules.eventWorkflow',
    defaultMessage: 'The workflow state changes',
  },
  eventCopied: {
    id: 'controlpanels.contentRules.eventCopied',
    defaultMessage: 'Content is copied',
  },
  eventRemoved: {
    id: 'controlpanels.contentRules.eventRemoved',
    defaultMessage: 'Content is removed',
  },
  eventCommentAdded: {
    id: 'controlpanels.contentRules.eventCommentAdded',
    defaultMessage: 'A comment is added',
  },
  eventCommentRemoved: {
    id: 'controlpanels.contentRules.eventCommentRemoved',
    defaultMessage: 'A comment is removed',
  },
  eventReplyAdded: {
    id: 'controlpanels.contentRules.eventReplyAdded',
    defaultMessage: 'A reply to a comment is added',
  },
  eventReplyRemoved: {
    id: 'controlpanels.contentRules.eventReplyRemoved',
    defaultMessage: 'A reply to a comment is removed',
  },
  eventUserCreated: {
    id: 'controlpanels.contentRules.eventUserCreated',
    defaultMessage: 'A user is created',
  },
  eventUserLoggedIn: {
    id: 'controlpanels.contentRules.eventUserLoggedIn',
    defaultMessage: 'A user logs in',
  },
  eventUserLoggedOut: {
    id: 'controlpanels.contentRules.eventUserLoggedOut',
    defaultMessage: 'A user logs out',
  },
  eventUserRemoved: {
    id: 'controlpanels.contentRules.eventUserRemoved',
    defaultMessage: 'A user is removed',
  },
  back: {
    id: 'controlpanels.contentRules.back',
    defaultMessage: 'Content rules',
  },
  notFound: {
    id: 'controlpanels.contentRules.notFound',
    defaultMessage: "This rule couldn't be loaded.",
  },
  editDetails: {
    id: 'controlpanels.contentRules.editDetails',
    defaultMessage: 'Edit name and description',
  },
  ruleDescription: {
    id: 'controlpanels.contentRules.ruleDescription',
    defaultMessage: 'Description',
  },
  save: {
    id: 'controlpanels.contentRules.save',
    defaultMessage: 'Save',
  },
  ruleSwitch: {
    id: 'controlpanels.contentRules.ruleSwitch',
    defaultMessage: 'Rule is on',
  },
  if: {
    id: 'controlpanels.contentRules.if',
    defaultMessage: 'If',
  },
  ifHelp: {
    id: 'controlpanels.contentRules.ifHelp',
    defaultMessage:
      'All of these must be true. Without conditions, the rule always runs.',
  },
  noConditions: {
    id: 'controlpanels.contentRules.noConditions',
    defaultMessage: 'No conditions: it always runs.',
  },
  addCondition: {
    id: 'controlpanels.contentRules.addCondition',
    defaultMessage: 'Add condition',
  },
  then: {
    id: 'controlpanels.contentRules.then',
    defaultMessage: 'Then',
  },
  thenHelp: {
    id: 'controlpanels.contentRules.thenHelp',
    defaultMessage: 'These run in order.',
  },
  noActions: {
    id: 'controlpanels.contentRules.noActions',
    defaultMessage: 'No actions yet. A rule needs at least one.',
  },
  addAction: {
    id: 'controlpanels.contentRules.addAction',
    defaultMessage: 'Add action',
  },
  moveUp: {
    id: 'controlpanels.contentRules.moveUp',
    defaultMessage: 'Move {{title}} up',
  },
  moveDown: {
    id: 'controlpanels.contentRules.moveDown',
    defaultMessage: 'Move {{title}} down',
  },
  editElement: {
    id: 'controlpanels.contentRules.editElement',
    defaultMessage: 'Edit {{title}}',
  },
  removeElement: {
    id: 'controlpanels.contentRules.removeElement',
    defaultMessage: 'Remove {{title}}',
  },
  elementAdded: {
    id: 'controlpanels.contentRules.elementAdded',
    defaultMessage: '{{title}} added',
  },
  elementRemoved: {
    id: 'controlpanels.contentRules.elementRemoved',
    defaultMessage: '{{title}} removed',
  },
  elementLoadError: {
    id: 'controlpanels.contentRules.elementLoadError',
    defaultMessage: "The settings couldn't be loaded.",
  },
  add: {
    id: 'controlpanels.contentRules.add',
    defaultMessage: 'Add',
  },
  fieldRequired: {
    id: 'controlpanels.contentRules.fieldRequired',
    defaultMessage: 'This is required.',
  },
  chooseValue: {
    id: 'controlpanels.contentRules.chooseValue',
    defaultMessage: 'Choose…',
  },
  addValue: {
    id: 'controlpanels.contentRules.addValue',
    defaultMessage: 'Type to find, then choose',
  },
  mailVariables: {
    id: 'controlpanels.contentRules.mailVariables',
    defaultMessage:
      'You can use values of the item, such as ${title}, ${absolute_url}, ${review_state_title} or ${user_fullname}.',
  },
  folderPlaceholder: {
    id: 'controlpanels.contentRules.folderPlaceholder',
    defaultMessage: 'Search for a folder',
  },
  whereHelp: {
    id: 'controlpanels.contentRules.whereHelp',
    defaultMessage: 'The rule runs for content in these places.',
  },
  whereSiteHelp: {
    id: 'controlpanels.contentRules.whereSiteHelp',
    defaultMessage: 'Events about users only reach rules on the whole site.',
  },
  addPlace: {
    id: 'controlpanels.contentRules.addPlace',
    defaultMessage: 'Add a place',
  },
  addWholeSite: {
    id: 'controlpanels.contentRules.addWholeSite',
    defaultMessage: 'Add the whole site',
  },
  noPlaces: {
    id: 'controlpanels.contentRules.noPlaces',
    defaultMessage: "No places yet. The rule can't run until it has one.",
  },
  activeHere: {
    id: 'controlpanels.contentRules.activeHere',
    defaultMessage: 'Active here',
  },
  includeSubfolders: {
    id: 'controlpanels.contentRules.includeSubfolders',
    defaultMessage: 'Include subfolders',
  },
  removePlace: {
    id: 'controlpanels.contentRules.removePlace',
    defaultMessage: 'Remove {{title}}',
  },
  placeAdded: {
    id: 'controlpanels.contentRules.placeAdded',
    defaultMessage: 'Now in {{title}}',
  },
  placeRemoved: {
    id: 'controlpanels.contentRules.placeRemoved',
    defaultMessage: 'No longer in {{title}}',
  },
  activeIn: {
    id: 'controlpanels.contentRules.activeIn',
    defaultMessage: '{{title}}: active here',
  },
  subfoldersOf: {
    id: 'controlpanels.contentRules.subfoldersOf',
    defaultMessage: '{{title}}: include subfolders',
  },
  placesError: {
    id: 'controlpanels.contentRules.placesError',
    defaultMessage: "The places couldn't be loaded.",
  },
  options: {
    id: 'controlpanels.contentRules.options',
    defaultMessage: 'Options',
  },
  stop: {
    id: 'controlpanels.contentRules.stop',
    defaultMessage: 'Stop other rules after this one',
  },
  stopHelp: {
    id: 'controlpanels.contentRules.stopHelp',
    defaultMessage:
      'No other rule runs for the same event once this one has run.',
  },
  cascading: {
    id: 'controlpanels.contentRules.cascading',
    defaultMessage: 'Let its actions start other rules',
  },
  cascadingHelp: {
    id: 'controlpanels.contentRules.cascadingHelp',
    defaultMessage:
      'For example, a rule for moved content also runs when this rule moves it. Two rules can keep starting each other.',
  },
  deleteTitle: {
    id: 'controlpanels.contentRules.deleteTitle',
    defaultMessage: 'Delete {{title}}?',
  },
  deleteHelp: {
    id: 'controlpanels.contentRules.deleteHelp',
    defaultMessage: "It stops running everywhere, and it can't be restored.",
  },
  deleteConfirm: {
    id: 'controlpanels.contentRules.deleteConfirm',
    defaultMessage: 'Delete rule',
  },
  placeTitle: {
    id: 'controlpanels.contentRules.placeTitle',
    defaultMessage: 'Rules in {{title}}',
  },
  placeTitleSite: {
    id: 'controlpanels.contentRules.placeTitleSite',
    defaultMessage: 'Rules on the whole site',
  },
  placeDescription: {
    id: 'controlpanels.contentRules.placeDescription',
    defaultMessage: 'These rules run for content in this place.',
  },
  allRules: {
    id: 'controlpanels.contentRules.allRules',
    defaultMessage: 'All content rules',
  },
  rulesHere: {
    id: 'controlpanels.contentRules.rulesHere',
    defaultMessage: 'Set here',
  },
  noRulesHere: {
    id: 'controlpanels.contentRules.noRulesHere',
    defaultMessage: 'No rules are set here.',
  },
  inherited: {
    id: 'controlpanels.contentRules.inherited',
    defaultMessage: 'From folders above',
  },
  inheritedFrom: {
    id: 'controlpanels.contentRules.inheritedFrom',
    defaultMessage: 'From {{place}}',
  },
  newRuleHere: {
    id: 'controlpanels.contentRules.newRuleHere',
    defaultMessage: 'New rule here',
  },
  addExisting: {
    id: 'controlpanels.contentRules.addExisting',
    defaultMessage: 'Add an existing rule',
  },
  ruleIsOff: {
    id: 'controlpanels.contentRules.ruleIsOff',
    defaultMessage: 'The rule itself is off, so it runs nowhere.',
  },
});
