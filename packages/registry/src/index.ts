import type {
  AddonReducersConfig,
  AddonRoutesConfig,
  BlocksConfig,
  ComponentsConfig,
  ExperimentalConfig,
  SettingsConfig,
  GetSlotArgs,
  GetSlotReturn,
  SlotComponent,
  SlotPredicate,
  SlotsConfig,
  UtilitiesConfig,
  ViewsConfig,
  WidgetsConfig,
  RegisteredComponent,
  RegisteredWidgetProps,
  ReactRouterRouteEntry,
  WidgetKey,
  UtilityTypeMap,
  Utility,
  ContentTypeOptions,
  PlateDocument,
} from '@plone/types';

export type ConfigData = {
  settings: SettingsConfig | Record<string, never>;
  blocks: BlocksConfig | Record<string, never>;
  views: ViewsConfig | Record<string, never>;
  widgets: WidgetsConfig;
  addonReducers?: AddonReducersConfig;
  addonRoutes?: AddonRoutesConfig;
  routes?: Array<ReactRouterRouteEntry>;
  /**
   * Changes to registered routes, by route id: the parts of the route to
   * replace, or `null` for a removed route. See `overrideRoute` and
   * `removeRoute`.
   */
  routeOverrides?: Record<string, RouteOverride | null>;
  slots: SlotsConfig | Record<string, never>;
  components: ComponentsConfig | Record<string, never>;
  utilities: UtilitiesConfig | Record<string, never>;
  experimental?: ExperimentalConfig;
};

/** The parts of a registered route that `overrideRoute` can replace. */
export type RouteOverride = {
  /** The route's module, e.g. `my-project/routes/login.tsx`. */
  file?: string;
  /** The path of a `route` entry. */
  path?: string;
  options?: { index?: boolean; caseSensitive?: boolean };
  /** Replaces all of the route's children. */
  children?: Array<ReactRouterRouteEntry>;
};

/**
 * The id of a registered route: its explicit `options.id`, or else its
 * `file` as registered, without a leading `./` and without its extension.
 * `@plone/cmsui/routes/edit.tsx` gets the id `@plone/cmsui/routes/edit`.
 * A `prefix` entry only groups routes, so it has no id.
 *
 * `@plone/react-router` gives these ids to React Router, so they are the ids
 * of `useRouteLoaderData`, `useMatches` and the other route APIs.
 */
