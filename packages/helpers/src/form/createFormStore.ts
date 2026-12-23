import { atom, createStore } from 'jotai/vanilla';
import type { Atom, PrimitiveAtom } from 'jotai/vanilla';
import { isDeepEqual } from '../primitives';
import { getByPath, setByPath } from './path';
import type { Path, PathValue } from './path';

type Store = ReturnType<typeof createStore>;

/**
 * The errors of fields inside a field, such as the fields of the items of a
 * list, by their path relative to it: `'2.title'` is the error of the field
 * at `<path>.2.title`. The `''` key holds the errors of the field itself.
 */
export type NestedFieldErrors = Record<string, string | string[]>;

/**
 * What a validator returns: the field's error messages, one message, or
 * nothing if the value is valid. A field that holds other fields (an object,
 * a list of objects) can also return their errors, by relative path.
 */
export type FieldValidationResult =
  string | string[] | NestedFieldErrors | null | undefined;

/** Validates one field, and the fields inside it if it holds any. */
export type FieldValidator<T> = (
  value: any,
  values: T,
) => FieldValidationResult;

/** Error messages by field path. */
export type FieldErrors = Record<string, string[]>;

/** Error messages by field path, as one message or several. */
export type FieldErrorsInput = Record<string, string | string[]>;

const toMessages = (errors: string | string[] | null | undefined) =>
  (Array.isArray(errors) ? errors : [errors]).filter(
    (error): error is string => !!error,
  );

/** A validator's result, as error messages by field path. */
const toFieldErrors = (
  path: string,
  result: FieldValidationResult,
): FieldErrors => {
  const errors: FieldErrors = {};
  const add = (target: string, messages: string | string[]) => {
    const list = toMessages(messages);
    if (list.length > 0) (errors[target] ??= []).push(...list);
  };
  if (result && typeof result === 'object' && !Array.isArray(result)) {
    for (const [relative, messages] of Object.entries(result)) {
      add(relative ? `${path}.${relative}` : path, messages);
    }
  } else if (result) {
    add(path, result);
  }
  return errors;
};

const NO_ERRORS: FieldErrors = {};

export type SubmitResult = { ok: true } | { ok: false; errors: FieldErrors };

export type FormOptions<T> = {
  /** The values the form starts from, and compares with to tell if dirty. */
  initialValues: T;
  /**
   * Validators by field path. They are read when the form is created: to
   * change them later, for example when the schema follows the values, use
   * `setOptions`.
   *
   * A validator can also validate the fields inside its field, such as the
   * fields of the items of a list, by returning their errors by relative
   * path (see `NestedFieldErrors`).
   */
  validators?: Record<string, FieldValidator<T>>;
  /** Called with the new values after each change made through the form. */
  onValuesChange?: (values: T) => void;
  /**
   * Called with the values when the form is submitted and valid. It can
   * return errors by field path, for example the validation errors of the
   * server, to show them on the fields.
   */
  onSubmit?: (
    values: T,
  ) => void | FieldErrorsInput | Promise<void | FieldErrorsInput>;
};

export type FieldMeta = {
  /** The editor left the field at least once. */
  touched: boolean;
  /** The value differs from the initial value. */
  dirty: boolean;
  /** The errors to show: empty until the field is touched or the form submitted. */
  errors: string[];
  invalid: boolean;
};

export type FormState = {
  isSubmitting: boolean;
  /** The editor tried to submit the form at least once. */
  submitted: boolean;
  /**
   * How many times the editor tried to submit the form, valid or not. A
   * field can react to each attempt, for example to show its first error.
   */
  submitCount: number;
  /** Some value differs from the initial values. */
  isDirty: boolean;
};

