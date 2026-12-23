import * as React from 'react';

import type { PlateElementProps } from 'platejs/react';

import type { TComboboxInputElement } from 'platejs';
import { PlateElement } from 'platejs/react';

import { useBlockMenu } from '../../hooks/use-block-menu';
import { useTranslation } from '../editor/plugins/i18n';
import {
  InlineCombobox,
  InlineComboboxContent,
  InlineComboboxEmpty,
  InlineComboboxGroup,
  InlineComboboxGroupLabel,
  InlineComboboxInput,
  InlineComboboxItem,
} from './inline-combobox';

export function SlashInputElement(
  props: PlateElementProps<TComboboxInputElement>,
) {
  const { editor, element } = props;
  const { t } = useTranslation();
  const { groups, nestingNote } = useBlockMenu(editor, props.path);
  const noteId = React.useId();

  return (
    <PlateElement {...props} as="span">
      <InlineCombobox element={element} trigger="/">
        <InlineComboboxInput
          {...(nestingNote ? { 'aria-describedby': noteId } : {})}
        />

        <InlineComboboxContent>
          <InlineComboboxEmpty>
            {t('plate.slashMenu.noResults', { defaultValue: 'No results' })}
          </InlineComboboxEmpty>

          {groups.map(({ group, label: groupLabel, items }) => (
            <InlineComboboxGroup key={group}>
              <InlineComboboxGroupLabel>
                {groupLabel ?? group}
              </InlineComboboxGroupLabel>

              {items.map(
                ({ focusEditor, icon, keywords, label, value, onSelect }) => (
                  <InlineComboboxItem
                    key={value}
                    value={value}
                    onClick={() => onSelect(editor, value)}
                    label={label}
                    focusEditor={focusEditor}
                    group={group}
                    keywords={keywords}
                  >
                    <div className="mr-2 text-muted-foreground">{icon}</div>
                    {label ?? value}
                  </InlineComboboxItem>
                ),
              )}
            </InlineComboboxGroup>
          ))}
          {nestingNote && (
            <p
              id={noteId}
              className="border-t px-3 py-2 text-xs text-muted-foreground"
            >
              {nestingNote}
            </p>
          )}
        </InlineComboboxContent>
      </InlineCombobox>

      {props.children}
    </PlateElement>
  );
}
