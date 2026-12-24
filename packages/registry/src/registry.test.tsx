import React from 'react';
import config, { routeId } from './index';
import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest';
import type { WidgetsConfig } from '@plone/types';

const MockDefaultWidget = () => <div data-testid="default-widget">Default</div>;
const MockTextWidget = () => <input type="text" data-testid="text-widget" />;
const MockChoiceWidget = () => <select data-testid="choice-widget" />;
const MockVocabWidget = () => <div data-testid="vocab-widget">Vocab</div>;

beforeEach(() => {
  config.set('components', {
    Toolbar: { component: 'this is the Toolbar component' },
    'Toolbar.Types': { component: 'this is the Types component' },
    'Teaser|News Item': { component: 'This is the News Item Teaser component' },
  });
  config.set('slots', {});
  config.set('utilities', {});
  config.set('widgets', {
    default: { default: MockDefaultWidget },
    id: {
      title: MockTextWidget,
    },
    widget: {
      special: MockChoiceWidget,
    },
    vocabulary: {
      my_vocab: MockVocabWidget,
    },
    factory: {},
    type: {},
    choices: MockChoiceWidget,
    views: {},
  });
});

describe('Component registry', () => {
  it('get a component', () => {
    expect(config.getComponent('Toolbar').component).toEqual(
      'this is the Toolbar component',
    );
  });
  it('get a component with context', () => {
    expect(
      config.getComponent({ name: 'Teaser', dependencies: 'News Item' })
        .component,
    ).toEqual('This is the News Item Teaser component');
  });
  it('get components with dots (as an object)', () => {
    expect(config.getComponent({ name: 'Toolbar.Types' }).component).toEqual(
      'this is the Types component',
    );
  });
  it('get components with | and spaces (as a string)', () => {
    expect(config.getComponent('Teaser|News Item').component).toEqual(
      'This is the News Item Teaser component',
    );
  });
  it('resolves unexistent component (as a string)', () => {
    expect(config.getComponent('Toolbar.Doh').component).toEqual(undefined);
    expect(config.getComponent('Toolbar.Doh')).toEqual({});
  });
  it('registers and gets a component by name (as string)', () => {
    config.registerComponent({
      name: 'Toolbar.Bar',
      component: 'this is a Bar component',
    });
    expect(config.getComponent('Toolbar.Bar').component).toEqual(
      'this is a Bar component',
    );
  });
  it('registers and gets a component by name (as an object)', () => {
    config.registerComponent({
      name: 'Toolbar.Bar',
      component: 'this is a Bar component',
    });
    expect(config.getComponent({ name: 'Toolbar.Bar' }).component).toEqual(
      'this is a Bar component',
    );
  });
  it('registers and gets a component by name (as an object) - check displayName', () => {
    config.registerComponent({
      name: 'Toolbar.Bar',
      component: () => <div>Hello</div>,
    });
    expect(config.getComponent('Toolbar.Bar').component.displayName).toEqual(
      'Toolbar.Bar',
    );
  });
  it('registers and gets a component by name (as an object) - check displayName if it has already one, it does not overwrite it', () => {
    const TestComponent = () => <div>Hello</div>;
    TestComponent.displayName = 'DisplayNameAlreadySet';
    config.registerComponent({
      name: 'Toolbar.Bar',
      component: TestComponent,
    });

    expect(config.getComponent('Toolbar.Bar').component.displayName).toEqual(
      'DisplayNameAlreadySet',
    );
  });
  it('registers and gets a component by name (as an object) - check displayName - do not break if it is a normal function', () => {
    function myFunction() {
      return 'true';
    }

    config.registerComponent({
      name: 'Toolbar.Bar',
      component: myFunction,
    });
    expect(config.getComponent('Toolbar.Bar').component.displayName).toEqual(
      'Toolbar.Bar',
    );
  });
  it('registers a component by name with dependencies', () => {
    config.registerComponent({
      name: 'Toolbar.Bar',
      component: 'this is a Bar component',
      dependencies: 'News Item',
    });
    expect(
      config.getComponent({ name: 'Toolbar.Bar', dependencies: 'News Item' })
        .component,
    ).toEqual('this is a Bar component');
  });
  it('registers a component by name with dependencies array', () => {
    config.registerComponent({
      name: 'Toolbar.Bar',
      component: 'this is a Bar component',
      dependencies: ['News Item', 'StringFieldWidget'],
    });
    expect(
      config.getComponent({
        name: 'Toolbar.Bar',
        dependencies: ['News Item', 'StringFieldWidget'],
      }).component,
    ).toEqual('this is a Bar component');
  });
});

