import express from 'express';
import {db} from '../dist/src/prisma/db.js'
import {z} from 'zod';
import { verifyToken } from '../middleware/verifyToken.js';
import { requiresBody } from '../middleware/requiresBody.js';
import { groupMembersSchema } from '../middleware/zodSchema/membersSchema.js';
import { createExpenseBodySchema } from '../middleware/expenseSchema.js';

const expenseRoutes = express.Router()

/**
 * Pass a group Id that is parsed by the ZOD schema 
 * 
 * @param {Int} groupId
 * @returns {Group} 
 */

async function groupCheck(groupId) {
    const existingGroup = await db.orm.public.Group
            .where({id: groupId})
            .first()

    return existingGroup
}

expenseRoutes.post('/expense/:groupId', verifyToken, requiresBody, async (req, res) => {
    try {
        const { groupId } = groupMembersSchema.parse(req.params);

        const existingGroup = await groupCheck(groupId);
        if (!existingGroup) {
            return res.status(404).json({ message: `The groupId is invalid.` });
        }

        const admin = await db.orm.public.GroupMember
            .where({ groupId, userId: req.user.id })
            .first();

        if (!admin) {
            return res.status(403).json({ message: `You are not a part of this group.` });
        }

        if (admin.role !== "ADMIN") {
            return res.status(403).json({ message: `You are not an ADMIN of this group. Please try again.` });
        }

        const body = createExpenseBodySchema.parse(req.body);
        const currency = (body.currency ?? "INR").toUpperCase();

        const members = await db.orm.public.GroupMember
            .where({ groupId })
            .all();
        const memberIds = new Set(members.map((m) => m.userId));

        if (!memberIds.has(body.paidById)) {
            return res.status(400).json({ message: `paidById must belong to this group.` });
        }

        const splitRows = body.splits
            .filter((split) => split.debtorId !== body.paidById)
            .map((split) => ({
                debtorId: split.debtorId,
                creditorId: body.paidById,
                amount: split.amount,
                status: "UNSETTLED",
            }));

        for (const split of splitRows) {
            if (!memberIds.has(split.debtorId)) {
                return res.status(400).json({ message: `User ${split.debtorId} is not a member of this group.` });
            }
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

export {expenseRoutes};
