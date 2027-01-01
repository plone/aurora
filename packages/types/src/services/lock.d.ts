export interface LockInfo {
  locked: boolean;
  /** Whether the user can unlock the item, also if another user locked it. */
  stealable: boolean;
  /** When the lock was set or refreshed last. */
  created?: string;
  /** The id of the user who locked the item. */
  creator?: string;
  creator_name?: string;
  creator_url?: string;
  name?: string;
  time?: number;
  /** The seconds after which the lock ends, unless it's refreshed. */
  timeout?: number;
  token?: string;
}

export interface CreateLockResponse {
  created: string;
  creator: string;
  creator_name: string;
  creator_url: string;
  locked: boolean;
  name: string;
  stealable: boolean;
  time: number;
  timeout: number;
  token: string;
}