describe('Slots registry', () => {
  afterEach(() => {
    config.set('slots', {});
  });

  // type Predicate = (predicateValues: unknown) = (predicateValues, args) => boolean
  const RouteConditionTrue = (route: string) => () => true;
  const RouteConditionFalse = (route: string) => () => false;
  const ContentTypeConditionTrue = (contentType: string[]) => () => true;
  const ContentTypeConditionFalse = (contentType: string[]) => () => false;

  it('registers a single slot component with no predicate', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with no predicate',
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with no predicate',
    );
  });

  it('registers two slot component with no predicate and the same name, the latter wins', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with no predicate',
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component:
        'this is a toolbar component with no predicate overriding the above one',
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with no predicate overriding the above one',
    );
  });

  it('registers two slot components with predicates - registered components order is respected', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component:
        'this is a toolbar component with only a truth-ish route condition',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a Bar component with a false predicate and one true',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with only a truth-ish route condition',
    );
  });

  it('registers two slot components with predicates - All registered components predicates are truthy, the last one registered wins', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component:
        'this is a toolbar component with only a truth-ish route condition',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two truth-ish predicates',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with two truth-ish predicates',
    );
  });

  it('registers two slot components with predicates - No registered component have a truthy predicate', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    expect(config.getSlot('toolbar', {})).toEqual([]);
  });

  it('registers two slot components one without predicates - registered component with predicates are truthy, the last one registered wins', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with no predicate',
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two truth-ish predicates',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with two truth-ish predicates',
    );
  });

  it('registers two slot components one without predicates - registered components predicates are falsy, the one with no predicates wins', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with no predicate',
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two truth-ish predicates',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with no predicate',
    );
  });

  it('registers two slot components one without predicates - registered components predicates are truthy, the one with predicates wins', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two truth-ish predicates',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with no predicate',
    });

    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar component with two truth-ish predicates',
    );
  });

  it('registers 2 + 2 slot components with predicates - No registered component have a truthy predicate', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });
    expect(config.getSlot('toolbar', {})).toEqual([]);
  });

  it('registers 2 + 2 slot components with predicates - One truthy predicate per set', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });
    expect(config.getSlot('toolbar', {})![0].component).toEqual(
      'this is a toolbar save component with a true predicate',
    );
    expect(config.getSlot('toolbar', {})![1].component).toEqual(
      'this is a toolbar edit component with true predicate',
    );
  });

  it('getSlotComponents - registers 2 + 2 slot components with predicates', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });
    expect(config.getSlotComponents('toolbar').length).toEqual(2);
    expect(config.getSlotComponents('toolbar')).toEqual(['save', 'edit']);
  });

  it('getSlotComponent - registers 2 + 2 slot components with predicates', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });
    expect(config.getSlotComponent('toolbar', 'save').length).toEqual(2);
    expect(config.getSlotComponent('toolbar', 'save')[0].component).toEqual(
      'this is a toolbar save component with a true predicate',
    );
  });

  it('reorderSlotComponent - position', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });
    expect(config.getSlotComponent('toolbar', 'save').length).toEqual(2);
    expect(config.getSlotComponent('toolbar', 'save')[0].component).toEqual(
      'this is a toolbar save component with a true predicate',
    );
    config.reorderSlotComponent({ slot: 'toolbar', name: 'save', position: 1 });
    expect(config.getSlotComponents('toolbar')).toEqual(['edit', 'save']);
  });

  it('reorderSlotComponent - after (target after origin)', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: '1',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '2',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '3',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '4',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: '1',
      action: 'after',
      target: '3',
    });
    expect(config.getSlotComponents('toolbar')).toEqual(['2', '3', '1', '4']);
  });

  it('reorderSlotComponent - after (target before origin)', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: '1',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '2',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '3',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '4',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
    // Reorder Slot with original position 1 before Slot with position 3
    // Before reordering the positions should be ["1", "2", "3", "4"]
    // After the reordering the positions should be ["2", "1", "3", "4"]
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: '3',
      action: 'after',
      target: '1',
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '3', '2', '4']);
  });

  it('reorderSlotComponent - after (target = origin)', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: '1',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '2',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '3',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '4',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
    // Reorder Slot with original position 1 before Slot with position 3
    // Before reordering the positions should be ["1", "2", "3", "4"]
    // After the reordering the positions should be ["2", "1", "3", "4"]
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: '3',
      action: 'after',
      target: '3',
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
  });

  it('reorderSlotComponent - before (target before origin)', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: '1',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '2',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '3',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '4',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
    // Reorder Slot with original position 4 before Slot with position 3
    // Before reordering the positions should be ["1", "2", "3", "4"]
    // After the reordering the positions should be ["1", "2", "4", "3 "]
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: '3',
      action: 'before',
      target: '1',
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['3', '1', '2', '4']);
  });

  it('reorderSlotComponent - before (target after origin)', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: '1',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '2',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '3',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '4',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
    // Reorder Slot with original position 1 before Slot with position 3
    // Before reordering the positions should be ["1", "2", "3", "4"]
    // After the reordering the positions should be ["2", "1", "3", "4"]
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: '1',
      action: 'before',
      target: '3',
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['2', '1', '3', '4']);
  });

  it('reorderSlotComponent - before (target = origin)', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: '1',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '2',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '3',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: '4',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
    // Reorder Slot with original position 4 before Slot with position 3
    // Before reordering the positions should be ["1", "2", "3", "4"]
    // After the reordering the positions should be ["1", "2", "4", "3 "]
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: '3',
      action: 'before',
      target: '3',
    });

    expect(config.getSlotComponents('toolbar')).toEqual(['1', '2', '3', '4']);
  });

  it('reorderSlotComponent - last', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'cancel',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'bold',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponents('toolbar')).toEqual([
      'save',
      'edit',
      'cancel',
      'bold',
    ]);
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: 'save',
      action: 'last',
    });
    expect(config.getSlotComponents('toolbar')).toEqual([
      'edit',
      'cancel',
      'bold',
      'save',
    ]);
  });

  it('reorderSlotComponent - first', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'cancel',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'bold',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponents('toolbar')).toEqual([
      'save',
      'edit',
      'cancel',
      'bold',
    ]);
    config.reorderSlotComponent({
      slot: 'toolbar',
      name: 'bold',
      action: 'first',
    });
    expect(config.getSlotComponents('toolbar')).toEqual([
      'bold',
      'save',
      'edit',
      'cancel',
    ]);
  });

  it('unRegisterSlotComponent - remove one registered slot', () => {
    config.registerSlotComponent({
      name: 'Colophon',
      slot: 'postFooter',
      component: 'The colophon component',
    });

    expect(config.getSlotComponent('postFooter', 'Colophon').length).toEqual(1);
    expect(
      config.getSlotComponent('postFooter', 'Colophon')[0].component,
    ).toEqual('The colophon component');
    config.unRegisterSlotComponent('postFooter', 'Colophon', 0);
    expect(config.getSlotComponent('postFooter', 'Colophon').length).toEqual(0);

    expect(config.getSlotComponents('postFooter')).toEqual([]);
  });

  it('unRegisterSlotComponent - remove one registered slot, then re-register it', () => {
    config.registerSlotComponent({
      name: 'Colophon',
      slot: 'postFooter',
      component: 'The colophon component',
    });

    expect(config.getSlotComponent('postFooter', 'Colophon').length).toEqual(1);
    expect(
      config.getSlotComponent('postFooter', 'Colophon')[0].component,
    ).toEqual('The colophon component');
    config.unRegisterSlotComponent('postFooter', 'Colophon', 0);
    expect(config.getSlotComponent('postFooter', 'Colophon').length).toEqual(0);

    expect(config.getSlotComponents('postFooter')).toEqual([]);

    config.registerSlotComponent({
      name: 'Colophon',
      slot: 'postFooter',
      component: 'The colophon component',
    });

    expect(config.getSlotComponent('postFooter', 'Colophon').length).toEqual(1);
    expect(
      config.getSlotComponent('postFooter', 'Colophon')[0].component,
    ).toEqual('The colophon component');
  });

  it('unRegisterSlotComponent - registers 2 + 2 slot components with predicates', () => {
    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar save component with a true predicate',
      predicates: [RouteConditionTrue('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: 'this is a toolbar component with two false predicate',
      predicates: [
        RouteConditionFalse('/folder/path'),
        ContentTypeConditionFalse(['News Item']),
      ],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar component with a false predicate',
      predicates: [RouteConditionFalse('/de')],
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'edit',
      component: 'this is a toolbar edit component with true predicate',
      predicates: [
        RouteConditionTrue('/folder/path'),
        ContentTypeConditionTrue(['News Item']),
      ],
    });

    expect(config.getSlotComponent('toolbar', 'save').length).toEqual(2);
    expect(config.getSlotComponent('toolbar', 'save')[0].component).toEqual(
      'this is a toolbar save component with a true predicate',
    );

    config.unRegisterSlotComponent('toolbar', 'save', 1);

    expect(config.getSlotComponent('toolbar', 'save').length).toEqual(1);
    expect(config.getSlotComponent('toolbar', 'save')[0].component).toEqual(
      'this is a toolbar save component with a true predicate',
    );
  });

  // The next one fixes the issue when HMR kicks in and tries to register the same component again
  it('registerSlotComponent - registers the same named slot component twice, does not break', () => {
    const TestComponent = () => <div>Hello</div>;

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: TestComponent,
    });

    config.registerSlotComponent({
      slot: 'toolbar',
      name: 'save',
      component: TestComponent,
    });
  });
});

