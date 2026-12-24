import { useCallback, useState } from 'react';
import { ComboBox, ComboBoxItem, Select, SelectItem } from '@plone/quanta';
import { useTranslate } from '../../../provider/ControlPanelsProvider';
import { useDebouncedValue } from '../../../shared/useDebouncedValue';
import { useDriverData } from '../../../shared/useDriverData';
import { useUsersGroupsDriver } from '../../driver';
import { messages } from '../../messages';
import type { GroupRef } from '../../types';

/** The Select's key for "no filter": never a group id. */
const ANY = '@any';
const FOUND = 20;

interface GroupFilterProps {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}

/** Chooses the group whose users are listed. */
export function GroupFilter({
  groups,
  ...props
}: GroupFilterProps & {
  /** Every group. Left out with many groups: they are searched instead. */
  groups?: GroupRef[];
}) {
  const t = useTranslate();
  if (!groups) return <GroupSearch {...props} />;
  const { value, onChange } = props;
  return (
    <Select
      label={t(messages.usersFilterGroup)}
      value={value ?? ANY}
      onChange={(key) => onChange(key === ANY ? undefined : String(key))}
    >
      {[{ id: ANY, title: t(messages.usersAllGroups) }, ...groups].map(
        ({ id, title }) => (
          <SelectItem key={id} id={id}>
            {title}
          </SelectItem>
        ),
      )}
    </Select>
  );
}

function GroupSearch({ value, onChange }: GroupFilterProps) {
  const t = useTranslate();
  const driver = useUsersGroupsDriver();
  // From a URL, only the id is known.
  const [text, setText] = useState(value ?? '');
  const search = useDebouncedValue(text.trim());
  const load = useCallback(
    async () => ({
      search,
      items: search
        ? (await driver.searchGroups({ search, limit: FOUND })).items.filter(
            (group) => !group.isSpecial,
          )
        : [],
    }),
    [driver, search],
  );
  const { data, error } = useDriverData(load);
  const isCurrent = data?.search === search && search === text.trim();
  const found = isCurrent ? data.items : [];

  return (
    <ComboBox
      menuTrigger="input"
      defaultFilter={() => true}
      label={t(messages.usersFilterGroup)}
      placeholder={t(messages.userGroupSearch)}
      renderEmptyState={() =>
        t(
          error
            ? messages.groupsLoadError
            : isCurrent
              ? messages.groupsNoMatches
              : messages.groupsLoading,
        )
      }
      inputValue={text}
      onInputChange={(next) => {
        setText(next);
        if (!next) onChange(undefined);
      }}
      value={value ?? null}
      onChange={(key) => {
        if (key === null) return;
        onChange(String(key));
        setText(found.find(({ id }) => id === key)?.title ?? String(key));
      }}
      items={found}
    >
      {(group) => (
        <ComboBoxItem id={group.id} textValue={group.title}>
          {group.title}
        </ComboBoxItem>
      )}
    </ComboBox>
  );
}
