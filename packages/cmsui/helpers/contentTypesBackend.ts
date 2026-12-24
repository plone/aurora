import type PloneClient from '@plone/client';
import {
  createRestApiDriver,
  type ContentTypesDriver,
} from '@plone/controlpanels';
import { restApiBackend, restApiRequest } from './restApiBackend';

/** The content types driver for the backend, on the server. */
export async function contentTypesDriver(
  cli: PloneClient,
): Promise<ContentTypesDriver> {
  return createRestApiDriver(restApiRequest(cli), await restApiBackend(cli));
}