describe('Utilities registry', () => {
  afterEach(() => {
    config.set('utilities', {});
  });

  it('registers a simple utility', () => {
    config.registerUtility({
      name: 'url',
      type: 'validator',
      method: () => 'this is a simple validator utility',
    });

    expect(
      config.getUtility({ name: 'url', type: 'validator' }).method(),
    ).toEqual('this is a simple validator utility');
  });

  it('trying to get an unregistered utility type returns undefined', () => {
    expect(config.getUtility({ name: 'Something', type: 'schema' })).toEqual(
      {},
    );
    expect(
      config.getUtility({ name: 'Something', type: 'schema' }).method,
    ).toEqual(undefined);
  });

  it('trying to get an undefined utility name returns undefined', () => {
    expect(config.getUtility({ name: undefined, type: 'schema' })).toEqual({});
    expect(
      config.getUtility({ name: undefined, type: 'schema' }).method,
    ).toEqual(undefined);
  });

  it('registers a utility with dependencies', () => {
    config.registerUtility({
      name: 'email',
      type: 'validator',
      dependencies: { fieldType: 'email' },
      method: () => 'this is a validator utility with dependencies',
    });

    expect(
      config
        .getUtility({
          name: 'email',
          dependencies: { fieldType: 'email' },
          type: 'validator',
        })
        .method(),
    ).toEqual('this is a validator utility with dependencies');
  });

  it('registers utilities, one with and one without dependencies', () => {
    config.registerUtility({
      name: 'email',
      type: 'validator',
      method: () => 'this is a simple validator utility',
    });

    config.registerUtility({
      name: 'email',
      type: 'validator',
      dependencies: { fieldType: 'email' },
      method: () => 'this is a validator utility with dependencies',
    });

    expect(
      config.getUtility({ name: 'email', type: 'validator' }).method(),
    ).toEqual('this is a simple validator utility');

    expect(
      config
        .getUtility({
          name: 'email',
          dependencies: { fieldType: 'email' },
          type: 'validator',
        })
        .method(),
    ).toEqual('this is a validator utility with dependencies');
  });

  it('registers utilities with the same name, but different dependencies', () => {
    config.registerUtility({
      name: 'email',
      type: 'validator',
      dependencies: { fieldType: 'email' },
      method: () => 'this is a validator utility with dependencies for email',
    });

    config.registerUtility({
      name: 'email',
      type: 'validator',
      dependencies: { fieldType: 'string' },
      method: () => 'this is a validator utility with dependencies for string',
    });

    expect(
      config
        .getUtility({
          name: 'email',
          dependencies: { fieldType: 'string' },
          type: 'validator',
        })
        .method(),
    ).toEqual('this is a validator utility with dependencies for string');

    expect(
      config
        .getUtility({
          name: 'email',
          dependencies: { fieldType: 'email' },
          type: 'validator',
        })
        .method(),
    ).toEqual('this is a validator utility with dependencies for email');
  });

  it('trying to use getUtilities with no type returns an empty array', () => {
    expect(config.getUtilities({ type: undefined }).length).toEqual(0);
  });

  it('trying to use getUtilities with an unregistered type returns an empty array', () => {
    expect(config.getUtilities({ type: 'Something' }).length).toEqual(0);
  });

  it('getUtilities - registers two utilities with the same dependencies and different names', () => {
    config.registerUtility({
      name: 'minLength',
      type: 'validator',
      dependencies: { fieldType: 'string' },
      method: () => 'this is a validator for minLength',
    });

    config.registerUtility({
      name: 'maxLength',
      type: 'validator',
      dependencies: { fieldType: 'string' },
      method: () => 'this is a validator for maxLength',
    });

    expect(
      config.getUtilities({
        dependencies: { fieldType: 'string' },
        type: 'validator',
      }).length,
    ).toEqual(2);

    expect(
      config
        .getUtilities({
          dependencies: { fieldType: 'string' },
          type: 'validator',
        })[0]
        .method(),
    ).toEqual('this is a validator for minLength');

    expect(
      config
        .getUtilities({
          dependencies: { fieldType: 'string' },
          type: 'validator',
        })[1]
        .method(),
    ).toEqual('this is a validator for maxLength');
  });

  it('getUtilities - registers two utilities with the same dependencies and different names', () => {
    expect(
      config.getUtilities({
        dependencies: { fieldType: 'string' },
        type: 'validator',
      }),
    ).toEqual([]);
  });

  it('getUtilities - does not match dependency values that share a prefix', () => {
    config.registerUtility({
      name: 'url',
      type: 'validator',
      dependencies: { widget: 'url' },
      method: () => 'url validator',
    });
    config.registerUtility({
      name: 'urlList',
      type: 'validator',
      dependencies: { widget: 'url_list' },
      method: () => 'url_list validator',
    });

    const utilities = config.getUtilities({
      type: 'validator',
      dependencies: { widget: 'url' },
    });
    expect(utilities.map((utility) => utility.method())).toEqual([
      'url validator',
    ]);
  });

  it('getUtilities - also matches utilities with further dependencies after the given ones', () => {
    config.registerUtility({
      name: 'url',
      type: 'validator',
      dependencies: {
        behaviorName: 'plone.eventbasic',
        fieldName: 'customField',
        format: 'url',
      },
      method: () => 'url validator',
    });

    expect(
      config
        .getUtilities({
          type: 'validator',
          dependencies: {
            behaviorName: 'plone.eventbasic',
            fieldName: 'customField',
          },
        })
        .map((utility) => utility.method()),
    ).toEqual(['url validator']);
    // A field whose name starts the same is another field.
    expect(
      config.getUtilities({
        type: 'validator',
        dependencies: { behaviorName: 'plone.eventbasic', fieldName: 'custom' },
      }),
    ).toEqual([]);
  });

  it('getUtilities - matches multiple dependencies regardless of key order', () => {
    config.registerUtility({
      name: 'required',
      type: 'validator',
      dependencies: { fieldName: 'title', behaviorName: 'dublincore' },
      method: () => 'required validator',
    });

    const sorted = config.getUtilities({
      type: 'validator',
      dependencies: { behaviorName: 'dublincore', fieldName: 'title' },
    });
    const unsorted = config.getUtilities({
      type: 'validator',
      dependencies: { fieldName: 'title', behaviorName: 'dublincore' },
    });
    expect(sorted.map((utility) => utility.method())).toEqual([
      'required validator',
    ]);
    expect(unsorted.map((utility) => utility.method())).toEqual([
      'required validator',
    ]);
  });

  it('getUtilities - without dependencies returns every utility of the type', () => {
    config.registerUtility({
      name: 'plain',
      type: 'validator',
      method: () => 'plain',
    });
    config.registerUtility({
      name: 'withDeps',
      type: 'validator',
      dependencies: { widget: 'url' },
      method: () => 'withDeps',
    });

    expect(
      config
        .getUtilities({ type: 'validator' })
        .map((utility) => utility.method()),
    ).toEqual(['plain', 'withDeps']);
  });

  it('getUtility - finds the utility with unsorted dependency keys', () => {
    config.registerUtility({
      name: 'required',
      type: 'validator',
      dependencies: { fieldName: 'title', behaviorName: 'dublincore' },
      method: () => 'required validator',
    });

    expect(
      config
        .getUtility({
          name: 'required',
          type: 'validator',
          dependencies: { fieldName: 'title', behaviorName: 'dublincore' },
        })
        .method(),
    ).toEqual('required validator');
  });

  it('getUtility - does not mix the dependencies and the name', () => {
    config.registerUtility({
      name: 'url',
      type: 'validator',
      dependencies: { widget: 'url' },
      method: () => 'url validator',
    });

    expect(
      config.getUtility({
        name: 'rl',
        type: 'validator',
        dependencies: { widget: 'urlu' },
      }),
    ).toEqual({});
  });
});

