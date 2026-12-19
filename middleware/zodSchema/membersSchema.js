import { z } from 'zod';

export const membersSchema = z.object({
  id: z.coerce.number().int().positive('The id should be greater than or equal to 1'),
});

export const groupMembersSchema = z.object({
  groupId: z.coerce.number().int().positive('The id should be greater than or equal to 1'),
});
