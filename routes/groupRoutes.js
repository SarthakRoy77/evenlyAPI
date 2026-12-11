import express from 'express';
import { db } from '../dist/src/prisma/db.js';
import { verifyToken } from '../middleware/verifyToken.js';
import { requiresBody } from '../middleware/requiresBody.js';
import { groupSchema, deleteById } from '../middleware/zodSchema/groupSchema.js';
import { z } from "zod";

const groupRoutes = express.Router();

groupRoutes.post('/group', verifyToken, requiresBody, async (req, res) => {
    try {
        const { name } = groupSchema.parse(req.body);

        const group = await db.orm.public.Group
            .create({
                name,
                members: (m) => m.create([{
                    userId: req.user.id,
                    role: 'ADMIN'
                }])
            });

        return res.status(201).json({ message: "Group created successfully", group });
    }
    catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation failed: ${error.message}` });
        }

        return res.status(500).json({ message: `Error in POST /group ${error.message}` });
    }
});

groupRoutes.get('/group', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const allGroups = await db.orm.public.Group
            .where((g) => g.members.some((m) => m.userId.eq(userId)))
            .all();

        if (!allGroups || allGroups.length === 0) {
            return res.status(404).json({ message: `You are not a part of any group. Make a group or ask an admin to be part of their group` });
        }

        return res.status(200).json({ message: `All groups retrieved successfully`, allGroups });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation Failed ${error.message}` });
        }
        return res.status(500).json({ message: `Error in GET /groups ${error.message}` });
    }
});

groupRoutes.delete('/group/:id/leave', verifyToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { id: groupId } = deleteById.parse({ id: req.params.id });

        const group = await db.orm.public.Group
            .whereUnique({ id: groupId })
            .first();

        if (!group) {
            return res.status(404).json({ message: "Group not found." });
        }

        const membership = await db.orm.public.GroupMember
            .where((m) => m.groupId.eq(groupId).and(m.userId.eq(userId)))
            .first();

        if (!membership) {
            return res.status(404).json({ message: "You are not a member of this group." });
        }

        if (membership.role === 'ADMIN') {
            const admins = await db.orm.public.GroupMember
                .where((m) => m.groupId.eq(groupId).and(m.role.eq('ADMIN')))
                .all();

            if (admins.length <= 1) {
                return res.status(400).json({
                    message: "You are the last admin. Promote another member to ADMIN or delete the group before leaving."
                });
            }
        }

        await db.orm.public.GroupMember
            .where((m) => m.groupId.eq(groupId).and(m.userId.eq(userId)))
            .delete();

        return res.status(200).json({ message: "You have left the group successfully." });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ message: `Validation failed: ${error.message}` });
        }

        return res.status(500).json({ message: `Error in DELETE /group/:id/leave ${error.message}` });
    }
});

export { groupRoutes };