describe('Routes registry', () => {
  afterEach(() => {
    config.set('routes', []);
    config.set('routeOverrides', {});
  });

  it('registers a simple route', () => {
    config.registerRoute({
      type: 'route',
      path: '/login',
      file: 'login.tsx',
    });

    expect(config.routes).toEqual([
      {
        type: 'route',
        path: '/login',
        file: 'login.tsx',
      },
    ]);
  });

  it('registers a simple route with options', () => {
    config.registerRoute({
      type: 'route',
      path: '/login',
      file: 'login.tsx',
      options: { id: 'login', caseSensitive: true },
    });

    expect(config.routes).toEqual([
      {
        type: 'route',
        path: '/login',
        file: 'login.tsx',
        options: { id: 'login', caseSensitive: true },
      },
    ]);
  });

  it('registers a nested route', () => {
    config.registerRoute({
      type: 'route',
      path: '/login',
      file: 'login.tsx',
      children: [
        {
          type: 'route',
          path: '/login/ok',
          file: 'ok.tsx',
        },
      ],
    });

    expect(config.routes).toEqual([
      {
        type: 'route',
        path: '/login',
        file: 'login.tsx',
        children: [
          {
            type: 'route',
            path: '/login/ok',
            file: 'ok.tsx',
          },
        ],
      },
    ]);
  });

  it('does not register the same route twice', () => {
    const install = () =>
      config.registerRoute({
        type: 'layout',
        file: 'layout.tsx',
        children: [{ type: 'route', path: '/login', file: 'login.tsx' }],
      });

    install();
    install();

    expect(config.routes).toHaveLength(1);
  });

  it('registers a couple of routes', () => {
    config.registerRoute({
      type: 'route',
      path: '/login',
      file: 'login.tsx',
    });

    config.registerRoute({
      type: 'route',
      path: '/logout',
      file: 'logout.tsx',
    });

    expect(config.routes).toEqual([
      {
        type: 'route',
        path: '/login',
        file: 'login.tsx',
      },
      {
        type: 'route',
        path: '/logout',
        file: 'logout.tsx',
      },
    ]);
  });
});
describe('Widgets registry: registerWidget/registerDefaultWidget', () => {
  const DummyWidget = () => <div>Dummy Widget</div>;
  DummyWidget.displayName = 'DummyWidget';
  const AnotherWidget = () => <div>Another Widget</div>;
  AnotherWidget.displayName = 'AnotherWidget';
  const ThirdWidget = () => <div>Third Widget</div>;
  ThirdWidget.displayName = 'ThirdWidget';

  beforeEach(() => {
    config._data.widgets = {} as WidgetsConfig; // reset registry for a clean test state
  });

  it('registers a default widget', () => {
    config.registerDefaultWidget(AnotherWidget);
    expect(config.widgets?.default.displayName).toBe('AnotherWidget');
  });
  it('registers the choices widget', () => {
    // A component with keys of its own, such as `displayName`, is still
    // registered as the widget of the slot.
    config.registerWidget({ key: 'choices', definition: DummyWidget });
    expect(config.widgets?.choices).toBe(DummyWidget);
  });
  it('errors when trying to register a default widget with the wrong API', () => {
    expect(() => {
      config.registerWidget({ key: 'default', definition: AnotherWidget });
    }).toThrow('Use registerDefaultWidget to set the default widget');
  });

  it('registers a widget in the "widget" group', () => {
    config.registerWidget({
      key: 'widget',
      definition: {
        special: DummyWidget,
      },
    });

    expect(config.widgets?.widget?.special?.displayName).toBe('DummyWidget');
  });
  it('registers two widgets in the "widget" group', () => {
    config.registerWidget({
      key: 'widget',
      definition: {
        special: DummyWidget,
      },
    });
    config.registerWidget({
      key: 'widget',
      definition: {
        another: DummyWidget,
      },
    });
    expect(config.widgets?.widget?.special?.displayName).toBe('DummyWidget');
    expect(config.widgets?.widget?.another?.displayName).toBe('DummyWidget');
  });

  it('registers a widget in the "factory" group', () => {
    config.registerWidget({
      key: 'factory',
      definition: {
        'my.custom.Factory': DummyWidget,
      },
    });

    expect(config.widgets?.factory?.['my.custom.Factory']?.displayName).toBe(
      'DummyWidget',
    );
  });
  it('registers several widgets in the "widget" group at once', () => {
    config.registerWidget({
      key: 'widget',
      definition: {
        special: DummyWidget,
        another: ThirdWidget,
      },
    });
    expect(config.widgets?.widget?.special?.displayName).toBe('DummyWidget');
    expect(config.widgets?.widget?.another?.displayName).toBe('ThirdWidget');
  });

  it('overwrites existing default widget', () => {
    // TODO: disallow overwriting default widget with non specific API
    config.registerDefaultWidget(AnotherWidget);
    expect(config.widgets?.default.displayName).toBe('AnotherWidget');

    config.registerDefaultWidget(ThirdWidget);

    expect(config.widgets?.default.displayName).toBe('ThirdWidget');
  });
  it('overwrites existing widgets of the same key', () => {
    // TODO: , disallow overwriting default widget with non specific API
    config.registerWidget({
      key: 'widget',
      definition: { size: AnotherWidget },
    });
    expect(config.widgets?.widget.size?.displayName).toBe('AnotherWidget');

    config.registerWidget({
      key: 'widget',
      definition: { size: ThirdWidget },
    });

    expect(config.widgets?.widget.size?.displayName).toBe('ThirdWidget');
  });

  it('preserves unrelated widget keys', () => {
    config.registerDefaultWidget(DummyWidget);

    config.registerWidget({
      key: 'widget',
      definition: {
        special: AnotherWidget,
      },
    });

    expect(config.widgets?.default.displayName).toBe('DummyWidget');
    expect(config.widgets?.widget?.special?.displayName).toBe('AnotherWidget');
  });
});

