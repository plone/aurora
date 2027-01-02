import { useAtomValue } from 'jotai';
import type { FormApi } from '@plone/helpers';

/** The value at a path of a form, and a setter for it. */
export function useFormValue<V>(
  form: FormApi<Record<string, unknown>>,
  path: string,
) {
  const value = useAtomValue(form.fieldAtom(path), { store: form.store }) as
    V | undefined;
  const setValue = (next: V) => form.setFieldValue(path, next as never);
  return [value, setValue] as const;
}
