import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const userFixture = {
    id: 1,
    username: 'sarthak',
    email: 'sarthak@example.com',
    name: 'Sarthak Roy',
    password: 'stored-password',
};

const groupFixture = { id: 2, name: 'Trip' };
const memberFixture = { groupId: 2, userId: 1, role: 'ADMIN' };
const expenseFixture = {
    id: 10,
    title: 'Dinner',
    totalAmount: '100.00',
    currency: 'INR',
    groupId: 2,
    paidById: 1,
};
const splitFixture = {
    id: 20,
    expenseId: 10,
    debtorId: 2,
    creditorId: 1,
    amount: '50.00',
    status: 'UNSETTLED',
};

const makeModel = () => ({
    where: jest.fn(function () { return this; }),
    first: jest.fn(),
    all: jest.fn(),
    create: jest.fn(),
    createAll: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
});

const models = {
    User: makeModel(),
    Group: makeModel(),
    GroupMember: makeModel(),
    Expense: makeModel(),
    ExpenseSplit: makeModel(),
};

const mockDb = {
    orm: {
        public: models,
    },
};

const hashMock = jest.fn();
const compareMock = jest.fn();
let authenticatedUserId = 1;

jest.unstable_mockModule('../dist/src/prisma/db.js', () => ({ db: mockDb }));
jest.unstable_mockModule('../middleware/verifyToken.js', () => ({
    verifyToken: (req, _res, next) => {
        req.user = { id: authenticatedUserId };
        next();
    },
}));
jest.unstable_mockModule('bcrypt', () => ({
    default: { hash: hashMock, compare: compareMock },
}));

process.env.JWT_SECRET_KEY = 'test-secret';
const { default: app } = await import('../app.js');

