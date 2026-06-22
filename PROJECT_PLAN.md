# Splitwise-Lite — Expense / Bill Splitter

A small but production-shaped web app to track shared expenses among roommates/friends, compute who owes whom, and settle up.

**Stack:** Next.js (App Router) · PostgreSQL · NextAuth · Deployed on AWS EC2 · CI/CD via GitHub Actions

---

## 1. Goals & Scope

### Core value
Let a group log shared expenses, automatically compute net balances ("who owes whom"), and record settlements.

### MVP feature set
- **Auth:** email/password sign-up & sign-in (sessions, hashed passwords)
- **Groups:** create a group, invite/add members
- **Expenses:** add an expense (amount, payer, split type), edit, delete
- **Splits:** equal split (MVP), then exact-amount and percentage
- **Balances:** per-group "who owes whom" + simplified settle-up suggestions
- **Settlements:** record a payment that clears/reduces a balance
- **History:** chronological activity feed per group

### Explicitly out of scope (v1)
Multi-currency, receipt OCR, push notifications, mobile app, payment-gateway integration.

---

## 2. Architecture Overview

```
┌──────────────┐     HTTPS      ┌────────────────────────────┐
│   Browser    │ ─────────────▶ │  AWS EC2 (Ubuntu)          │
│ (Next.js UI) │                │  ┌──────────────────────┐  │
└──────────────┘                │  │ Nginx (reverse proxy)│  │
                                │  └──────────┬───────────┘  │
                                │             ▼              │
                                │  ┌──────────────────────┐  │
                                │  │ Next.js (Node, PM2)  │  │
                                │  │  - App Router pages  │  │
                                │  │  - Route handlers /  │  │
                                │  │    Server Actions    │  │
                                │  └──────────┬───────────┘  │
                                └─────────────┼──────────────┘
                                              ▼
                                  ┌────────────────────────┐
                                  │ PostgreSQL              │
                                  │ (RDS  OR  on same EC2)  │
                                  └────────────────────────┘
```

**Decision:** Run Postgres on **AWS RDS** for production durability, or on the **same EC2 box via Docker** to keep costs near-zero for a learning project. Plan below supports both.

---

## 3. Tech Stack & Key Libraries

