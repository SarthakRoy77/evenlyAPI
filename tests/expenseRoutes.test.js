import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import request from 'supertest';

const mockExpense = {
    id: 10,
    title: 'Dinner',
    totalAmount: '100.00',
    currency: 'INR',
    groupId: 2,
    paidById: 1,
};

const mockSplit = {
    id: 20,
    expenseId: mockExpense.id,
    debtorId: 2,
    creditorId: 1,
    amount: '50.00',
    status: 'UNSETTLED',
};

const groupFirstMock = jest.fn();
const groupMemberFirstMock = jest.fn();
const expenseAllMock = jest.fn();
const expenseSplitAllMock = jest.fn();

const mockDb = {
    orm: {
        public: {
            Group: {
                where: jest.fn(() => ({
                    first: groupFirstMock,
                })),
            },
            GroupMember: {
                where: jest.fn(() => ({
                    first: groupMemberFirstMock,
                })),
            },
            Expense: {
                where: jest.fn(() => ({
                    all: expenseAllMock,
                })),
            },
            ExpenseSplit: {
                where: jest.fn(() => ({
                    all: expenseSplitAllMock,
                })),
            },
        },
    },
};

jest.unstable_mockModule('../dist/src/prisma/db.js', () => ({
    db: mockDb,
}));

jest.unstable_mockModule('../middleware/verifyToken.js', () => ({
    verifyToken: (req, _res, next) => {
        req.user = { id: 1 };
        next();
    },
}));

const { default: app } = await import('../app.js');

describe('GET /api/v1/expenses/:groupId', () => {
    beforeEach(() => {
        jest.clearAllMocks();

        groupFirstMock.mockResolvedValue({ id: 2 });
        groupMemberFirstMock.mockResolvedValue({ groupId: 2, userId: 1 });
        expenseAllMock.mockResolvedValue([mockExpense]);
        expenseSplitAllMock.mockResolvedValue([mockSplit]);
    });

    it('retrieves all expenses and their splits for a valid group', async () => {
        await request(app)
            .get('/api/v1/expenses/2')
            .expect(200)
            .expect('Content-Type', /json/)
            .expect({
                expenses: [
                    {
                        ...mockExpense,
                        splits: [mockSplit],
                    },
                ],
            });

        expect(groupFirstMock).toHaveBeenCalledTimes(1);
        expect(groupMemberFirstMock).toHaveBeenCalledTimes(1);
        expect(expenseAllMock).toHaveBeenCalledTimes(1);
    });

    it('returns 404 when the group does not exist', async () => {
        groupFirstMock.mockResolvedValueOnce(null);

        await request(app)
            .get('/api/v1/expenses/999')
            .expect(404)
            .expect('Content-Type', /json/);
    });

    it('returns 403 when the authenticated user is not a group member', async () => {
        groupMemberFirstMock.mockResolvedValueOnce(null);

        await request(app)
            .get('/api/v1/expenses/2')
            .expect(403)
            .expect('Content-Type', /json/);
    });

    it('returns 400 for a non-numeric groupId', async () => {
        await request(app)
            .get('/api/v1/expenses/abc')
            .expect(400)
            .expect('Content-Type', /json/);
    });
});