describe('Widgets registry: getWidget', () => {
  it('gets widget by id', () => {
    const Widget = config.getWidget('title');
    expect(Widget).toBe(config.widgets.id.title);
  });

  it('gets widget by widget key', () => {
    const Widget = config.getWidget('special');
    expect(Widget).toBe(config.widgets.widget.special);
  });

  it('gets widget by vocabulary', () => {
    const Widget = config.getWidget('my_vocab');
    expect(Widget).toBe(config.widgets.vocabulary.my_vocab);
  });

  it('returns undefined if not found', () => {
    const Widget = config.getWidget('nonexistent');
    expect(Widget).toBeUndefined();
  });

  it('does NOT return widgets.default', () => {
    const Widget = config.getWidget('default');
    expect(Widget).not.toBe(config.widgets.default);
  });

  it('gets a widget from the given category', () => {
    expect(config.getWidget('special', 'widget')).toBe(
      config.widgets.widget.special,
    );
    expect(config.getWidget('title', 'id')).toBe(config.widgets.id.title);
  });

  it('does not match a key registered in another category', () => {
    expect(config.getWidget('title', 'widget')).toBeUndefined();
    expect(config.getWidget('special', 'id')).toBeUndefined();
  });
});

describe('routeId', () => {
  it('is the explicit id when there is one', () => {
    expect(
      routeId({
        type: 'route',
        path: 'edit',
        file: '@plone/cmsui/routes/edit.tsx',
        options: { id: 'edit' },
      }),
    ).toBe('edit');
  });

  it('is the file as registered, without its extension', () => {
    expect(
      routeId({
        type: 'route',
        path: 'x',
        file: '@plone/cmsui/routes/edit.tsx',
      }),
    ).toBe('@plone/cmsui/routes/edit');
    expect(routeId({ type: 'index', file: './home.tsx' })).toBe('home');
    expect(
      routeId({ type: 'layout', file: 'my-addon/layout.jsx', children: [] }),
    ).toBe('my-addon/layout');
  });

  it('is undefined for a prefix, which only groups routes', () => {
    expect(
      routeId({ type: 'prefix', path: '@@edit', children: [] }),
    ).toBeUndefined();
  });
});