| Layer            | Choice                                  | Why                                        |
|------------------|-----------------------------------------|--------------------------------------------|
| Framework        | Next.js 14+ (App Router)                | SSR + API routes in one codebase           |
| Language         | TypeScript                              | Type safety across DB → UI                 |
| Auth             | NextAuth (Auth.js) — Credentials provider | Battle-tested sessions, easy to extend     |
| Password hashing | bcrypt / argon2                         | Never store plaintext                      |
| ORM              | Prisma                                  | Type-safe queries + migrations             |
| Database         | PostgreSQL 15+                          | Relational data fits expenses/splits       |
| Validation       | Zod                                     | Validate forms & API inputs                |
| UI               | Tailwind CSS + shadcn/ui                | Fast, clean, accessible components         |
| Process manager  | PM2                                     | Keep Node alive + restart on crash         |
| Reverse proxy    | Nginx + Certbot (Let's Encrypt)         | TLS termination + routing                  |
| CI/CD            | GitHub Actions                          | Lint, test, build, deploy to EC2           |

---

## 4. Data Model

```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String
  password  String                 // hashed
  createdAt DateTime @default(now())

  memberships GroupMember[]
  paidExpenses Expense[] @relation("payer")
}

model Group {
  id        String   @id @default(cuid())
  name      String
  createdAt DateTime @default(now())

  members  GroupMember[]
  expenses Expense[]
}

model GroupMember {
  id       String @id @default(cuid())
  group    Group  @relation(fields: [groupId], references: [id])
  groupId  String
  user     User   @relation(fields: [userId], references: [id])
  userId   String
  role     String @default("member")   // owner | member

  @@unique([groupId, userId])
}

model Expense {
  id          String   @id @default(cuid())
  group       Group    @relation(fields: [groupId], references: [id])
  groupId     String
  description String
  amount      Decimal  @db.Decimal(10, 2)
  payer       User     @relation("payer", fields: [payerId], references: [id])
  payerId     String
  createdAt   DateTime @default(now())

  splits ExpenseSplit[]
}

model ExpenseSplit {
  id        String  @id @default(cuid())
  expense   Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)
  expenseId String
  userId    String                       // member who owes this share
  amount    Decimal @db.Decimal(10, 2)   // their portion
}

model Settlement {
  id        String   @id @default(cuid())
  groupId   String
  fromUserId String                       // payer
  toUserId   String                       // receiver
  amount    Decimal  @db.Decimal(10, 2)
  createdAt DateTime @default(now())
}
```

**Balance logic:** For each member, `net = sum(amounts they paid) - sum(their split shares) + sum(settlements paid) - sum(settlements received)`. Positive net → owed money; negative → owes. A greedy "simplify debts" pass matches biggest creditor to biggest debtor to minimize the number of transfers.

---

## 5. Application Structure

```
src/
├─ app/
│  ├─ (auth)/sign-in/page.tsx
│  ├─ (auth)/sign-up/page.tsx
│  ├─ (app)/dashboard/page.tsx          # list of groups
│  ├─ (app)/groups/[id]/page.tsx        # group detail: expenses + balances
│  ├─ api/auth/[...nextauth]/route.ts
│  └─ api/expenses/route.ts             # (or use Server Actions)
├─ lib/
│  ├─ prisma.ts                         # singleton client
│  ├─ auth.ts                           # NextAuth config
│  ├─ balances.ts                       # net + simplify-debts logic
│  └─ validators.ts                     # Zod schemas
├─ components/                          # UI (forms, tables, cards)
└─ middleware.ts                        # protect /dashboard, /groups
```

---

## 5b. UI / Design Reference

**Reference:** [Notion — Couple Budget & Finance Planner](https://www.notion.com/templates/couple-budget-finance-planner-free) (rated by users as *"clean, calm, and practical"*).

We mirror the **Notion design language**: minimal, content-first, lots of whitespace, soft neutral surfaces with one accent color. The app should feel like a calm document, not a busy dashboard.

### Design principles (from the reference)
- **Calm & minimal:** generous whitespace, no heavy borders or drop shadows — separation via subtle background tints and thin dividers.
- **Content-first:** typography and numbers do the work; chrome stays out of the way.
- **Soft, rounded:** `rounded-xl` cards, gentle hover states, muted pastel accents for categories/tags.
- **Scannable money:** amounts right-aligned, color-coded — green = you're owed, red = you owe, gray = settled.
- **Light by default**, with a dark mode that keeps the same low-contrast calm.

### Visual tokens
| Token | Value | Use |
|-------|-------|-----|
| Background | `#FFFFFF` / `#F7F6F3` (Notion off-white) | page / app shell |
| Surface | `#FFFFFF` with `#EAE9E5` 1px divider | cards, rows |
| Text | `#37352F` primary · `#787774` muted | headings / secondary |
| Accent | one calm color (e.g. `#2E7D6F` teal or `#5B6CFF` indigo) | primary buttons, links |
| Positive / Negative | `#1F9D55` green / `#D1453B` red | owed / owes amounts |
| Category tags | soft pastels (Notion tag palette) | expense categories |
| Radius / Font | `rounded-xl` · Inter / system sans | cards / everything |

### Layout (mapping Notion sections → our app)
- **Left sidebar** (like Notion's nav): user avatar, list of groups, "+ New group", settings — collapsible.
- **Top of page:** large group title + a calm summary strip ("You are owed ₹X · You owe ₹Y"), like the planner's overview header.
- **Overview cards row:** Notion-style stat cards — *Total spent*, *Your balance*, *Members* — flat, rounded, subtle tint.
- **Expense list:** clean table/database view — date · description · category tag · payer · amount. Inline, minimal row dividers, hover highlight (echoes Notion's database rows).
- **Balances panel:** "Who owes whom" as simple avatar-to-avatar rows with arrows and amounts.
- **Add expense:** slide-over panel / modal with a calm form (Notion's side-peek feel), not a full page jump.
- **Empty states:** friendly, centered, light illustration + one clear CTA (very Notion).

### Implementation notes
- Use **Tailwind + shadcn/ui** with the tokens above set as CSS variables in `globals.css` so the whole app stays consistent.
- Prefer `Card`, `Table`, `Badge` (for category tags), `Sheet` (slide-over add-expense), `Avatar`, and `Separator` from shadcn/ui.
- Keep one accent color only — discipline here is what produces the "calm" feel.

---

## 6. Authentication Flow (Sign-up / Sign-in)

1. **Sign-up:** validate input (Zod) → check email uniqueness → hash password (bcrypt, cost 12) → create `User` → auto sign-in.
2. **Sign-in:** NextAuth Credentials provider → look up user → `bcrypt.compare` → issue JWT/session cookie.
3. **Protection:** `middleware.ts` redirects unauthenticated users away from app routes.
4. **Session:** JWT strategy (stateless) for simplicity on a single EC2 box.
5. **Hardening (later):** rate-limit sign-in, email verification, password reset, optional OAuth (Google) provider.

---

## 7. Build Phases

Each phase is a self-contained, shippable increment. Don't start a phase until the previous one's **Exit criteria** are met.

---

### Phase 0 — Project Setup & Foundations  ·  *~0.5 day*
**Goal:** A running, empty app wired to a database.
- [ ] `create-next-app` with TypeScript + App Router + Tailwind
- [ ] Add ESLint, Prettier, `tsc --noEmit` type-check script
- [ ] Local Postgres via Docker (`docker-compose.yml`)
- [ ] Install & init Prisma; connect to local DB
- [ ] Add base layout, shadcn/ui setup, env handling (`.env.example`)

**Exit criteria:** `npm run dev` renders a home page; `npx prisma db push` succeeds.

---

### Phase 1 — Authentication  ·  *~1 day*
**Goal:** Users can sign up, sign in, and access protected pages.
- [ ] `User` model + migration
- [ ] NextAuth (Credentials provider) + JWT sessions
- [ ] Sign-up: Zod validation → bcrypt hash → create user → auto sign-in
- [ ] Sign-in / sign-out pages
- [ ] `middleware.ts` to protect `/dashboard` and `/groups`

**Exit criteria:** New user can register, log out, log back in; unauthenticated access redirects to sign-in.

---

### Phase 2 — Groups & Members  ·  *~1 day*
**Goal:** Users organize people into groups.
- [ ] `Group` + `GroupMember` models + migrations
- [ ] Create group; current user becomes owner
- [ ] Add/remove members (by email lookup)
- [ ] Dashboard listing the user's groups
- [ ] Authorization: only members can view a group

**Exit criteria:** A user creates a group, adds a member, and sees it on their dashboard.

---

### Phase 3 — Expenses (Equal Split)  ·  *~1 day*
**Goal:** Record shared expenses.
- [ ] `Expense` + `ExpenseSplit` models + migrations
- [ ] Add expense form (description, amount, payer, members involved)
- [ ] Equal-split calculation on save
- [ ] Edit & delete expense
- [ ] Group detail page lists expenses chronologically

**Exit criteria:** An expense added by one member is split equally and persisted correctly.

---

### Phase 4 — Balances ("Who Owes Whom")  ·  *~1 day*
**Goal:** Show each member's net position.
- [ ] `lib/balances.ts` — net = paid − owed (pure, unit-tested)
- [ ] Per-group balance summary UI (you are owed / you owe)
- [ ] Pairwise "who owes whom" breakdown

**Exit criteria:** Balances reconcile to zero across the group and match hand-calculated examples.

---

### Phase 5 — Settlements & Simplify Debts  ·  *~1 day*
**Goal:** Let members settle up.
- [ ] `Settlement` model + migration
- [ ] Record a payment (from → to, amount) that reduces balances
- [ ] Greedy "simplify debts" suggestions (min transfers)
- [ ] Activity feed (expenses + settlements, newest first)

**Exit criteria:** Recording a settlement updates balances correctly; simplify-debts reduces transfer count.

---

### Phase 6 — Split Types & Polish  ·  *~1 day*
**Goal:** Flexible splits and a clean UX.
- [ ] Exact-amount split
- [ ] Percentage split (validate sums to 100% / full amount)
- [ ] Server-side validation on all inputs (Zod)
- [ ] Empty states, loading states, error handling, responsive layout

**Exit criteria:** All three split types validate and compute correctly; no unhandled error paths.

---

### Phase 7 — Deploy to AWS EC2  ·  *~1 day*
**Goal:** App reachable on the public internet over HTTPS.
- [ ] Provision EC2 + security group + Elastic IP (see §8)
- [ ] Install Node, Nginx, PM2; clone & build app
- [ ] Postgres via RDS **or** Docker on EC2
- [ ] Nginx reverse proxy + Certbot TLS
- [ ] Run `prisma migrate deploy`; start under PM2

**Exit criteria:** `https://your-domain.com` serves the app; data persists across restarts.

---

### Phase 8 — CI/CD Pipeline  ·  *~0.5 day*  ·  *requires GitHub*
**Goal:** Push to `main` auto-deploys.
- [ ] GitHub Actions: install → lint → type-check → test → build (CI Postgres service)
- [ ] SSH deploy job → `git pull`, `prisma migrate deploy`, `pm2 reload`
- [ ] Configure repo secrets (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`)
- [ ] Branch protection on `main`

**Exit criteria:** A merged PR to `main` deploys automatically with a green pipeline.

> ⚠️ This phase needs the GitHub repo to exist first — see the **Next step — GitHub** section at the end.

---

### Phase Summary

| Phase | Name | Est. | Needs GitHub |
|-------|------|------|:---:|
| 0 | Project Setup & Foundations | 0.5 day | – |
| 1 | Authentication | 1 day | – |
| 2 | Groups & Members | 1 day | – |
| 3 | Expenses (Equal Split) | 1 day | – |
| 4 | Balances | 1 day | – |
| 5 | Settlements & Simplify Debts | 1 day | – |
| 6 | Split Types & Polish | 1 day | – |
| 7 | Deploy to AWS EC2 | 1 day | – |
| 8 | CI/CD Pipeline | 0.5 day | ✅ |

**Total: ~8 days** of focused work.

---

## 8. AWS EC2 Deployment

### Provisioning
1. Launch **EC2 t3.small** (or t2.micro free-tier), Ubuntu 22.04 LTS.
2. **Security group:** allow inbound `22` (SSH, your IP only), `80`, `443`.
3. Allocate an **Elastic IP**; point a domain's A-record at it.

### Server setup
```bash
# On the EC2 box
sudo apt update && sudo apt install -y nginx
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2

# App
git clone <repo> /var/www/splitwise-lite
cd /var/www/splitwise-lite
npm ci
npx prisma migrate deploy
npm run build
pm2 start npm --name splitwise -- start
pm2 save && pm2 startup
```

### Nginx reverse proxy (`/etc/nginx/sites-available/splitwise`)
```nginx
server {
  server_name your-domain.com;
  location / {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
  }
}
```
Then: `sudo certbot --nginx -d your-domain.com` for free TLS.

### Database options
- **RDS (recommended for prod):** create a PostgreSQL instance, restrict its security group to the EC2 instance only, put the connection string in `DATABASE_URL`.
- **Docker on EC2 (cheapest):** `docker run -d --name pg -e POSTGRES_PASSWORD=... -v pgdata:/var/lib/postgresql/data -p 5432:5432 postgres:15`.

### Environment variables (`.env` on server / GitHub Secrets)
```
DATABASE_URL=postgresql://user:pass@host:5432/splitwise
NEXTAUTH_SECRET=<openssl rand -base64 32>
NEXTAUTH_URL=https://your-domain.com
```

---

## 9. CI/CD Pipeline (GitHub Actions)

**Flow:** push to `main` → CI (install, lint, type-check, test, build) → on success, SSH-deploy to EC2.

```yaml
# .github/workflows/deploy.yml
name: CI/CD
on:
  push:
    branches: [main]

jobs:
  ci:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env: { POSTGRES_PASSWORD: postgres, POSTGRES_DB: test }
        ports: ['5432:5432']
        options: >-
          --health-cmd pg_isready --health-interval 10s
          --health-timeout 5s --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx prisma generate
      - run: npm run lint
      - run: npm run type-check
      - run: npm test --if-present
      - run: npm run build
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test

  deploy:
    needs: ci
    runs-on: ubuntu-latest
    steps:
      - name: Deploy over SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ${{ secrets.EC2_USER }}
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            cd /var/www/splitwise-lite
            git pull origin main
            npm ci
            npx prisma migrate deploy
            npm run build
            pm2 reload splitwise
```

**Required GitHub Secrets:** `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`, and any build-time env. Add these in repo **Settings → Secrets and variables → Actions**.

---

## 10. Testing & Quality
- **Unit:** balance/simplify-debts logic (pure functions — highest ROI).
- **Integration:** API routes against the CI Postgres service.
- **E2E (optional):** Playwright for the sign-up → add-expense → settle flow.
- **Tooling:** ESLint, Prettier, `tsc --noEmit` type-check in CI.

---

## 11. Security Checklist
- [ ] Passwords hashed (bcrypt/argon2), never logged
- [ ] All inputs validated server-side with Zod
- [ ] Authorization checks: a user can only see/modify groups they belong to
- [ ] `NEXTAUTH_SECRET` strong & secret; HTTPS enforced
- [ ] DB security group restricted to the app server only
- [ ] SSH key-only login; root login disabled; firewall (ufw)
- [ ] Dependabot / `npm audit` in CI

---

## 12. Stretch Goals (post-MVP)
- Multi-currency with FX rates
- Receipt image upload (S3) + OCR
- Email/SMS reminders for outstanding balances
- Google OAuth sign-in
- Export group history to CSV/PDF
- Real-time updates (WebSockets) when a member adds an expense

---

## Next step — GitHub
The CI/CD pipeline and EC2 deploy both depend on a GitHub repository (for Actions + the `git pull` on the server). **Let me know when you want to set up the GitHub repo** and I'll walk you through: creating the repo, the initial commit/push, configuring branch protection, and adding the Actions secrets (`EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`).