export interface FormApi<T> {
  /** The Jotai store that holds this form's state. */
  readonly store: Store;
  /** All the values. Read it through the store; change it through the API. */
  readonly valuesAtom: Atom<T>;
  /** The value at a path. Only notifies when that value changes. */
  fieldAtom(path: string): Atom<unknown>;
  /** The state of the field at a path. Only notifies when it changes. */
  metaAtom(path: string): Atom<FieldMeta>;
  readonly stateAtom: Atom<FormState>;
  getValues(): T;
  /**
   * The top-level values that differ from the initial values, whole: a change
   * deep inside a value, such as one block, returns that entire value.
   */
  getChangedValues(): Partial<T>;
  getFieldValue<P extends Path<T>>(path: P): PathValue<T, P>;
  setFieldValue<P extends Path<T>>(path: P, value: PathValue<T, P>): void;
  /** Replaces all the values, as a change made through the form. */
  setValues(values: T): void;
  /** Marks a field as touched, so its errors show. */
  touch(path: string): void;
  /**
   * Starts over from new initial values (or the current initial values):
   * clears touched fields, server errors and the submitted state. It does
   * not call `onValuesChange`.
   */
  reset(values?: T): void;
  /** The current errors of all validated fields, shown or not. */
  getErrors(): FieldErrors;
  /**
   * Shows errors on fields, for example the validation errors the server
   * returned after a submit. A field's error is cleared when it changes.
   */
  setServerErrors(errors: FieldErrorsInput): void;
  submit(): Promise<SubmitResult>;
  /**
   * Updates the callbacks (`onValuesChange`, `onSubmit`) and the
   * `validators`. New validators replace all the previous ones, and the
   * fields keep their state.
   */
  setOptions(
    options: Partial<
      Pick<FormOptions<T>, 'onValuesChange' | 'onSubmit' | 'validators'>
    >,
  ): void;
}

/** Returns the previous value when the next one is deeply equal. */
const stabilized = <V>(compute: (get: <A>(a: Atom<A>) => A) => V): Atom<V> => {
  let previous: V | undefined;
  let hasPrevious = false;
  return atom((get) => {
    const next = compute(get);
    if (hasPrevious && isDeepEqual(previous, next)) return previous as V;
    previous = next;
    hasPrevious = true;
    return next;
  });
};

/**
 * Creates the state of one form: its values, and the touched, dirty and error
 * state of its fields, in a Jotai store of its own.
 *
 * The values are the single source of truth: fields, and any code that has
 * the form, read and write them through the store. Each field subscribes to
 * its own path, so a change re-renders only the fields it affects.
 */
