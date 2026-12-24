import type { Message } from '../provider/messages';
import { errorMessage, statusOf } from '../shared/restapi/request';
import { failureMessage } from './messages';

export interface Failure {
  /** The panel's own text, chosen by the status. */
  message: Message;
  /** Plone's message, in English. */
  details: string;
}

/** What to show for an error of the driver. */
export function toFailure(error: unknown): Failure {
  return {
    message: failureMessage(statusOf(error)),
    details: errorMessage(error, ''),
  };
}