describe('Overriding and removing routes', () => {
  const install = () =>
    config.registerRoute({
      type: 'layout',
      file: '@plone/cmsui/routes/layout.tsx',
      children: [
        {
          type: 'prefix',
          path: 'login',
          children: [
            { type: 'route', path: '*', file: '@plone/cmsui/routes/login.tsx' },
          ],
        },
        {
          type: 'route',
          path: '@@sharing/*',
          file: '@plone/cmsui/routes/sharing.tsx',
        },
      ],
    });

  beforeEach(() => {
    config.set('routes', []);
    config.set('routeOverrides', {});
    install();
  });

  afterEach(() => {
    config.set('routes', []);
    config.set('routeOverrides', {});
  });

  it('replaces the file of a nested route, which keeps its id', () => {
    config.overrideRoute('@plone/cmsui/routes/login', {
      file: 'my-project/routes/login.tsx',
    });

    const login = (config.routes as any)[0].children[0].children[0];
    expect(login).toEqual({
      type: 'route',
      path: '*',
      file: 'my-project/routes/login.tsx',
      options: { id: '@plone/cmsui/routes/login' },
    });
  });

  it('keeps the registered routes as they were', () => {
    config.overrideRoute('@plone/cmsui/routes/login', {
      file: 'my-project/routes/login.tsx',
    });

    expect(JSON.stringify(config.get('routes'))).not.toContain('my-project');
  });

  it('merges the changes of repeated overrides', () => {
    config.overrideRoute('@plone/cmsui/routes/sharing', {
      file: 'my-project/routes/sharing.tsx',
    });
    config.overrideRoute('@plone/cmsui/routes/sharing', {
      options: { caseSensitive: true },
    });

    expect((config.routes as any)[0].children[1]).toEqual({
      type: 'route',
      path: '@@sharing/*',
      file: 'my-project/routes/sharing.tsx',
      options: { id: '@plone/cmsui/routes/sharing', caseSensitive: true },
    });
  });

  it('replaces the children of a layout', () => {
    config.overrideRoute('@plone/cmsui/routes/layout', {
      children: [
        { type: 'route', path: 'about', file: 'my-project/about.tsx' },
      ],
    });

    expect((config.routes as any)[0].children).toEqual([
      { type: 'route', path: 'about', file: 'my-project/about.tsx' },
    ]);
  });

  it('removes a route', () => {
    config.removeRoute('@plone/cmsui/routes/sharing');

    const children = (config.routes as any)[0].children;
    expect(children).toHaveLength(1);
    expect(JSON.stringify(children)).not.toContain('sharing');
  });

  it('removes a route with its children', () => {
    config.removeRoute('@plone/cmsui/routes/layout');

    expect(config.routes).toEqual([]);
  });

  it('throws for an id that is not registered', () => {
    expect(() =>
      config.overrideRoute('@plone/cmsui/routes/nope', { file: 'x.tsx' }),
    ).toThrow('No route with the id "@plone/cmsui/routes/nope" is registered.');
    expect(() => config.removeRoute('@plone/cmsui/routes/nope')).toThrow(
      'No route with the id "@plone/cmsui/routes/nope" is registered.',
    );
  });

  it('throws when overriding a removed route', () => {
    config.removeRoute('@plone/cmsui/routes/sharing');

    expect(() =>
      config.overrideRoute('@plone/cmsui/routes/sharing', { file: 'x.tsx' }),
    ).toThrow('The route "@plone/cmsui/routes/sharing" was removed');
  });

  it('gives the same routes when the configuration is applied twice', () => {
    const project = () => {
      config.overrideRoute('@plone/cmsui/routes/login', {
        file: 'my-project/routes/login.tsx',
      });
      config.removeRoute('@plone/cmsui/routes/sharing');
    };
    project();
    const once = JSON.stringify(config.routes);

    // As HMR does in development: every add-on, then the project, again.
    install();
    project();

    expect(JSON.stringify(config.routes)).toBe(once);
  });
});

