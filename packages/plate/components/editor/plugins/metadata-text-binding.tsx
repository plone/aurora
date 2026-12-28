import { useEffect, useRef } from 'react';
import { atom, useAtomValue } from 'jotai';
import { useOptionalFormContext } from '@plone/helpers';
import {
  useEditorRef,
  useEditorSelector,
  type TPlateEditor,
} from 'platejs/react';

type BindingState = {
  /** The text of the block, or `null` when the editor doesn't have it. */
  value: string | null;
};

type MetadataTextBinding = {
  field: string;
  getState: (editor: TPlateEditor) => BindingState;
  writeToEditor: (editor: TPlateEditor, value: string) => void;
};

// Read when the editor is not inside a form: the binding is then inactive.
const noFieldAtom = atom<unknown>(undefined);

const toText = (value: unknown) => (typeof value === 'string' ? value : '');

export function useMetadataTextBinding(binding: MetadataTextBinding) {
  const { field, getState, writeToEditor } = binding;
  const editor = useEditorRef<TPlateEditor>();
  // The field's value in the last sync: if it's still the same, the change is
  // in the block. Not set until the editor opens.
  const lastFieldTextRef = useRef<string | undefined>(undefined);

  // Callers pass a fresh `binding` object literal on every render. Stash the
  // callbacks in refs so the selector and effect deps below stay stable —
  // otherwise this hook re-subscribes and re-fires every render, looping
  // setState back into the editor / form atom.
  const getStateRef = useRef(getState);
  const writeToEditorRef = useRef(writeToEditor);
  useEffect(() => {
    getStateRef.current = getState;
    writeToEditorRef.current = writeToEditor;
  });

  // The form the editor is rendered in, for example the content form.
  const form = useOptionalFormContext();
  const fieldValue = useAtomValue(
    form ? form.fieldAtom(field) : noFieldAtom,
    form ? { store: form.store } : undefined,
  );
  const editorValue = useEditorSelector(
    (currentEditor: TPlateEditor) => getStateRef.current(currentEditor).value,
    [],
  );

  useEffect(() => {
    if (!form) return;

    // The rendered values only start the sync. They can be out of date, such as
    // when React runs the effect twice, so read both as they are now.
    const fieldText = toText(form.getFieldValue(field));
    const { value: editorText } = getStateRef.current(editor);
    const lastFieldText = lastFieldTextRef.current;
    lastFieldTextRef.current = fieldText;

    if (editorText === null || editorText === fieldText) return;

    if (lastFieldText === undefined) {
      // The editor opens: undo must not go back to the text from before.
      editor.tf.withoutSaving(() =>
        writeToEditorRef.current(editor, fieldText),
      );
    } else if (lastFieldText !== fieldText) {
      writeToEditorRef.current(editor, fieldText);
    } else {
      lastFieldTextRef.current = editorText;
      form.setFieldValue(field, editorText);
    }
  }, [editor, editorValue, field, fieldValue, form]);
}
