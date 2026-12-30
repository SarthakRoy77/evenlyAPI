import { db } from '../dist/src/prisma/db.js';

export function getGroupById(groupId) {
    return db.orm.public.Group
        .where({ id: groupId })
        .first();
}
