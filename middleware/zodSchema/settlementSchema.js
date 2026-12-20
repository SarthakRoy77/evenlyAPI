import {z} from 'zod';

export const splitIdSchema = z.object({
    splitId: z.coerce.number().int().positive(),
});