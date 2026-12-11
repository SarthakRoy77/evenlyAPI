# evenlyAPI

An Express API that enables users to split and share expenses efficiently.

---

## Quick Setup & Running

### !INSTALL NODE FIRST

- Install all required dependencies from `package.json`:

```bash
npm install
```

- Update the database schema in Prisma ORM 8 Release Candidate and compile TypeScript:

```bash
npx prisma contract emit
npx prisma migration plan
npx prisma db migrate
npx tsc
```

- Run the API on the `PORT` specified in `.env`:

```bash
node server.js
```

---

## Environment Variables (`.env`)

Configure these variables before starting the server:

- `PORT` — Port number the Express server listens on
- `JWT_SECRET_KEY` — Secret key used to sign and verify JWT tokens
- `NODE_ENV` — Environment mode (for example, `development` or `production`; controls secure cookie flags and dev-only routes)
- Database connection variables required by your Prisma/ORM configuration

---

## Project Structure (In Progress)

- `server.js` — Application entry point
- `routes/` — Express route modules (authentication and group routes)
- `middleware/` — Request validation and auth middleware (`requiresBody.js`, `verifyToken.js`, and Zod schemas under `zodSchema/`)
- `dist/src/prisma/db.js` — Compiled database/ORM client instance

---

## Endpoints Built So Far

### Auth Routes

- `POST /register` — Validates body with `userSchema`, hashes password with `bcrypt`, creates a user, and returns sanitized user data (`201`).
- `POST /login` — Validates credentials (`username` and `password`), checks existing login cookie, verifies password, signs a 1-hour JWT, and sets an `httpOnly` `token` cookie (`200`).
- `POST /login/:id` — Validates `id` and `password` (`loginByIdSchema`), authenticates by user ID, signs a 1-hour JWT, and sets the `token` cookie (`200`). *(For local development convenience.)*
- `DELETE /logout` — Protected by `verifyToken`; clears the `token` cookie (`200`).

### Group Routes

- `POST /group` — Protected by `verifyToken` and `requiresBody`; validates `name` with `groupSchema` and creates a group with the creator added as `ADMIN` (`201`).
- `GET /group` — Protected by `verifyToken`; returns all groups where the authenticated user is a member (`200`).
- `DELETE /group/:id/leave` — Protected by `verifyToken`; validates `id` (`deleteById`), verifies group existence and membership, guards against leaving as the last `ADMIN`, and removes the user's membership (`200`).
- `DELETE /group/:id` — Protected by `verifyToken`; validates `id` (`deleteById`), confirms the requester is a group `ADMIN`, removes group memberships, and deletes the group (`200`).
