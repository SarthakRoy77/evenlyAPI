# evenlyAPI

A RESTful Node.js and Express (ES Modules) API for group management, expense splitting, debt tracking, and manual settlements. It uses PostgreSQL, Prisma ORM 8, Zod validation, `bcrypt`, and JWT authentication with an `httpOnly` cookie. It does not integrate with a payment gateway.

## Requirements

- Node.js
- PostgreSQL

## Setup

Install dependencies:

```bash
npm install
```

Copy `.env.example` to `.env` and set the values for your local environment. See [Environment variables](#environment-variables).

Emit the Prisma contract, plan/apply database migrations, and compile the TypeScript sources:

```bash
npm run contract:emit
npx prisma migration plan
npx prisma db migrate
npx tsc
```

Start the API:

```bash
npm start
```

Run the Jest and Supertest suites:

```bash
npm test
```

## Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma. |
| `JWT_SECRET_KEY` | Secret used to sign and verify JWTs. |
| `PORT` | Port for the HTTP server. |
| `NODE_ENV` | Set to `production` to enable the secure cookie flag. |
| `CLIENT_URL` | CORS origin allowed to send credentials; defaults to `http://localhost:5173`. |

## API endpoints

All routes are mounted under `/api/v1`.

### Authentication

| Method and path | Description |
| --- | --- |
| `POST /register` | Validate registration details, hash the password, and create a user. |
| `POST /login` | Authenticate with username and password, then set the token cookie. |
| `POST /login/:id` | Authenticate with user ID and password, then set the token cookie. |
| `DELETE /logout` | Clear the token cookie; a token cookie must be present. |

### Groups and members

| Method and path | Description |
| --- | --- |
| `POST /group` | Create a group; the creator becomes an `ADMIN`. |
| `GET /group` | List groups the authenticated user belongs to. |
| `DELETE /group/:id/leave` | Leave a group unless doing so would remove its last admin. |
| `DELETE /group/:id` | Delete a group as one of its admins. |
| `POST /members/:id` | Add a user to the group ID supplied in the request body; requires an admin. |
| `DELETE /members/:id` | Remove a user from the group ID supplied in the request body; requires an admin and rejects removal when the user has unsettled splits in that group. |
| `GET /members/:groupId` | List the members of a group. |

### Expenses and settlements

| Method and path | Description |
| --- | --- |
| `POST /expense/:groupId` | Create an expense and its splits; requires a group admin. |
| `GET /expenses/:groupId` | List group expenses with their splits. |
| `DELETE /expense/:expenseId` | Delete an expense when none of its splits have been settled. |
| `PATCH /settle/:splitId` | Settle a split as its creditor or a group admin. |
| `GET /settlements/:groupId` | List unsettled splits in a group. |

Routes that access group data require authentication and group membership, with admin-only actions noted above. Successful responses use `200` or `201`; validation, authorization, missing-resource, and conflict errors return `4xx` responses.

## Data model

The Prisma contract defines `User`, `Group`, `GroupMember`, `Expense`, and `ExpenseSplit` models. Expense splits track debtor, creditor, amount, settlement status, and settlement time.

## Project structure

```text
evenlyAPI/
├── dist/                 # Compiled TypeScript output and Prisma client
├── middleware/           # Authentication, request checks, and Zod schemas
├── migrations/           # Database migrations
├── routes/               # Express route handlers
├── src/                  # TypeScript source, including the Prisma contract
├── tests/                # Jest and Supertest API tests
├── utils/                # Shared route utilities
├── app.js                # Express middleware and route mounting
├── server.js             # HTTP server entry point
└── prisma.config.ts      # Prisma configuration
```
