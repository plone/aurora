import {
  NO_CONTENT_RULES_CAPABILITIES,
  type ContentRulesDriver,
} from '@plone/controlpanels';
import { jsonRequest, resourceRequest } from '../../helpers/resourceRequest';
import {
  CONTENT_RULES_METHODS,
  type ContentRulesMethod,
} from '../../helpers/contentRulesCalls';

/** Where the driver's resource route lives (see `routes/api/contentRules.tsx`). */
const API = '/@content-rules';

/**
 * The content rules control panel's driver in Aurora. Each method calls the
 * same one of `@plone/controlpanels`' plone.restapi driver on the server,
 * with the user's credentials.
 */
export function createAuroraContentRulesDriver(): ContentRulesDriver {
  const methods = Object.fromEntries(
    CONTENT_RULES_METHODS.map((method) => [
      method,
      (...args: unknown[]) =>
        resourceRequest(API, jsonRequest('POST', { method, args })),
    ]),
  ) as unknown as Pick<ContentRulesDriver, ContentRulesMethod>;

  return { capabilities: NO_CONTENT_RULES_CAPABILITIES, ...methods };
}
