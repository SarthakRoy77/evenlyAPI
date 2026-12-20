import express from 'express';
import { db } from '../dist/src/prisma/db.js';
import { z } from 'zod';
import { verifyToken } from '../middleware/verifyToken.js';
import { groupMembersSchema } from '../middleware/zodSchema/membersSchema.js';
import { splitIdSchema } from '../middleware/zodSchema/settlementSchema.js';

const settlementRoutes = express.Router();
/**
 * Mark a single ExpenseSplit as SETTLED.
 * Allowed for the creditor (who is owed) or a group ADMIN.
 */
settlementRoutes.patch('/settle/:splitId', verifyToken, async (req, res) => {
    try {
        const { splitId } = splitIdSchema.parse(req.params);

        const split = await db.orm.public.ExpenseSplit
            .where({ id: splitId })
            .first();

        if (!split) {
            return res.status(404).json({ message: 'Expense split not found.' });
        }

        if (split.status === 'SETTLED') {
            return res.status(409).json({ message: 'This split is already settled.' });
        }

        const expense = await db.orm.public.Expense
            .where({ id: split.expenseId })
            .first();

        if (!expense) {
            return res.status(404).json({ message: 'Parent expense not found.' });
        }

        const member = await db.orm.public.GroupMember
            .where({ groupId: expense.groupId, userId: req.user.id })
            .first();

        if (!member) {
            return res.status(403).json({ message: 'You are not a part of this group.' });
        }

        const isCreditor = split.creditorId === req.user.id;
        const isAdmin = member.role === 'ADMIN';

        if (!isCreditor && !isAdmin) {
            return res.status(403).json({
                message: 'Only the creditor or a group ADMIN can mark this split as settled.',
            });
        }

        const updatedSplit = await db.orm.public.ExpenseSplit
            .where({ id: splitId })
            .update({
                status: 'SETTLED',
                settledAt: new Date(),
            });

        return res.status(200).json({
            message: 'Split settled successfully.',
            split: updatedSplit,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation Failed ${error.message}` });
        }
        return res.status(500).json({ message: `Error in PATCH /settle/:splitId ${error.message}` });
    }
});

/**
 * Get all UNSETTLED splits inside a group (useful for the "who owes whom" view).
 */
settlementRoutes.get('/settlements/:groupId', verifyToken, async (req, res) => {
    try {
        const { groupId } = groupMembersSchema.parse(req.params);

        const membership = await db.orm.public.GroupMember
            .where({ groupId, userId: req.user.id })
            .first();

        if (!membership) {
            return res.status(403).json({ message: 'You are not a part of this group.' });
        }

        const expenses = await db.orm.public.Expense
            .where({ groupId })
            .all();
        const expenseIds = new Set(expenses.map((e) => e.id));

        const unsettled = await db.orm.public.ExpenseSplit
            .where({ status: 'UNSETTLED' })
            .all();

        const groupUnsettled = unsettled.filter((s) => expenseIds.has(s.expenseId));

        return res.status(200).json({ unsettledSplits: groupUnsettled });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation Failed ${error.message}` });
        }
        return res.status(500).json({ message: `Error in GET /settlements/:groupId ${error.message}` });
    }
});

export { settlementRoutes };