export function createFormStore<T>(initialOptions: FormOptions<T>): FormApi<T> {
  const options = { ...initialOptions };
  const store = createStore();
  const validatorsAtom = atom(initialOptions.validators ?? {});

  const valuesAtom = atom(initialOptions.initialValues);
  const initialValuesAtom = atom(initialOptions.initialValues);
  const submitCountAtom = atom(0);
  const submittedAtom = atom((get) => get(submitCountAtom) > 0);
  const isSubmittingAtom = atom(false);

  const perPath = <A>(create: (path: string) => A) => {
    const cache = new Map<string, A>();
    return (path: string) => {
      let value = cache.get(path);
      if (!value) {
        value = create(path);
        cache.set(path, value);
      }
      return value;
    };
  };

  const fieldAtom = perPath((path) =>
    atom((get) => getByPath(get(valuesAtom), path)),
  );
  const touchedAtoms = new Map<string, PrimitiveAtom<boolean>>();
  const touchedAtom = perPath((path) => {
    const touched = atom(false);
    touchedAtoms.set(path, touched);
    return touched;
  });
  const serverErrorAtoms = new Map<string, PrimitiveAtom<string[]>>();
  const serverErrorAtom = perPath((path) => {
    const serverError = atom<string[]>([]);
    serverErrorAtoms.set(path, serverError);
    return serverError;
  });

  // The errors a validator finds, by field path: its field's, and those of
  // the fields inside it. Shared by all the fields it reports on.
  const validationAtom = perPath((path) =>
    atom((get) => {
      const validator = get(validatorsAtom)[path];
      if (!validator) return NO_ERRORS;
      return toFieldErrors(
        path,
        validator(get(fieldAtom(path)), get(valuesAtom)),
      );
    }),
  );

  // The paths of the validators that can report on a field: its own, and
  // those of the fields it is inside of (`a` and `a.2` for `a.2.title`).
  const validatorPaths = (
    path: string,
    validators: Record<string, FieldValidator<T>>,
  ) => {
    const segments = path.split('.');
    return segments
      .map((_, index) => segments.slice(0, index + 1).join('.'))
      .filter((candidate) => candidate in validators);
  };

  const metaAtom = perPath((path) =>
    stabilized<FieldMeta>((get) => {
      const value = get(fieldAtom(path));
      // Only a validated field depends on the other values.
      const allErrors = [
        ...validatorPaths(path, get(validatorsAtom)).flatMap(
          (validatorPath) => get(validationAtom(validatorPath))[path] ?? [],
        ),
        ...get(serverErrorAtom(path)),
      ];
      const touched = get(touchedAtom(path));
      const visible = touched || get(submittedAtom);
      return {
        touched,
        dirty: !isDeepEqual(value, getByPath(get(initialValuesAtom), path)),
        errors: visible ? allErrors : [],
        invalid: visible && allErrors.length > 0,
      };
    }),
  );

  const stateAtom = stabilized<FormState>((get) => ({
    isSubmitting: get(isSubmittingAtom),
    submitted: get(submittedAtom),
    submitCount: get(submitCountAtom),
    isDirty: !isDeepEqual(get(valuesAtom), get(initialValuesAtom)),
  }));

  const getValues = () => store.get(valuesAtom);

  const getChangedValues = () => {
    const initialValues = store.get(initialValuesAtom);
    return Object.fromEntries(
      Object.entries(getValues() ?? {}).filter(
        ([name, value]) =>
          !isDeepEqual(
            value,
            (initialValues as Record<string, unknown>)?.[name],
          ),
      ),
    ) as Partial<T>;
  };

  const setValues = (values: T) => {
    store.set(valuesAtom, values);
    options.onValuesChange?.(values);
  };

  const getErrors = () => {
    const values = getValues();
    const errors: FieldErrors = {};
    for (const [path, validator] of Object.entries(store.get(validatorsAtom))) {
      const found = toFieldErrors(
        path,
        validator(getByPath(values, path), values),
      );
      for (const [target, messages] of Object.entries(found)) {
        (errors[target] ??= []).push(...messages);
      }
    }
    return errors;
  };

  const setServerErrors = (errors: FieldErrorsInput) => {
    for (const [path, messages] of Object.entries(errors)) {
      store.set(serverErrorAtom(path), toMessages(messages));
    }
  };

  return {
    store,
    valuesAtom,
    fieldAtom,
    metaAtom,
    stateAtom,
    getValues,
    getChangedValues,
    getFieldValue: (path) => getByPath(getValues(), path) as any,
    setFieldValue: (path, value) => {
      // A server error is about the value that was sent: changing the field
      // clears it.
      if (serverErrorAtoms.has(path)) store.set(serverErrorAtom(path), []);
      setValues(setByPath(getValues(), path, value));
    },
    setValues,
    touch: (path) => store.set(touchedAtom(path), true),
    reset: (values) => {
      const next = values ?? store.get(initialValuesAtom);
      store.set(initialValuesAtom, next);
      store.set(valuesAtom, next);
      store.set(submitCountAtom, 0);
      for (const touched of touchedAtoms.values()) store.set(touched, false);
      for (const error of serverErrorAtoms.values()) store.set(error, []);
    },
    getErrors,
    setServerErrors,
    submit: async () => {
      store.set(submitCountAtom, (count) => count + 1);
      const errors = getErrors();
      if (Object.keys(errors).length > 0) return { ok: false, errors };

      store.set(isSubmittingAtom, true);
      try {
        const serverErrors = await options.onSubmit?.(getValues());
        if (serverErrors && Object.keys(serverErrors).length > 0) {
          setServerErrors(serverErrors);
          return {
            ok: false,
            errors: Object.fromEntries(
              Object.entries(serverErrors).map(([path, messages]) => [
                path,
                toMessages(messages),
              ]),
            ),
          };
        }
        return { ok: true };
      } finally {
        store.set(isSubmittingAtom, false);
      }
    },
    setOptions: (next) => {
      if ('onValuesChange' in next)
        options.onValuesChange = next.onValuesChange;
      if ('onSubmit' in next) options.onSubmit = next.onSubmit;
      if ('validators' in next) {
        store.set(validatorsAtom, next.validators ?? {});
      }
    },
  };
}
