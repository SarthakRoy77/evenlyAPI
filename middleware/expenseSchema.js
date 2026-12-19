import {z} from 'zod';

export const createExpenseBodySchema = z.object({
    title: z.string().min(1),
    totalAmount: z.string().min(1),
    currency: z.string().length(3).optional(),
    paidById: z.number().int().positive(),
    splits: z.array(
        z.object({
            debtorId: z.number().int().positive(),
            amount: z.string().min(1),
        })
    ).min(1),
});