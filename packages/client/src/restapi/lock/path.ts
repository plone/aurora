/** The path of the `@lock` endpoint of a content item. */
export const lockPath = (path: string) =>
  `/${path}/@lock`.replace(/\/{2,}/g, '/');
