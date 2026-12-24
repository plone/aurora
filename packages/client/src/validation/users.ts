import { z } from 'zod';

export const createUserDataSchema = z
  .object({
    description: z.string().optional(),
    email: z.string().email(),
    fullname: z.string().optional(),
    home_page: z.string().url().optional(),
    location: z.string().optional(),
    sendPasswordReset: z.boolean().optional(),
    // Plone refuses it on a site that uses the email address as login name.
    username: z.string().optional(),
    roles: z.array(z.string()).optional(),
    password: z.string().optional(),
  })
  .passthrough();

const portraitSchema = z.object({
  'content-type': z.string(),
  data: z.string(),
  encoding: z.string(),
  filename: z.string(),
  scale: z.boolean().optional(),
});

export const updateUserDataSchema = z
  .object({
    description: z.string().optional(),
    email: z.string().email().optional(),
    fullname: z.string().optional(),
    home_page: z.union([z.string().url(), z.literal('')]).optional(),
    location: z.string().optional(),
    username: z.string().optional(),
    portrait: portraitSchema.optional(),
  })
  .passthrough();

export const resetPasswordWithTokenDataSchema = z.object({
  reset_token: z.string(),
  new_password: z.string(),
});

export const updatePasswordDataSchema = z.object({
  new_password: z.string(),
  old_password: z.string(),
});
