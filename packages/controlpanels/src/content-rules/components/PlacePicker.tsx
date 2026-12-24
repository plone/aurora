import { useCallback, useState } from 'react';
import { ComboBox, ComboBoxItem } from '@plone/quanta';
import { useTranslate } from '../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../shared/useDebouncedValue';
import { useDriverData } from '../../shared/useDriverData';
import { useContentRulesDriver } from '../driver';
import { messages } from '../messages';
import type { RulePlace } from '../types';

export interface PlacePickerProps {
  label: string;
  description?: string;
  /** The path of the chosen folder. */
  value?: string | null;
  onChange: (place: RulePlace | null) => void;
  /** Adds the whole site as the first choice. */
  allowsSite?: boolean;
  /** Paths to leave out, e.g. the ones the rule has. */
  exclude?: string[];
  isRequired?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
}

/** Finds a folder by typing its title. */
export function PlacePicker({
  label,
  description,
  value = null,
  onChange,
  allowsSite = false,
  exclude = [],
  isRequired,
  isInvalid,
  errorMessage,
}: PlacePickerProps) {
  const t = useTranslate();
  const driver = useContentRulesDriver();
  const site: RulePlace = { path: '/', title: t(messages.wholeSite) };
  const [text, setText] = useState(
    value === '/' && allowsSite ? site.title : (value ?? ''),
  );
  // The text of the chosen place, which isn't a search.
  const [chosen, setChosen] = useState(text);
  const search = useDebouncedValue(text === chosen ? '' : text, 250);
  const load = useCallback(() => driver.searchPlaces(search), [driver, search]);
  const { data } = useDriverData(load);

  const places = [...(allowsSite ? [site] : []), ...(data ?? [])].filter(
    (place) => !exclude.includes(place.path),
  );

  return (
    <ComboBox<RulePlace & { id: string }>
      label={label}
      description={description}
      placeholder={t(messages.folderPlaceholder)}
      isRequired={isRequired}
      isInvalid={isInvalid}
      errorMessage={errorMessage}
      items={places.map((place) => ({ ...place, id: place.path }))}
      // The driver has filtered the places already.
      defaultFilter={() => true}
      inputValue={text}
      onInputChange={(next) => {
        setText(next);
        if (next === '' && value !== null) onChange(null);
      }}
      selectedKey={value}
      onSelectionChange={(key) => {
        const place = places.find((entry) => entry.path === key);
        if (!place) return;
        setText(place.title);
        setChosen(place.title);
        onChange(place);
      }}
    >
      {(place) => (
        <ComboBoxItem id={place.path} textValue={place.title}>
          <span className="flex min-w-0 flex-col">
            <span className="truncate">{place.title}</span>
            {place.path !== '/' && (
              <span className="truncate text-xs opacity-70">{place.path}</span>
            )}
          </span>
        </ComboBoxItem>
      )}
    </ComboBox>
  );
}
