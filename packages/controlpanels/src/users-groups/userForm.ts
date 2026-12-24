import {
  assignableRoles,
  assignableRolesAtCreation,
  wouldLockOut,
  type AccessReason,
} from './permissions';
import type { GroupIndex } from './groupGraph';
import type {
  GroupRef,
  RoleInfo,
  UserDetails,
  UserSchema,
  UserSchemaField,
  Viewer,
} from './types';

/** How the panel edits a field of `@userschema`, or `undefined` when it can't. */
export type FieldKind = 'text' | 'textarea' | 'choice' | 'boolean' | 'number';

export function fieldKind(field: UserSchemaField): FieldKind | undefined {
  if (field.type === 'boolean') return 'boolean';
  if (field.type === 'integer' || field.type === 'number') return 'number';
  if (field.type !== 'string') return undefined;
  if (field.choices) return 'choice';
  if (field.schema.vocabulary) return undefined;
  if (field.widget === 'textarea' || field.factory === 'Text') {
    return 'textarea';
  }
  // Without a widget the panel has (dates, rich text), a text field would let
  // someone save a value the field doesn't take.
  return !field.widget || ['email', 'url', 'text'].includes(field.widget)
    ? 'text'
    : undefined;
}

/** The fields of the schema in its order, without `email` and `fullname`, which the forms place themselves. */
export function profileFields(schema: UserSchema): UserSchemaField[] {
  return schema.fieldsets
    .flatMap((fieldset) => fieldset.fields)
    .map((name) => schema.fields[name])
    .filter(
      (field) => field && field.name !== 'email' && field.name !== 'fullname',
    );
}

export type Values = Record<string, unknown>;

/** A user's `@userschema` values, by field name. */
export function userValues(
  user: Pick<UserDetails, 'fullname' | 'email' | 'properties'>,
): Values {
  return { ...user.properties, fullname: user.fullname, email: user.email };
}

/** Plone gives `null` for an empty text. */
const comparable = (value: unknown) =>
  value === null || value === undefined ? '' : value;

/** Whether two values of a field are the same, an empty text and none too. */
export const sameValue = (a: unknown, b: unknown) =>
  comparable(a) === comparable(b);

/** `edits` with one more, without the ones equal to what's saved. */
export function withEdit<T>(
  edits: Record<string, T>,
  key: string,
  value: T,
  saved: unknown,
): Record<string, T> {
  const rest = { ...edits };
  delete rest[key];
  return sameValue(value, saved) ? rest : { ...rest, [key]: value };
}

/** The required fields without a value. */
export function missingFields(
  fields: readonly UserSchemaField[],
  values: Values,
): string[] {
  return fields
    .filter((field) => {
      if (!field.required || !fieldKind(field)) return false;
      // A required checkbox may be off.
      if (fieldKind(field) === 'boolean') return false;
      return String(comparable(values[field.name])).trim() === '';
    })
    .map((field) => field.name);
}

export interface RoleOption {
  id: string;
  isSelected: boolean;
  isDisabled: boolean;
  /** Why it can't be changed. */
  reason?: AccessReason;
  /** The groups that give it. */
  inheritedFrom: GroupRef[];
  /** Inherited, but Plone doesn't say from where. */
  sourceNotReported: boolean;
}

/**
 * The roles of a user's sheet. A role the user gets from a group is on and
 * can't be changed: Plone doesn't tell whether they also have it themselves,
 * unless the backend is exact.
 */
export function roleOptions({
  roles,
  user,
  edits,
  viewer,
  index,
}: {
  roles: readonly RoleInfo[];
  user: Pick<UserDetails, 'id' | 'roles'>;
  /** The changes not saved yet. */
  edits: Readonly<Record<string, boolean>>;
  viewer: Viewer;
  index: GroupIndex;
}): RoleOption[] {
  // A role the site no longer offers can still be taken away.
  const known = new Set(roles.map(({ id }) => id));
  const all = [
    ...roles,
    ...user.roles
      .filter(({ role }) => !known.has(role))
      .map(({ role }) => ({ id: role, title: role })),
  ];
  return assignableRoles(viewer, all).map(({ id, reason }) => {
    const assignment = user.roles.find(({ role }) => role === id);
    const option = {
      id,
      inheritedFrom: assignment?.inheritedFrom ?? [],
      sourceNotReported: assignment?.sourceNotReported ?? false,
    };
    if (assignment?.uncertain || assignment?.sourceNotReported) {
      return {
        ...option,
        isSelected: true,
        isDisabled: true,
        reason: assignment.sourceNotReported
          ? 'sourceNotReported'
          : 'uncertainRole',
      };
    }
    const isSelected = edits[id] ?? assignment?.direct ?? false;
    const lockOut =
      isSelected &&
      wouldLockOut(
        viewer,
        {
          kind: 'userRoles',
          userId: user.id,
          roles: { ...edits, [id]: false },
        },
        index,
      );
    const blocked =
      reason ?? (lockOut && lockOut.blocked ? lockOut.reason : undefined);
    return {
      ...option,
      isSelected,
      isDisabled: !!blocked,
      ...(blocked ? { reason: blocked } : {}),
    };
  });
}

/** The roles of the Add user dialog. */
export function newUserRoleOptions(
  viewer: Viewer,
  roles: readonly RoleInfo[],
  selected: readonly string[],
): RoleOption[] {
  return assignableRolesAtCreation(viewer, roles).map(({ id, reason }) => ({
    id,
    isSelected: selected.includes(id),
    isDisabled: !!reason,
    inheritedFrom: [],
    sourceNotReported: false,
    ...(reason ? { reason } : {}),
  }));
}
