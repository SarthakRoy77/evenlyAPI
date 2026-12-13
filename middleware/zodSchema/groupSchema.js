import { z } from 'zod';

export const groupSchema = z.object({
    name: z.string().min(1, { message: "Group name is required." })
});

export const deleteById = z.object({
    id : z.coerce.number().int().positive().min(1, "The id should be greater than or equal to 1")
})
