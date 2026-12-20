import express from 'express';
import { db } from '../dist/src/prisma/db.js';
import { z } from 'zod';
import { verifyToken } from '../middleware/verifyToken.js';
import { requiresBody } from '../middleware/requiresBody.js';
import { groupMembersSchema } from '../middleware/zodSchema/membersSchema.js';
import { createExpenseBodySchema } from '../middleware/zodSchema/expenseSchema.js';

const expenseRoutes = express.Router();

/**
 * Pass a group Id that is parsed by the ZOD schema
 *
 * @param {Int} groupId
 * @returns {Group}
 */
async function groupCheck(groupId) {
    const existingGroup = await db.orm.public.Group
        .where({ id: groupId })
        .first();

    return existingGroup;
}

expenseRoutes.post('/expense/:groupId', verifyToken, requiresBody, async (req, res) => {
    try {
        const { groupId } = groupMembersSchema.parse(req.params);

        const existingGroup = await groupCheck(groupId);
        if (!existingGroup) {
            return res.status(404).json({ message: 'The groupId is invalid.' });
        }

        const admin = await db.orm.public.GroupMember
            .where({ groupId, userId: req.user.id })
            .first();

        if (!admin) {
            return res.status(403).json({ message: 'You are not a part of this group.' });
        }

        if (admin.role !== 'ADMIN') {
            return res.status(403).json({ message: 'You are not an ADMIN of this group. Please try again.' });
        }

        const body = createExpenseBodySchema.parse(req.body);
        const currency = (body.currency ?? 'INR').toUpperCase();

        const members = await db.orm.public.GroupMember
            .where({ groupId })
            .all();
        const memberIds = new Set(members.map((m) => m.userId));

        if (!memberIds.has(body.paidById)) {
            return res.status(400).json({ message: 'paidById must belong to this group.' });
        }

        const seenDebtors = new Set();
        const splitRows = [];

        for (const split of body.splits) {
            if (split.debtorId === body.paidById) continue;
            if (!memberIds.has(split.debtorId)) {
                return res.status(400).json({ message: `User ${split.debtorId} is not a member of this group.` });
            }
            if (seenDebtors.has(split.debtorId)) continue;
            seenDebtors.add(split.debtorId);

            splitRows.push({
                debtorId: split.debtorId,
                creditorId: body.paidById,
                amount: split.amount,
                status: 'UNSETTLED',
            });
        }

        const expense = await db.orm.public.Expense.create({
            title: body.title,
            totalAmount: body.totalAmount,
            currency,
            groupId,
            paidById: body.paidById,
        });

        const splits = splitRows.length > 0
            ? await db.orm.public.ExpenseSplit.createAll(
                splitRows.map((split) => ({
                    expenseId: expense.id,
                    ...split,
                }))
            )
            : [];

        return res.status(201).json({ expense, splits });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation Failed ${error.message}` });
        }
        return res.status(500).json({ message: `Error in POST /expense/:groupId ${error.message}` });
    }
});

expenseRoutes.get('/expenses/:groupId', verifyToken, async (req, res) => {
    try {
        const { groupId } = groupMembersSchema.parse(req.params);

        const existingGroup = await groupCheck(groupId);
        if (!existingGroup) {
            return res.status(404).json({ message: 'The groupId is invalid.' });
        }

        const membership = await db.orm.public.GroupMember
            .where({ groupId, userId: req.user.id })
            .first();

        if (!membership) {
            return res.status(403).json({ message: 'You are not a part of this group.' });
        }

        const expenses = await db.orm.public.Expense
            .where({ groupId })
            .all();

        const expensesWithSplits = await Promise.all(
            expenses.map(async (expense) => {
                const splits = await db.orm.public.ExpenseSplit
                    .where({ expenseId: expense.id })
                    .all();
                return { ...expense, splits };
            })
        );

        return res.status(200).json({ expenses: expensesWithSplits });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation Failed ${error.message}` });
        }
        return res.status(500).json({ message: `Error in GET /expenses/:groupId ${error.message}` });
    }
});

expenseRoutes.delete('/expense/:expenseId', verifyToken, async (req, res) => {
    try {
        const expenseId = z.coerce.number().int().positive().parse(req.params.expenseId);

        const expense = await db.orm.public.Expense
            .where({ id: expenseId })
            .first();

        if (!expense) {
            return res.status(404).json({ message: 'Expense not found.' });
        }

        const membership = await db.orm.public.GroupMember
            .where({ groupId: expense.groupId, userId: req.user.id })
            .first();

        if (!membership) {
            return res.status(403).json({ message: 'You are not a part of this group.' });
        }

        const splits = await db.orm.public.ExpenseSplit
            .where({ expenseId })
            .all();

        if (splits.some((split) => split.status === 'SETTLED')) {
            return res.status(409).json({ message: 'Cannot delete an expense that has SETTLED splits.' });
        }

        await db.orm.public.ExpenseSplit
            .where({ expenseId })
            .delete();

        await db.orm.public.Expense
            .where({ id: expenseId })
            .delete();

        return res.status(200).json({ message: 'Expense deleted successfully.' });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation Failed ${error.message}` });
        }
        return res.status(500).json({ message: `Error in DELETE /expense/:expenseId ${error.message}` });
    }
});

export { expenseRoutes };
