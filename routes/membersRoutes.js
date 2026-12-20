import express from 'express'
import {db} from '../dist/src/prisma/db.js'
import {z} from 'zod'
import { verifyToken } from '../middleware/verifyToken.js'
import { membersSchema, groupMembersSchema } from '../middleware/zodSchema/membersSchema.js'
import {requiresBody} from '../middleware/requiresBody.js'

const membersRoutes = express.Router()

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


membersRoutes.post('/members/:id', verifyToken, requiresBody, async(req, res) => {
    try {
        const {id} = membersSchema.parse(req.params);
        const {groupId} = groupMembersSchema.parse(req.body);

       const existingGroup = await groupCheck(groupId)

        if (!existingGroup) {
            return res.status(404).json({message: `Group Id is not valid. Please enter a valid group ID.`})
        }

        const Admin = await db.orm.public.GroupMember
            .where({groupId: groupId, userId: req.user.id})
            .first()

        if (!Admin) {
            return res.status(403).json({message: `You are not a part of this group.`})
        }

        if (Admin.role !== "ADMIN") {
            return res.status(403).json({message: `You are not an ADMIN of this group. Please try again.`})
        }
        
        const User = await db.orm.public.User   
            .where({id: id})
            .first()

        if (!User) {
            return res.status(404).json({message: `User Id is not valid. Please enter a valid user ID.`})
        }

        const existingUser = await db.orm.public.GroupMember
            .where({groupId: groupId, userId: id})
            .first()

        if (existingUser) {
            return res.status(409).json({message: `The user is already a member of this group.`})
        }

        await db.orm.public.GroupMember 
            .create({groupId: groupId, userId: id, role: 'MEMBER'})   
        
        return res.status(201).json({message: `Group Member added successfully`})

        
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({message: `Validation Failed ${error.message}`})
        }
        return res.status(500).json({message: `Error in POST /member ${error.message}`})
    }
});

membersRoutes.delete('/members/:id', verifyToken, requiresBody, async (req, res) => {
    try {
        const {groupId} = groupMembersSchema.parse(req.body);
        const {id} = membersSchema.parse(req.params);

        const existingGroup = await groupCheck(groupId)

        if (!existingGroup) {
            return res.status(404).json({message: `Please send a valid group ID. A group with this id does not exist.`})
        }

        const Admin = await db.orm.public.GroupMember
            .where({groupId: groupId, userId: req.user.id})
            .first()

        if (!Admin) {
            return res.status(403).json({message: `You need to be a member of this group to remove a group member of this group.`})
        }

        if (Admin.role !== 'ADMIN') {
            return res.status(403).json({message: `You need to be a admin to remove a group member of this group.`})
        }

        const User = await db.orm.public.User   
            .where({id: id})
            .first()

        if (!User) {
            return res.status(404).json({message: `User Id is not valid. Please enter a valid user ID.`})
        }

        const existingUser = await db.orm.public.GroupMember
            .where({groupId: groupId, userId: id})
            .first()

        if (!existingUser) {
            return res.status(404).json({message: `The user is not in this group, Therefore is unable to remove.`});
        }  
        
        if (existingUser.role === 'ADMIN') {
            const admins = await db.orm.public.GroupMember
                .where({groupId: groupId, role: 'ADMIN'})
                .all();

            if (admins.length <= 1) {
                return res.status(400).json({
                    message: "Cannot remove a admin.."
                });
            }
        }

        const groupExpenses = await db.orm.public.Expense
            .where({groupId: groupId})
            .all();
        const groupExpenseIds = new Set(groupExpenses.map((e) => e.id));

        const debtorSplits = await db.orm.public.ExpenseSplit
            .where({debtorId: id, status: 'UNSETTLED'})
            .all();
        const creditorSplits = await db.orm.public.ExpenseSplit
            .where({creditorId: id, status: 'UNSETTLED'})
            .all();

        const hasUnsettledInGroup = [...debtorSplits, ...creditorSplits]
            .some((split) => groupExpenseIds.has(split.expenseId));

        if (hasUnsettledInGroup) {
            return res.status(409).json({
                message: `Cannot remove member with UNSETTLED splits in this group.`
            });
        }

        await db.orm.public.GroupMember
            .where({groupId: groupId, userId: id})
            .delete()

        return res.status(200).json({message: `Member removed from the group successfully.`});  

    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({message: `Validation Failed ${error.message}`})
        }
        return res.status(500).json({message: `Error in DELETE /members/:id ${error.message}`})
    }
});

membersRoutes.get('/members/:groupId', verifyToken, async (req, res) => {
    try {
        const { groupId } = groupMembersSchema.parse(req.params);
        
        const existingGroup = await groupCheck(groupId)

        if (!existingGroup) {
            return res.status(404).json({message: `Please send a valid group ID. A group with this id does not exist.`})
        }

        const membership = await db.orm.public.GroupMember
            .where({groupId: groupId, userId: req.user.id})
            .first()

        if (!membership) {
            return res.status(403).json({message: `You need to be a member of the given group`})
        }

        const allMembers = await db.orm.public.GroupMember
            .where({groupId: groupId})
            .all()
        
        return res.status(200).json({message: `All members retrieved successfully of the ${existingGroup.name} group`, allMembers: allMembers})

    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({message: `Validation failed ${error.message}`});
        }
        return res.status(500).json({message: `Error in GET /members/:groupId ${error.message}`})
    }
})
export {membersRoutes};
