import { apiRequest, type ApiRequestParams } from '../../api';
import { z } from 'zod';
import type PloneClient from '../../client';
import type { RequestResponse } from '../types';

export const deleteUserArgsSchema = z.object({
  id: z.string(),
  /** Also delete the user's local roles in the whole site. Plone's default is `true`. */
  delete_localroles: z.boolean().optional(),
  /** Also delete the user's member folder. Plone's default is `true`. */
  delete_memberareas: z.boolean().optional(),
});

type DeleteUserArgs = z.infer<typeof deleteUserArgsSchema>;

export async function deleteUser(
  this: PloneClient,
  { id, delete_localroles, delete_memberareas }: DeleteUserArgs,
): Promise<RequestResponse<undefined>> {
  const validatedArgs = deleteUserArgsSchema.parse({
    id,
    delete_localroles,
    delete_memberareas,
  });

  // Plone reads these as numbers.
  const options: ApiRequestParams = {
    config: this.config,
    params: {
      ...(validatedArgs.delete_localroles !== undefined && {
        delete_localroles: Number(validatedArgs.delete_localroles),
      }),
      ...(validatedArgs.delete_memberareas !== undefined && {
        delete_memberareas: Number(validatedArgs.delete_memberareas),
      }),
    },
  };

  const userName = `/@users/${validatedArgs.id}`;

  return apiRequest('delete', userName, options);
}
