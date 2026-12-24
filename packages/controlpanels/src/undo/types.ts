/**
 * A transaction of the site's database, as the Undo control panel shows it.
 * It is not a backend payload: drivers turn theirs into this.
 */
export interface Transaction {
  /** What the driver needs to undo it. The screens don't read it. */
  id: string;
  /** The note saved with it, e.g. `Undo /Plone/news`. Can be empty. */
  note: string;
  /** The path it was made on, when known. */
  path: string;
  /** The id of the user who made it, or `null` for Zope's own transactions. */
  user: string | null;
  /**
   * When it was made: an ISO date and time without an offset, in the
   * server's time zone, e.g. `2026-12-01T18:04:12`.
   */
  time: string;
  /** It undid other transactions. */
  isUndo: boolean;
}
