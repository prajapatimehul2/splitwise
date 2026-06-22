# Splitwise Lite

Track shared expenses, see who owes whom, and settle up. Built per [`PROJECT_PLAN.md`](./PROJECT_PLAN.md).

**Stack:** Next.js 14 (App Router) · TypeScript · PostgreSQL · Prisma · NextAuth (credentials) · Tailwind CSS

## Features (Phases 0–6)

- Email/password **sign-up & sign-in** (bcrypt-hashed, JWT sessions, protected routes)
- **Groups** with members (add by email)
- **Expenses** — equal / exact / percentage splits, edit-free delete, categories
- **Balances** — net per member + greedy "who owes whom" debt simplification
- **Settlements** + combined **activity feed**
- Calm, Notion-inspired UI (see `PROJECT_PLAN.md` §5b)

## Local development

Requires Node 20+ and Docker.

```bash
# 1. Install deps
npm install

# 2. Env
cp .env.example .env        # adjust if needed (DB is mapped to host port 5435)

# 3. Start Postgres
docker compose up -d

# 4. Sync schema + seed demo data
npm run db:push
npm run db:seed             # creates demo users + "Apartment 4B" group

# 5. Run
npm run dev                 # http://localhost:3000
```

**Demo login:** `alex@example.com` / `password123`
(also `bo@example.com`, `cy@example.com`, same password)

> Note: if port 3000 or 5435 is taken on your machine, run `PORT=3100 npm run dev`
> and/or change the host port in `docker-compose.yml` + `DATABASE_URL`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run start` | Run the production build |
| `npm run type-check` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (balance logic) |
| `npm run db:push` | Sync Prisma schema to DB |
| `npm run db:migrate` | Create a dev migration |
| `npm run db:seed` | Seed demo data |

## Project layout

```
prisma/schema.prisma        Data model (User, Group, GroupMember, Expense, ExpenseSplit, Settlement)
src/lib/balances.ts         Pure net + simplify-debts + split builders (unit-tested)
src/lib/groups.ts           Loads a group and computes balances
src/lib/auth.ts             NextAuth config (credentials)
src/app/actions.ts          Server actions (groups, expenses, settlements)
src/app/(auth)/             Sign-in / sign-up
src/app/(app)/              Authenticated app shell, dashboard, group pages
src/components/             UI primitives, forms, sidebar
```

## Remaining (Phases 7–8)

Deploy to AWS EC2 and the GitHub Actions CI/CD pipeline are specified in
`PROJECT_PLAN.md` §8–9. **These need a GitHub repo** — not yet created (see the
plan's final section).