describe('API routes', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        authenticatedUserId = 1;

        models.User.first.mockResolvedValue(userFixture);
        models.User.all.mockResolvedValue([]);
        models.User.create.mockResolvedValue({ ...userFixture });
        models.Group.first.mockResolvedValue(groupFixture);
        models.Group.all.mockResolvedValue([groupFixture]);
        models.Group.create.mockResolvedValue(groupFixture);
        models.Group.delete.mockResolvedValue(1);
        models.GroupMember.first.mockResolvedValue(memberFixture);
        models.GroupMember.all.mockResolvedValue([memberFixture]);
        models.GroupMember.create.mockResolvedValue(memberFixture);
        models.GroupMember.delete.mockResolvedValue(1);
        models.Expense.first.mockResolvedValue(expenseFixture);
        models.Expense.all.mockResolvedValue([expenseFixture]);
        models.Expense.create.mockResolvedValue(expenseFixture);
        models.Expense.delete.mockResolvedValue(1);
        models.ExpenseSplit.first.mockResolvedValue(splitFixture);
        models.ExpenseSplit.all.mockResolvedValue([splitFixture]);
        models.ExpenseSplit.createAll.mockResolvedValue([splitFixture]);
        models.ExpenseSplit.delete.mockResolvedValue(1);
        models.ExpenseSplit.update.mockResolvedValue({ ...splitFixture, status: 'SETTLED' });
        hashMock.mockResolvedValue('hashed-password');
        compareMock.mockResolvedValue(true);
    });

    describe('authentication', () => {
        it('registers a user without returning the password', async () => {
            await request(app)
                .post('/api/v1/register')
                .send({
                    username: 'sarthak',
                    password: 'secret1',
                    name: 'Sarthak Roy',
                    email: 'sarthak@example.com',
                })
                .expect(201)
                .expect(({ body }) => {
                    expect(body.user).not.toHaveProperty('password');
                    expect(body.user.username).toBe('sarthak');
                });

            expect(hashMock).toHaveBeenCalledWith('secret1', 10);
            expect(models.User.create).toHaveBeenCalledWith(expect.objectContaining({
                password: 'hashed-password',
            }));
        });

        it('rejects invalid registration data', async () => {
            await request(app)
                .post('/api/v1/register')
                .send({ username: 'ab', password: 'short', name: 'X', email: 'invalid' })
                .expect(400);

            expect(models.User.create).not.toHaveBeenCalled();
        });

        it('logs in by username and sets an HTTP-only token cookie', async () => {
            await request(app)
                .post('/api/v1/login')
                .send({ username: 'sarthak', password: 'secret1' })
                .expect(200)
                .expect('Set-Cookie', /token=.*HttpOnly/);

            expect(models.User.where).toHaveBeenCalledWith({ username: 'sarthak' });
            expect(compareMock).toHaveBeenCalledWith('secret1', userFixture.password);
        });

        it('rejects invalid credentials', async () => {
            compareMock.mockResolvedValueOnce(false);

            await request(app)
                .post('/api/v1/login')
                .send({ username: 'sarthak', password: 'wrong-password' })
                .expect(401);
        });

        it('blocks login when a token cookie is already present', async () => {
            await request(app)
                .post('/api/v1/login')
                .set('Cookie', 'token=already-logged-in')
                .send({ username: 'sarthak', password: 'secret1' })
                .expect(400);

            expect(models.User.where).not.toHaveBeenCalled();
        });

        it('logs in by user ID and rejects an invalid ID', async () => {
            await request(app)
                .post('/api/v1/login/1')
                .send({ password: 'secret1' })
                .expect(200)
                .expect('Set-Cookie', /token=/);

            await request(app)
                .post('/api/v1/login/not-an-id')
                .send({ password: 'secret1' })
                .expect(400);
        });

        it('logs out and requires a cookie to do so', async () => {
            await request(app)
                .delete('/api/v1/logout')
                .set('Cookie', 'token=existing-token')
                .expect(200)
                .expect('Set-Cookie', /token=;/);

            await request(app).delete('/api/v1/logout').expect(400);
        });
    });

    describe('groups', () => {
        it('creates a group for the authenticated user', async () => {
            await request(app)
                .post('/api/v1/group')
                .send({ name: 'Trip' })
                .expect(201)
                .expect(({ body }) => expect(body.group).toEqual(groupFixture));

            expect(models.Group.create).toHaveBeenCalledWith(expect.objectContaining({
                name: 'Trip',
                members: expect.any(Function),
            }));
        });

        it('lists groups and returns the empty state', async () => {
            await request(app).get('/api/v1/group').expect(200).expect(({ body }) => {
                expect(body.allGroups).toEqual([groupFixture]);
            });

            models.Group.all.mockResolvedValueOnce([]);
            await request(app).get('/api/v1/group').expect(200).expect(({ body }) => {
                expect(body.allGroups).toEqual([]);
            });
        });

        it('allows a member to leave when another admin remains', async () => {
            models.GroupMember.all.mockResolvedValueOnce([
                memberFixture,
                { groupId: 2, userId: 3, role: 'ADMIN' },
            ]);

            await request(app).delete('/api/v1/group/2/leave').expect(200);
            expect(models.GroupMember.delete).toHaveBeenCalledTimes(1);
        });

        it('prevents the last admin from leaving and validates group IDs', async () => {
            models.GroupMember.all.mockResolvedValueOnce([memberFixture]);
            await request(app).delete('/api/v1/group/2/leave').expect(400);
            expect(models.GroupMember.delete).not.toHaveBeenCalled();

            await request(app).delete('/api/v1/group/invalid/leave').expect(400);
        });

        it('deletes a group for an admin and forbids a regular member', async () => {
            await request(app).delete('/api/v1/group/2').expect(200);
            expect(models.Group.delete).toHaveBeenCalledTimes(1);

            models.GroupMember.first.mockResolvedValueOnce({
                groupId: 2,
                userId: 1,
                role: 'MEMBER',
            });
            await request(app).delete('/api/v1/group/2').expect(403);
        });
    });

    describe('members', () => {
        it('adds a user to a group and rejects duplicate membership', async () => {
            models.GroupMember.first
                .mockResolvedValueOnce(memberFixture)
                .mockResolvedValueOnce(null);

            await request(app)
                .post('/api/v1/members/3')
                .send({ groupId: 2 })
                .expect(201);
            expect(models.GroupMember.create).toHaveBeenCalledWith({
                groupId: 2,
                userId: 3,
                role: 'MEMBER',
            });

            models.GroupMember.first
                .mockResolvedValueOnce(memberFixture)
                .mockResolvedValueOnce(memberFixture);
            await request(app)
                .post('/api/v1/members/3')
                .send({ groupId: 2 })
                .expect(409);
        });

        it('lists members only for a group member', async () => {
            await request(app).get('/api/v1/members/2').expect(200).expect(({ body }) => {
                expect(body.allMembers).toEqual([memberFixture]);
            });

            models.GroupMember.first.mockResolvedValueOnce(null);
            await request(app).get('/api/v1/members/2').expect(403);
        });

        it('removes a member without unsettled group splits', async () => {
            models.GroupMember.first
                .mockResolvedValueOnce(memberFixture)
                .mockResolvedValueOnce({ groupId: 2, userId: 3, role: 'MEMBER' });
            models.Expense.all.mockResolvedValueOnce([expenseFixture]);
            models.ExpenseSplit.all
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([]);

            await request(app)
                .delete('/api/v1/members/3')
                .send({ groupId: 2 })
                .expect(200);
            expect(models.GroupMember.delete).toHaveBeenCalledTimes(1);
        });

        it('prevents removing a member with unsettled splits in the group', async () => {
            models.GroupMember.first
                .mockResolvedValueOnce(memberFixture)
                .mockResolvedValueOnce({ groupId: 2, userId: 3, role: 'MEMBER' });
            models.Expense.all.mockResolvedValueOnce([expenseFixture]);
            models.ExpenseSplit.all
                .mockResolvedValueOnce([{ ...splitFixture, debtorId: 3 }])
                .mockResolvedValueOnce([]);

            await request(app)
                .delete('/api/v1/members/3')
                .send({ groupId: 2 })
                .expect(409);
            expect(models.GroupMember.delete).not.toHaveBeenCalled();
        });
    });

    describe('expenses', () => {
        it('creates an expense and its splits for a group admin', async () => {
            models.GroupMember.all.mockResolvedValueOnce([
                { groupId: 2, userId: 1 },
                { groupId: 2, userId: 2 },
            ]);

            await request(app)
                .post('/api/v1/expense/2')
                .send({
                    title: 'Dinner',
                    totalAmount: '100.00',
                    paidById: 1,
                    splits: [{ debtorId: 2, amount: '50.00' }],
                })
                .expect(201)
                .expect(({ body }) => {
                    expect(body.expense).toEqual(expenseFixture);
                    expect(body.splits).toEqual([splitFixture]);
                });

            expect(models.Expense.create).toHaveBeenCalledWith(expect.objectContaining({
                currency: 'INR',
                groupId: 2,
            }));
            expect(models.ExpenseSplit.createAll).toHaveBeenCalledWith([expect.objectContaining({
                expenseId: expenseFixture.id,
                debtorId: 2,
                creditorId: 1,
            })]);
        });

        it('rejects expense splits for people outside the group', async () => {
            models.GroupMember.all.mockResolvedValueOnce([{ groupId: 2, userId: 1 }]);

            await request(app)
                .post('/api/v1/expense/2')
                .send({
                    title: 'Dinner',
                    totalAmount: '100.00',
                    paidById: 1,
                    splits: [{ debtorId: 3, amount: '50.00' }],
                })
                .expect(400);
            expect(models.Expense.create).not.toHaveBeenCalled();
        });

        it('deletes an expense with no settled splits and blocks settled expenses', async () => {
            models.ExpenseSplit.all.mockResolvedValueOnce([splitFixture]);
            await request(app).delete('/api/v1/expense/10').expect(200);
            expect(models.Expense.delete).toHaveBeenCalledTimes(1);

            models.ExpenseSplit.all.mockResolvedValueOnce([
                { ...splitFixture, status: 'SETTLED' },
            ]);
            await request(app).delete('/api/v1/expense/10').expect(409);
        });
    });

    describe('settlements', () => {
        it('settles a split for its creditor', async () => {
            await request(app)
                .patch('/api/v1/settle/20')
                .expect(200)
                .expect(({ body }) => expect(body.split.status).toBe('SETTLED'));

            expect(models.ExpenseSplit.update).toHaveBeenCalledWith(expect.objectContaining({
                status: 'SETTLED',
                settledAt: expect.any(Date),
            }));
        });

        it("forbids an ordinary member from settling another member's split", async () => {
            authenticatedUserId = 2;
            models.GroupMember.first.mockResolvedValueOnce({
                groupId: 2,
                userId: 2,
                role: 'MEMBER',
            });

            await request(app).patch('/api/v1/settle/20').expect(403);
            expect(models.ExpenseSplit.update).not.toHaveBeenCalled();
        });

        it('rejects an already-settled split and lists unsettled group splits', async () => {
            models.ExpenseSplit.first.mockResolvedValueOnce({
                ...splitFixture,
                status: 'SETTLED',
            });
            await request(app).patch('/api/v1/settle/20').expect(409);

            await request(app)
                .get('/api/v1/settlements/2')
                .expect(200)
                .expect(({ body }) => expect(body.unsettledSplits).toEqual([splitFixture]));
        });
    });
});