export function routeId(entry: ReactRouterRouteEntry): string | undefined {
  if (entry.type === 'prefix') return undefined;
  return (
    entry.options?.id ??
    entry.file.replace(/^\.\//, '').replace(/\.[^./]+$/, '')
  );
}

/** Finds a route by id anywhere in a route tree. */
function findRoute(
  entries: Array<ReactRouterRouteEntry>,
  id: string,
): ReactRouterRouteEntry | undefined {
  for (const entry of entries) {
    if (routeId(entry) === id) return entry;
    const found =
      'children' in entry && entry.children
        ? findRoute(entry.children, id)
        : undefined;
    if (found) return found;
  }
  return undefined;
}

/**
 * Applies the route overrides to a route tree, without changing it. An
 * overridden route keeps its id, even when its file changes.
 */
function applyRouteOverrides(
  entries: Array<ReactRouterRouteEntry>,
  overrides: Record<string, RouteOverride | null>,
): Array<ReactRouterRouteEntry> {
  const result: Array<ReactRouterRouteEntry> = [];
  for (const original of entries) {
    let entry = original;
    const id = routeId(entry);
    if (id !== undefined && id in overrides) {
      const override = overrides[id];
      if (override === null) continue;
      const options = 'options' in entry ? entry.options : undefined;
      entry = {
        ...entry,
        ...override,
        options: { ...options, ...override.options, id },
      } as ReactRouterRouteEntry;
    }
    if ('children' in entry && entry.children) {
      entry = {
        ...entry,
        children: applyRouteOverrides(entry.children, overrides),
      } as ReactRouterRouteEntry;
    }
    result.push(entry);
  }
  return result;
}

type GetComponentResult<Name extends string = string> = {
  component: RegisteredComponent<Name> | undefined;
};

/**
 * Builds the part of a utility key that encodes its dependencies:
 * `|<key:value pairs sorted by key, joined by '+'>|`, or an empty string when
 * there are none. The trailing separator keeps the dependencies apart from the
 * utility name, so a dependency set only ever matches itself.
 */
function utilityDepsPrefix(dependencies: Record<string, string>): string {
  const depsString = Object.keys(dependencies)
    .sort()
    .map((key) => `${key}:${dependencies[key]}`)
    .join('+');
  return depsString ? `|${depsString}|` : '';
}

type UtilityMethodFor<Type extends string> = Type extends keyof UtilityTypeMap
  ? UtilityTypeMap[Type]
  : (...args: any[]) => any;

type GetUtilityResult<Type extends string = string> = {
  method: UtilityMethodFor<Type>;
};

export type ConfigType = InstanceType<typeof Config>;
// This type is used to map widget keys to their definitions.
type MappableWidgetKeys = {
  [K in keyof WidgetsConfig]: WidgetsConfig[K] extends Record<string, any>
    ? K
    : never;
}[keyof WidgetsConfig];

// The widget slots that hold one widget, instead of a map of widgets. The
// default widget has its own method, `registerDefaultWidget`.
type SingleWidgetKeys = 'choices';

// A component, as opposed to a map of components. Components can have keys
// of their own, such as `displayName`, so counting keys doesn't tell them
// apart.
const isComponent = (definition: unknown) =>
  typeof definition === 'function' ||
  (typeof definition === 'object' &&
    definition !== null &&
    '$$typeof' in definition);

/** A Plate document, as `config.blocks.initialBlocks` holds it: nodes with `children`. */
const isPlateDocument = (value: unknown): value is PlateDocument =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every(
    (node) =>
      typeof node === 'object' &&
      node !== null &&
      Array.isArray((node as { children?: unknown }).children),
  );

/** The map under `key` of a registry section, created when missing. */
const mapAt = (
  section: Record<string, any>,
  key: string,
): Record<string, any> => {
  if (!section[key]) section[key] = {};
  return section[key];
};

/** The list under `key` of a registry section, created when missing. */
const listAt = (section: Record<string, any>, key: string): string[] => {
  if (!section[key]) section[key] = [];
  return section[key];
};

/** Adds `type` to the list when `listed`, removes it when not; never twice. */
const setListed = (list: string[], type: string, listed: boolean) => {
  const index = list.indexOf(type);
  if (listed && index === -1) list.push(type);
  if (!listed && index !== -1) list.splice(index, 1);
};

class Config {
  public _data: ConfigData | Record<string, never>;
  static instance: ConfigType;

  constructor() {
    if (!Config.instance) {
      this._data = {
        settings: {},
        blocks: {},
        views: {},
        widgets: {} as WidgetsConfig,
        slots: {},
        components: {},
        utilities: {},
      };
      Config.instance = this;
    }

    return Config.instance;
  }

  set<RegistryKey extends keyof ConfigData>(
    registry: RegistryKey,
    item: ConfigData[RegistryKey],
  ) {
    this._data[registry] = item;
  }

  get(registry: keyof ConfigData) {
    return this._data[registry];
  }

  get settings() {
    return this._data.settings;
  }

  set settings(settings) {
    this._data.settings = settings;
  }

  get experimental() {
    return this._data.experimental;
  }

  set experimental(experimental) {
    this._data.experimental = experimental;
  }

  get blocks() {
    return this._data.blocks;
  }

  set blocks(blocks) {
    this._data.blocks = blocks;
  }

  get views() {
    return this._data.views;
  }

  set views(views) {
    this._data.views = views;
  }

  get widgets() {
    return this._data.widgets;
  }

  set widgets(widgets) {
    this._data.widgets = widgets;
  }

  get addonReducers() {
    return this._data.addonReducers;
  }

  set addonReducers(addonReducers) {
    this._data.addonReducers = addonReducers;
  }

  get addonRoutes() {
    return this._data.addonRoutes;
  }

  set addonRoutes(addonRoutes) {
    this._data.addonRoutes = addonRoutes;
  }

  /** The registered routes, with the changes of `overrideRoute` and `removeRoute`. */
  get routes() {
    const routes = this._data.routes;
    const overrides = this._data.routeOverrides;
    if (!routes || !overrides || Object.keys(overrides).length === 0) {
      return routes;
    }
    return applyRouteOverrides(routes, overrides);
  }

  set routes(routes) {
    this._data.routes = routes;
  }

  get slots() {
    return this._data.slots;
  }

  set slots(slots) {
    this._data.slots = slots;
  }

  get components() {
    return this._data.components;
  }

  set components(components) {
    this._data.components = components;
  }

  get utilities() {
    return this._data.utilities;
  }

  set utilities(utilities) {
    this._data.utilities = utilities;
  }

  getComponent<Name extends string>(
    options: { name: Name; dependencies?: string[] | string } | Name,
  ): GetComponentResult<Name> {
    if (typeof options === 'object') {
      const { name, dependencies = '' } = options;
      let depsString: string = '';
      if (dependencies && Array.isArray(dependencies)) {
        depsString = dependencies.join('+');
      } else if (typeof dependencies === 'string') {
        depsString = dependencies;
      }
      const componentName = `${name}${depsString ? `|${depsString}` : ''}`;

      return (this._data.components[componentName] ||
        {}) as GetComponentResult<Name>;
    } else {
      // Shortcut notation, accepting a lonely string as argument
      const componentName = options;
      return (this._data.components[componentName] ||
        {}) as GetComponentResult<Name>;
    }
  }

  registerComponent<Name extends string>(options: {
    name: Name;
    dependencies?: string[] | string;
    component: RegisteredComponent<Name>;
  }) {
    const { name, component, dependencies = '' } = options;
    let depsString: string = '';
    if (!component) {
      throw new Error('No component provided');
    } else {
      if (dependencies && Array.isArray(dependencies)) {
        depsString = dependencies.join('+');
      } else if (typeof dependencies === 'string') {
        depsString = dependencies;
      }
      const componentName = `${name}${depsString ? `|${depsString}` : ''}`;

      // The store is keyed by runtime names: `ComponentsPropsMap` only types
      // the API around it.
      this._data.components[componentName] = {
        component: component as React.ComponentType<any>,
      };
      // Try to set a displayName (useful for React dev tools) for the registered component
      // Only if it's a function and it's not set previously
      try {
        const displayName =
          this._data.components[componentName].component.displayName;

        if (
          !displayName &&
          typeof this._data.components[componentName].component === 'function'
        ) {
          this._data.components[componentName].component.displayName = name;
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.warn(`Not setting the component displayName because ${error}`);
      }
    }
  }

  /**
   * Sets how a content type looks and behaves, in one call. Each field writes
   * the registry key that holds that part, and those keys stay the source of
   * truth: code that reads or writes them directly keeps working.
   *
   * A field that is not given leaves its key alone, so a second call, from
   * another add-on, changes only the fields it names. The list fields
   * (`hideBreadcrumbs`, `mostUsed`, `downloadable`, `viewableInBrowser`) add
   * the type on `true` and remove it on `false`, without duplicates.
   * `downloadable` and `viewableInBrowser` exclude each other: `true` on one
   * removes the type from the other list, and both `true` throws.
   *
   * `initialBlocks` takes the shape that the app reads: a Plate document in
   * Plone Aurora, a list of block types or block data in Volto. A list in
   * Volto's shape never replaces a Plate document: it is not written, and a
   * warning names the type.
   *
   * An `initialBlocksFocus` of `null` for the whole registry means that no
   * block gets the focus, so it is kept.
   *
   * @param options - The content type and the fields to set.
   */
  setContentType(options: ContentTypeOptions) {
    const { type } = options;
    if (!type) throw new Error('No content type provided');
    if (options.downloadable === true && options.viewableInBrowser === true) {
      throw new Error(
        `The content type "${type}" can't be both downloadable and viewable in the browser`,
      );
    }

    const views = this._data.views as Record<string, any>;
    const settings = this._data.settings as Record<string, any>;
    const blocks = this._data.blocks as Record<string, any>;

    if (options.view !== undefined) {
      mapAt(views, 'contentTypesViews')[type] = options.view;
    }
    if (options.icon !== undefined) {
      mapAt(settings, 'contentIcons')[type] = options.icon;
    }
    if (options.initialBlocks !== undefined) {
      const initialBlocks = mapAt(blocks, 'initialBlocks');
      if (
        isPlateDocument(options.initialBlocks) ||
        !isPlateDocument(initialBlocks[type])
      ) {
        initialBlocks[type] = options.initialBlocks;
      } else {
        // eslint-disable-next-line no-console
        console.warn(
          `setContentType: the initialBlocks of "${type}" are not a Plate document, so they don't replace the one it has. ` +
            'Each entry must be a Plate node, with children.',
        );
      }
    }
    if (
      options.initialBlocksFocus !== undefined &&
      blocks.initialBlocksFocus !== null
    ) {
      mapAt(blocks, 'initialBlocksFocus')[type] = options.initialBlocksFocus;
    }
    if (options.downloadable !== undefined) {
      setListed(
        listAt(settings, 'downloadableObjects'),
        type,
        options.downloadable,
      );
      if (options.downloadable) {
        setListed(listAt(settings, 'viewableInBrowserObjects'), type, false);
      }
    }
    if (options.viewableInBrowser !== undefined) {
      setListed(
        listAt(settings, 'viewableInBrowserObjects'),
        type,
        options.viewableInBrowser,
      );
      if (options.viewableInBrowser) {
        setListed(listAt(settings, 'downloadableObjects'), type, false);
      }
    }
    if (options.hideBreadcrumbs !== undefined) {
      setListed(
        listAt(settings, 'hideBreadcrumbs'),
        type,
        options.hideBreadcrumbs,
      );
    }
    if (options.mostUsed !== undefined) {
      setListed(listAt(settings, 'mostUsedTypes'), type, options.mostUsed);
    }
    if (options.addForm) {
      this.registerComponent({
        name: 'AddForm',
        dependencies: [type],
        component: options.addForm,
      });
    }
    if (options.editForm) {
      this.registerComponent({
        name: 'EditForm',
        dependencies: [type],
        component: options.editForm,
      });
    }
    if (options.translateForm) {
      this.registerComponent({
        name: 'TranslateForm',
        dependencies: [type],
        component: options.translateForm,
      });
    }
  }

  getSlot(name: string, args: GetSlotArgs): GetSlotReturn {
    if (!this._data.slots[name]) {
      return;
    }
    const { slots, data } = this._data.slots[name];
    const slotComponents: {
      component: SlotComponent['component'];
      name: string;
    }[] = [];
    // For all enabled slots
    for (const slotName of slots) {
      // For all registered components for that slot, inversed, since the last one registered wins
      // TODO: Cover ZCA use case, where if more predicates, more specificity wins if all true.
      // Let's keep it simple here and stick to the registered order.
      let noPredicateComponent: SlotComponent | undefined;
      const reversedSlotComponents = data[slotName].slice().reverse(); // Immutable reversed copy
      for (const slotComponent of reversedSlotComponents) {
        let isPredicateTrueFound: boolean = false;
        if (slotComponent.predicates) {
          isPredicateTrueFound = slotComponent.predicates.every((predicate) =>
            predicate(args),
          );
        } else {
          // We mark the one with no predicates
          noPredicateComponent = slotComponent;
        }

        // If all the predicates are truthy
        if (isPredicateTrueFound) {
          slotComponents.push({
            component: slotComponent.component,
            name: slotName,
          });
          // We "reset" the marker, we already found a candidate
          noPredicateComponent = undefined;
          break;
        }
      }

      if (noPredicateComponent) {
        slotComponents.push({
          component: noPredicateComponent.component,
          name: slotName,
        });
      }
    }

    return slotComponents;
  }

  registerSlotComponent(options: {
    slot: string;
    name: string;
    predicates?: SlotPredicate[];
    component: SlotComponent['component'];
  }): void {
    const { name, component, predicates, slot } = options;

    if (!component) {
      throw new Error('No component provided');
    }
    if (!predicates) {
      const hasRegisteredNoPredicatesComponent = this._data.slots?.[
        slot
      ]?.data?.[name]?.find(({ predicates }) => !predicates);
      // If we have one already registered with the same name, and the component
      // is different, we override it.
      // During HMR operations when replacing the slot component
      // errored trying to register it again.
      if (
        hasRegisteredNoPredicatesComponent &&
        component !== hasRegisteredNoPredicatesComponent.component
      ) {
        hasRegisteredNoPredicatesComponent.component = component;
      }
    }

    let currentSlot = this._data.slots[slot];
    if (!currentSlot) {
      this._data.slots[slot] = {
        slots: [],
        data: {},
      };
      currentSlot = this._data.slots[slot];
    }
    if (!currentSlot.data[name]) {
      currentSlot.data[name] = [];
    }

    const currentSlotComponents = currentSlot.data[name];
    if (!currentSlot.slots.includes(name)) {
      currentSlot.slots.push(name);
    }
    const slotComponentData = {
      component,
      predicates,
    };

    // Try to set a displayName (useful for React dev tools) for the registered component
    // Only if it's a function and it's not set previously
    try {
      const displayName = slotComponentData.component.displayName;

      if (!displayName && typeof slotComponentData?.component === 'function') {
        slotComponentData.component.displayName = name;
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn(
        `Not setting the slot component displayName because ${error}`,
      );
    }

    currentSlotComponents.push(slotComponentData);
  }

  getSlotComponent(slot: string, name: string) {
    const currentSlot = this._data.slots[slot];
    if (!slot || !currentSlot) {
      throw new Error(`No slot ${slot} found`);
    }
    const currentSlotComponents = currentSlot.data[name];
    if (!currentSlotComponents) {
      throw new Error(`No slot component ${name} in slot ${slot} found`);
    }
    return currentSlotComponents;
  }

  getSlotComponents(slot: string) {
    const currentSlot = this._data.slots[slot];
    if (!slot || !currentSlot) {
      throw new Error(`No slot ${slot} found`);
    }
    return currentSlot.slots;
  }

  reorderSlotComponent({
    slot,
    name,
    position,
    action,
    target,
  }: {
    slot: string;
    name: string;
    position?: number;
    action?: 'after' | 'before' | 'first' | 'last';
    target?: string;
  }) {
    if (!position && !action) {
      throw new Error(`At least a position or action is required as argument`);
    }
    if (position && action) {
      throw new Error(
        `You should provide only one of position or action as arguments`,
      );
    }
    if ((action == 'after' || action == 'before') && !target) {
      throw new Error(
        `No action target set. You should provide the name of a slot component as target when action is 'after' or 'before'.`,
      );
    }

    const currentSlot = this._data.slots[slot];
    if (!slot || !currentSlot) {
      throw new Error(`No slot ${slot} found`);
    }
    const origin = currentSlot.slots.indexOf(name);
    const result = Array.from(currentSlot.slots);
    const [removed] = result.splice(origin, 1);

    if (action) {
      let targetIdx = 0;
      if (target) {
        targetIdx = currentSlot.slots.indexOf(target);
      }
      switch (action) {
        case 'after':
          if (targetIdx < origin) {
            result.splice(targetIdx + 1, 0, removed);
            break;
          } else {
            result.splice(targetIdx, 0, removed);
            break;
          }
        case 'before':
          if (targetIdx > origin) {
            result.splice(targetIdx - 1, 0, removed);
            break;
          } else {
            result.splice(targetIdx, 0, removed);
            break;
          }
        case 'last':
          result.push(removed);
          break;
        case 'first':
          result.unshift(removed);
          break;

        default:
          break;
      }
    }

    if (position) {
      result.splice(position, 0, removed);
    }

    currentSlot.slots = result;
  }

  unRegisterSlotComponent(slot: string, name: string, position: number) {
    const currentSlot = this._data.slots[slot];
    if (!slot || !currentSlot) {
      throw new Error(`No slot ${slot} found`);
    }
    const currentSlotComponents = currentSlot.data[name];
    if (!currentSlotComponents) {
      throw new Error(`No slot component ${name} in slot ${slot} found`);
    }
    const result = currentSlotComponents.slice();
    result.splice(position, 1);
    currentSlot.data[name] = result;

    if (result.length === 0) {
      // If no components left, remove the slot from the list
      const index = currentSlot.slots.indexOf(name);
      if (index > -1) {
        currentSlot.slots.splice(index, 1);
      }
    }
  }

  registerUtility<Type extends string>(options: {
    name: string;
    type: Type;
    dependencies?: Record<string, string>;
    method: UtilityMethodFor<Type>;
  }) {
    const { name, type, method, dependencies = {} } = options;
    if (!method) {
      throw new Error('No method provided');
    }
    const utilityName = `${utilityDepsPrefix(dependencies)}${name}`;

    let utilityType = this._data.utilities[type] as Utility<Type> | undefined;
    if (!utilityType) {
      this._data.utilities[type] = {} as Utility<Type>;
      utilityType = this._data.utilities[type] as Utility<Type>;
    }
    utilityType[utilityName] = { method };
  }

  getUtility<Type extends string>(options: {
    name: string;
    type: Type;
    dependencies?: Record<string, string>;
  }): GetUtilityResult<Type> | Record<string, never> {
    const { name, type, dependencies = {} } = options;

    if (!name || !type) return {};

    const utilityName = `${utilityDepsPrefix(dependencies)}${name}`;
    const utilitiesForType = this._data.utilities[type] as
      Utility<Type> | undefined;

    return utilitiesForType?.[utilityName] || {};
  }

  getUtilities<Type extends string>(options: {
    type: Type;
    dependencies?: Record<string, string>;
  }): Array<GetUtilityResult<Type>> | [] {
    const { type, dependencies = {} } = options;

    if (!type) return [];

    const utilitiesForType = this._data.utilities[type] as
      Utility<Type> | undefined;
    if (!utilitiesForType) return [];

    // Without dependencies, every utility of the type matches. With them, a
    // utility matches when its sorted dependencies are the given ones, or start
    // with them: `{ behaviorName, fieldName }` also gets the validators that
    // are registered with a `format` too, as Volto's forms expect. The
    // separator after the last pair keeps `widget:url` from matching
    // `widget:url_list`.
    const depsPrefix = utilityDepsPrefix(dependencies);
    const utilitiesKeys = Object.keys(utilitiesForType).filter(
      (key) =>
        key.startsWith(depsPrefix) ||
        key.startsWith(`${depsPrefix.slice(0, -1)}+`),
    );
    const utilities = utilitiesKeys.map((key) => utilitiesForType[key]);

    return utilities;
  }

  registerRoute(options: ReactRouterRouteEntry) {
    const route = this._data.routes || [];
    // Routes are plain serializable data, so a route that is structurally
    // identical to one already registered is a repeated registration (e.g.
    // an add-on configuration applied again) and is skipped.
    const serialized = JSON.stringify(options);
    if (!route.some((entry) => JSON.stringify(entry) === serialized)) {
      route.push(options);
    }
    this._data.routes = route;
  }

  /**
   * Replaces parts of a registered route: its file, path, options or
   * children. The route keeps its id, so code that refers to it keeps
   * working. Calling it again for the same route merges the changes.
   *
   * The route must already be registered: apply the add-on that registers it
   * first. Throws when no route has this id.
   *
   * @param id - The route's id, see `routeId`, e.g. `@plone/cmsui/routes/edit`.
   * @param override - The parts of the route to replace.
   */
  overrideRoute(id: string, override: RouteOverride) {
    const overrides = this._data.routeOverrides || {};
    if (overrides[id] === null) {
      throw new Error(
        `The route "${id}" was removed, so it can't be overridden.`,
      );
    }
    if (!findRoute(this.routes || [], id)) {
      throw new Error(`No route with the id "${id}" is registered.`);
    }
    const previous = overrides[id];
    this._data.routeOverrides = {
      ...overrides,
      [id]: {
        ...previous,
        ...override,
        options: { ...previous?.options, ...override.options },
      },
    };
  }

  /**
   * Removes a registered route, and its children.
   *
   * The route must already be registered: apply the add-on that registers it
   * first. Throws when no route has this id.
   *
   * @param id - The route's id, see `routeId`, e.g. `@plone/cmsui/routes/sharing`.
   */
  removeRoute(id: string) {
    const overrides = this._data.routeOverrides || {};
    // Removing it again (the configuration applied twice) changes nothing.
    if (overrides[id] === null) return;
    if (!findRoute(this.routes || [], id)) {
      throw new Error(`No route with the id "${id}" is registered.`);
    }
    this._data.routeOverrides = { ...overrides, [id]: null };
  }

  /**
   * Registers a widget configuration into the registry.
   *
   * @template K - A key from the WidgetsConfig interface.
   * @param options - An object containing the widget key and its corresponding implementation.
   * @param options.key - The name of the widget configuration key (e.g., 'widget', 'factory', 'choices').
   * @param options.definition - The actual widget configuration, which must match the expected structure of WidgetsConfig[K]:
   * a map of widgets, or one widget for the `choices` slot.
   *
   */
  registerWidget<K extends MappableWidgetKeys | SingleWidgetKeys>(options: {
    key: K;
    definition: WidgetsConfig[K];
  }) {
    // Aliasing helper types to make TS understand that, in this case, it'll recieve an object
    // with keys that are valid for WidgetsConfig[K].
    // Here we have access to generic K, so we can use it to narrow down the type.
    type Definition = WidgetsConfig[K];
    type DefinitionKey = keyof Definition;
    const emptyDefinition: WidgetsConfig[K] = {} as Definition;
    if (!options || !options.key || !options.definition) {
      throw new Error('No widget definition provided');
    }
    const { key, definition } = options;

    if (key === 'default') {
      throw new Error('Use registerDefaultWidget to set the default widget');
    }

    if (isComponent(definition)) {
      this._data.widgets[key] = definition;
    } else {
      for (const widgetKey of Object.keys(definition) as DefinitionKey[]) {
        // Now widgetKey is known by TS to be a valid key of definition, no casting needed.
        if (this._data.widgets[key] === undefined)
          this._data.widgets[key] = emptyDefinition;

        // Otherwise, we just set it
        this._data.widgets[key][widgetKey] = definition[widgetKey];
      }
    }
  }
  /**
   * Registers a default widget configuration into the registry.
   *
   * @param component - The default widget component to register.
   *
   */
  registerDefaultWidget(component: React.ComponentType<RegisteredWidgetProps>) {
    this._data.widgets.default = component;
  }

  /**
   * Gets a widget configuration from the registry.
   *
   * @param key - The key the widget is registered under (e.g. a field id, a
   * widget name, a vocabulary or a factory).
   * @param category - Look the key up only in this category (e.g. `'widget'`
   * or `'factory'`). Without it, the first category that has the key wins,
   * which lets a field named like a widget match that widget.
   */
  getWidget(
    key: string,
    category?: MappableWidgetKeys,
  ): React.ComponentType<any> | undefined {
    const widgets = this.widgets;

    if (category) {
      const group = widgets?.[category] as
        Record<string, React.ComponentType<any>> | undefined;
      return group && Object.hasOwn(group, key) ? group[key] : undefined;
    }

    for (const category of Object.keys(widgets) as WidgetKey[]) {
      const group = widgets[category];
      if (typeof group === 'object' && key in group) {
        return (group as Record<string, React.ComponentType<any>>)[key];
      }
    }

    return undefined;
  }
}

const instance = new Config();
Object.freeze(instance);

export default instance;
