/** A behavior that can be enabled on Dexterity content types. */
export interface Behavior {
  /** The behavior's name, or its interface identifier without a name. */
  name: string;
  title: string;
  description: string;
  /** The fields it adds to the edit form, by fieldset. */
  fieldsets: Array<{ id: string; title: string; fields: string[] }>;
}

export interface GetBehaviorsResponse {
  '@id': string;
  items: Behavior[];
  items_total: number;
}
