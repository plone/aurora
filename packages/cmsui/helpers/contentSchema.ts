/**
 * The fields where content stores its blocks. They are raw JSON, edited in
 * the Blocks tab, so the content form doesn't show them.
 */
export const BLOCKS_FIELDS = ['blocks', 'blocks_layout'];

type ContentSchema = {
  fieldsets: Array<{ id: string; fields: string[] }>;
  properties: Record<string, unknown>;
  required?: string[];
};

/**
 * Removes the blocks fields from the `layout` fieldset of a content type
 * schema, and the fieldset when they were its only fields, like Volto's
 * `removeBlocksLayoutFields`. A fieldset that a behavior adds other fields to
 * keeps them. The fields leave `properties` and `required` too, so they are
 * not validated. The schema given is not changed.
 */
export function removeBlocksFields<T extends ContentSchema>(schema: T): T {
  const layout = schema.fieldsets.find((fieldset) => fieldset.id === 'layout');
  if (!layout?.fields.some((field) => BLOCKS_FIELDS.includes(field))) {
    return schema;
  }
  const fields = layout.fields.filter(
    (field) => !BLOCKS_FIELDS.includes(field),
  );
  return {
    ...schema,
    fieldsets: fields.length
      ? schema.fieldsets.map((fieldset) =>
          fieldset === layout ? { ...fieldset, fields } : fieldset,
        )
      : schema.fieldsets.filter((fieldset) => fieldset !== layout),
    properties: Object.fromEntries(
      Object.entries(schema.properties).filter(
        ([name]) => !BLOCKS_FIELDS.includes(name),
      ),
    ),
    ...(schema.required && {
      required: schema.required.filter((name) => !BLOCKS_FIELDS.includes(name)),
    }),
  };
}
