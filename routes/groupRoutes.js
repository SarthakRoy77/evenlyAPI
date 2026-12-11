import express from 'express';
import {db} from '../dist/src/prisma/db.js';
import {verifyToken} from '../middleware/verifyToken.js';
import {groupSchema} from '../middleware/zodSchema/groupSchema.js';
import {z} from "zod";

const groupRoutes = express.Router();

groupRoutes.post('/group', verifyToken, async (req, res) => {
    try {
        const {name} = groupSchema.parse(req.body);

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
        const userId = req.user.id

        const allGroups = await db.orm.public.Group
            .where((g) => g.members.some((m) => m.userId.eq(userId)))
            .all()

        if (!allGroups) {
            return res.status(404).json({message : `You are not an part of any group. Make a group or ask a admin to be part of their group`})
        }

        return res.status(200).json({message : `All groups retrieved successfully`, allGroups});
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({message : `Validation Failed ${error.message}`})
        }
        return res.status(500).json({message : `Error in GET /groups ${error.message}`})
    }
});

export {groupRoutes};
