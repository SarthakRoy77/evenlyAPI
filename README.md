# evenlyAPI

A RESTful Node.js and Express (ES Modules) API for group management, expense splitting, debt tracking, and manual settlements—built with PostgreSQL, Prisma ORM 8, Zod validation, `bcrypt`, and JWT `httpOnly` cookie authentication (no third-party payment gateway integration).

---

## Quick Setup & Running

### Prerequisites

* Install **Node.js** and **PostgreSQL** before running the project.

#### Node.js Installation Link
- Link: https://nodejs.org/en/download

#### PostgreSQL Installation Link
- Link: https://www.postgresql.org/download

### Installation

```bash
npm install
```

### Database & Build

Update the schema and apply migrations with Prisma ORM 8 Release Candidate:

```bash
npx prisma contract emit
npx prisma migration plan
npx prisma db migrate
```

If your project includes compiled TypeScript artifacts under `dist/`, run:

```bash
npx tsc
```

### Start the Server

Run the API on the `PORT` specified in `.env`:

```bash
npm start
```

### Test the API's expense route

Test the API with built in Jest and Supertest tests:

```bash
npm test
```

---

## Environment Variables (`.env`)

Configure these variables before starting the server:

* `PORT` — Port number the Express server listens on
* `JWT_SECRET_KEY` — Secret key used to sign and verify JWT tokens
* `NODE_ENV` — Environment mode (for example, `development` or `production`; controls `httpOnly`/secure cookie flags and dev-only routes)
* `DATABASE_URL` — PostgreSQL connection string used by Prisma ORM 8

---

## Project Structure (In Progress)

* `server.js` — Application entry point (`cors`, `cookie-parser`, Express router mounting)
* `routes/` — Modular Express route handlers:
  * Auth routes (registration, login, logout)
  * `groupRoutes.js` — Group creation, listing, leaving, and deletion
  * `membersRoutes.js` — Group member administration and role-based `ADMIN` checks
  * Expense & split routes — Transactional expense creation, split/rounding-remainder handling, unsettled debt queries, and manual settlements
* `middleware/` — Request validation and auth middleware (`requiresBody.js`, `verifyToken.js`, and Zod schemas under `zodSchema/`)
* `dist/src/prisma/db.js` — Database/ORM client instance

---

## Data Model Overview (Prisma ORM 8)

* **Relational Models:** `User`, `Group`, `GroupMember`, `Expense`, and `ExpenseSplit`
* **Financial Precision:** `Decimal` types and status enums to track ledger transitions, rounding remainders, unsettled debts, and manual settlements
* **Indexes:** Verified against Prisma migrations

---

## Endpoints Built So Far

### Auth Routes

* `POST /register` — Validates body with `userSchema`, hashes password with `bcrypt`, creates a user, and returns sanitized user data (`201`).
* `POST /login` — Validates credentials (`username` and `password`), checks existing login cookie, verifies password, signs a 1-hour JWT, and sets an `httpOnly` `token` cookie (`200`).
* `POST /login/:id` — Validates `id` and `password` (`loginByIdSchema`), authenticates by user ID, signs a 1-hour JWT, and sets the `token` cookie (`200`). *(For local development convenience.)*
* `DELETE /logout` — Protected by `verifyToken`; clears the `token` cookie (`200`).

### Group Routes

* `POST /group` — Protected by `verifyToken` and `requiresBody`; validates `name` with `groupSchema` and creates a group with the creator added as `ADMIN` (`201`).
* `GET /group` — Protected by `verifyToken`; returns all groups where the authenticated user is a member (`200`).
* `DELETE /group/:id/leave` — Protected by `verifyToken`; validates `id` (`deleteById`), verifies group existence and membership, guards against leaving as the last `ADMIN`, and removes the user's membership (`200`).
* `DELETE /group/:id` — Protected by `verifyToken`; validates `id` (`deleteById`), confirms the requester is a group `ADMIN`, removes group memberships, and deletes the group (`200`).

### Planned / In-Progress Routes

* **Members (`membersRoutes.js`)** — Add, list, update roles, and remove group members under `ADMIN` checks.
* **Expenses & Splits** — Atomic `prisma.$transaction` expense creation, equal/custom split calculation with remainder distribution, balance/debt summaries, and manual settlement endpoints.