describe('setContentType', () => {
  const View = () => <div>View</div>;
  const Icon = () => <svg />;
  const AddForm = () => <form>Add</form>;
  const EditForm = () => <form>Edit</form>;
  const TranslateForm = () => <form>Translate</form>;

  beforeEach(() => {
    config.set('settings', {
      contentIcons: {},
      downloadableObjects: ['File'],
      viewableInBrowserObjects: [],
      hideBreadcrumbs: ['Plone Site'],
      mostUsedTypes: ['Document'],
    } as any);
    config.set('views', { contentTypesViews: {} } as any);
    config.set('blocks', { initialBlocks: {}, initialBlocksFocus: {} } as any);
  });

  it('writes each field to the key that holds it', () => {
    config.setContentType({
      type: 'Video',
      view: View,
      icon: Icon,
      initialBlocks: [{ type: 'title', children: [{ text: '' }] }],
      initialBlocksFocus: 'title',
      viewableInBrowser: true,
      hideBreadcrumbs: true,
      mostUsed: true,
      addForm: AddForm,
      editForm: EditForm,
      translateForm: TranslateForm,
    });

    expect(config.views.contentTypesViews.Video).toBe(View);
    expect(config.settings.contentIcons.Video).toBe(Icon);
    expect(config.blocks.initialBlocks.Video).toEqual([
      { type: 'title', children: [{ text: '' }] },
    ]);
    expect(config.blocks.initialBlocksFocus.Video).toBe('title');
    expect(config.settings.viewableInBrowserObjects).toContain('Video');
    expect(config.settings.hideBreadcrumbs).toContain('Video');
    expect(config.settings.mostUsedTypes).toContain('Video');
    expect(
      config.getComponent({ name: 'AddForm', dependencies: 'Video' }).component,
    ).toBe(AddForm);
    expect(
      config.getComponent({ name: 'EditForm', dependencies: 'Video' })
        .component,
    ).toBe(EditForm);
    expect(
      config.getComponent({ name: 'TranslateForm', dependencies: 'Video' })
        .component,
    ).toBe(TranslateForm);
  });

  it('creates the keys it writes when the registry has none yet', () => {
    config.set('settings', {} as any);
    config.set('views', {} as any);
    config.set('blocks', {} as any);

    config.setContentType({
      type: 'Video',
      view: View,
      icon: Icon,
      initialBlocksFocus: 'title',
      downloadable: true,
    });

    expect(config.views.contentTypesViews.Video).toBe(View);
    expect(config.settings.contentIcons.Video).toBe(Icon);
    expect(config.blocks.initialBlocksFocus.Video).toBe('title');
    expect(config.settings.downloadableObjects).toEqual(['Video']);
  });

  it('leaves the fields it does not give alone, on a second call', () => {
    config.setContentType({
      type: 'Video',
      view: View,
      icon: Icon,
      hideBreadcrumbs: true,
      mostUsed: true,
    });

    config.setContentType({ type: 'Video', mostUsed: false });

    expect(config.views.contentTypesViews.Video).toBe(View);
    expect(config.settings.contentIcons.Video).toBe(Icon);
    expect(config.settings.hideBreadcrumbs).toContain('Video');
    expect(config.settings.mostUsedTypes).not.toContain('Video');
    expect(config.settings.mostUsedTypes).toContain('Document');
  });

  it('adds a list type once, and removes it on false', () => {
    config.setContentType({ type: 'Video', hideBreadcrumbs: true });
    config.setContentType({ type: 'Video', hideBreadcrumbs: true });

    expect(
      config.settings.hideBreadcrumbs.filter((type) => type === 'Video'),
    ).toHaveLength(1);

    config.setContentType({ type: 'Video', hideBreadcrumbs: false });

    expect(config.settings.hideBreadcrumbs).not.toContain('Video');
    expect(config.settings.hideBreadcrumbs).toContain('Plone Site');
  });

  it('removes a type from the downloadable list on false', () => {
    config.setContentType({ type: 'File', downloadable: false });

    expect(config.settings.downloadableObjects).not.toContain('File');
  });

  it('makes downloadable and viewableInBrowser exclude each other', () => {
    config.setContentType({ type: 'File', downloadable: true });
    expect(config.settings.downloadableObjects).toContain('File');

    config.setContentType({ type: 'File', viewableInBrowser: true });
    expect(config.settings.viewableInBrowserObjects).toContain('File');
    expect(config.settings.downloadableObjects).not.toContain('File');

    config.setContentType({ type: 'File', downloadable: true });
    expect(config.settings.downloadableObjects).toContain('File');
    expect(config.settings.viewableInBrowserObjects).not.toContain('File');
  });

  it('throws when a type is both downloadable and viewable in the browser', () => {
    expect(() =>
      config.setContentType({
        type: 'File',
        downloadable: true,
        viewableInBrowser: true,
      }),
    ).toThrow(/both downloadable and viewable/);
    expect(config.settings.downloadableObjects).toContain('File');
    expect(config.settings.viewableInBrowserObjects).not.toContain('File');
  });

  it("writes a list in Volto's shape, for Volto", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blocksData = [{ '@type': 'title' }, { '@type': 'teaser' }];

    config.setContentType({ type: 'Video', initialBlocks: ['title', 'slate'] });
    config.setContentType({ type: 'Event', initialBlocks: blocksData });

    expect(config.blocks.initialBlocks.Video).toEqual(['title', 'slate']);
    expect(config.blocks.initialBlocks.Event).toEqual(blocksData);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("does not replace a Plate document with a list in Volto's shape, and warns with the type", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blocks = [{ type: 'p', children: [{ text: 'Hi' }] }];

    config.setContentType({ type: 'Video', initialBlocks: blocks });
    config.setContentType({ type: 'Video', initialBlocks: ['title', 'slate'] });

    expect(config.blocks.initialBlocks.Video).toEqual(blocks);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('"Video"');
    warn.mockRestore();
  });

  it('keeps an initialBlocksFocus of null for the whole registry', () => {
    config.set('blocks', {
      initialBlocks: {},
      initialBlocksFocus: null,
    } as any);

    config.setContentType({ type: 'Video', initialBlocksFocus: 'title' });

    expect(config.blocks.initialBlocksFocus).toBeNull();
  });

  it('keeps an initialBlocks already set when a call does not give one', () => {
    const blocks = [{ type: 'p', children: [{ text: 'Hi' }] }];
    config.setContentType({ type: 'Video', initialBlocks: blocks });
    config.setContentType({ type: 'Video', mostUsed: true });

    expect(config.blocks.initialBlocks.Video).toEqual(blocks);
  });
});
