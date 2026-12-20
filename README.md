# LeadScope Studio

The board opens after sign-in. Drag cards or use Shift + Left/Right to change status. On touch screens, open a card to change its stage. The directory contains CSV import, filters and bulk selection. Use the rail for analytics, administration and reports.

![Workspace](preview.png)


Business Lead Discovery & Enquiry Intelligence Platform for **BASIXERA TECH** (Website Development, UI/UX Design, Software Development, and AI Solutions).

## Key Features

- **100% Live PostgreSQL Analytics:** Every KPI card, Recharts visualization, filter result, duplicate warning, and CSV/PDF export is computed dynamically from PostgreSQL via Prisma.
- **Role-Based Access Control (JWT + Express Middleware):**
  - `RESEARCHER`: Create leads, import CSVs (always forced to `UNVERIFIED`), edit own unverified leads, add structured research notes, update `New` / `Researching` stages, and export reports.
  - `REVIEWER`: Verify or flag leads (`VERIFIED`, `NEEDS_CORRECTION`, `PENDING_REVIEW`), move leads across all 7 pipeline stages, and archive/restore leads.
  - `ADMIN`: Full access including user role management and service category administration.
- **Duplicate Detection Engine:** Checks normalized business names (lowercase, punctuation & legal suffix stripped), normalized root domains, Dice/Levenshtein similarity (`>= 0.78`), and substring matches across **both active and archived** leads, requiring explicit confirmation before saving duplicates.
- **Source Tracking & Verification Integrity:** Every manual or CSV-imported lead retains `sourceName`, `sourceUrl` (`http(s)://`), and `researchDate`, starts as `UNVERIFIED`, and logs every action to `LeadActivityLog`.
- **7-Stage Pipeline & Structured Notes:** Tracks `New`, `Researching`, `Reviewed`, `Contacted`, `Follow-up Required`, `Converted`, and `Not Relevant`, paired with separated `suitabilityReason` and `verificationNeeded` research notes.
- **Selective Reports & Exports:** Filter or check specific leads, preview summary metrics, and download RFC 4180 **CSV** or **PDFKit** executive summary reports.

## Ethical & Privacy Boundaries

- Stores **only publicly listed business contact channels** (`info@` email, public business phone, official contact page URL, public company social URL).
- Contains **zero** private personal information (no personal emails, private mobile numbers, home addresses, or individual profiles).
- Includes **no** bulk email, SMS, or automated outreach tooling, and **no** scraping behind logins or paywalls.
- Seeded demo records carry `isSampleData: true` and render a visible **Sample Data** badge in the UI.

## Architecture Decisions

1. **JWT + Server-Side RBAC:** Express `authenticate` middleware verifies the JWT and checks `user.isActive` in PostgreSQL on every request, while `requireRole(...)` and route-level ownership checks enforce permissions regardless of client UI state.
2. **Name & Domain Normalization:** `normalizeBusinessName` strips punctuation and corporate suffixes (`inc`, `llc`, `ltd`, `pvt`, `corp`, `co`, etc.), and `normalizeDomain` extracts the canonical host without protocol, `www.`, path, or query string.
3. **Soft Archiving:** Leads are soft-archived (`isArchived: true`, `archivedAt`) instead of hard-deleted so historical research, audit logs, and duplicate detection remain intact.

## Monorepo Structure

```text
leadscope/
  client/          React + TypeScript + Vite + Tailwind CSS + Recharts
  server/          Node.js + Express + TypeScript + Prisma + Zod + PDFKit + Vitest
  render.yaml      Render Web Service blueprint
  README.md
```

## Database Schema Overview

- `User` (`id`, `name`, `email`, `passwordHash`, `role`, `isActive`)
- `ServiceCategory` (`id`, `name`, `description`)
- `Lead` (core business details, normalized duplicate keys, non-PII public channels, source attribution, verification audit, 7-stage status, archive & sample flags)
- `LeadServiceNeed` (composite unique `(leadId, serviceCategoryId)`)
- `ResearchNote` (`suitabilityReason`, `verificationNeeded`, author & timestamps)
- `LeadActivityLog` (immutable audit trail powering Recent Research Activity)

## API Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API + PostgreSQL health check |
| `POST` | `/api/auth/login` | Public | Authenticate and issue JWT |
| `POST` | `/api/auth/register` | Admin | Create a new user account |
| `GET` | `/api/auth/me` | Authenticated | Current user profile |
| `GET/PATCH` | `/api/users`, `/api/users/:id` | Admin | List users and manage roles/status |
| `GET/POST/PATCH/DELETE` | `/api/categories` | Auth / Admin | Read or manage service categories |
| `GET` | `/api/leads` | Authenticated | Multi-facet search, filters & pagination |
| `POST` | `/api/leads/check-duplicates` | Authenticated | Live duplicate check (active + archived) |
| `POST` | `/api/leads/import` | Authenticated | Safe CSV import (`CSV_IMPORT` + `UNVERIFIED`) |
| `GET/POST/PATCH` | `/api/leads/:id` | Auth / RBAC | Inspect, create, or update leads |
| `PATCH` | `/api/leads/:id/verify` | Reviewer / Admin | Verify or flag lead source accuracy |
| `PATCH` | `/api/leads/:id/archive` | Auth / RBAC | Soft-archive or restore a lead |
| `POST` | `/api/leads/:id/notes` | Authenticated | Add structured research note |
| `GET` | `/api/dashboard` | Authenticated | Live KPIs, charts & recent activity |
| `POST` | `/api/reports/preview` | Authenticated | Preview selected subset metrics |
| `POST` | `/api/reports/export/csv` | Authenticated | Download RFC 4180 CSV report |
| `POST` | `/api/reports/export/pdf` | Authenticated | Download structured PDF report |

## Local Setup

### 1. Backend (`server/`)

```bash
cd server
cp .env.example .env
# Update DATABASE_URL and JWT_SECRET in server/.env
npm install
npx prisma migrate dev
npm run seed
npm run dev
```

### 2. Frontend (`client/`)

```bash
cd client
cp .env.example .env
# Set VITE_API_BASE_URL=http://localhost:4000
npm install
npm run dev
```

### 3. Automated Tests

```bash
cd server
npm run typecheck
npm run build
npm test
```

## Demo Login Credentials

Password for all seeded demo accounts: `LeadScope2026!`

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| `RESEARCHER` | `researcher@basixeratech.demo` | Create leads, import CSVs, add notes, update `New`/`Researching` |
| `REVIEWER` | `reviewer@basixeratech.demo` | Verify/flag leads, all 7 pipeline stages, archive/restore |
| `ADMIN` | `admin@basixeratech.demo` | Full access + user roles & service category management |

## Deployment

Use the included Render Blueprint with a PostgreSQL instance in the same workspace. Replace the database name in render.yaml when using another instance. The service serves both the React build and the API on one origin. The startup script selects a dedicated PostgreSQL schema, applies migrations and seeds an empty demo. Use only fictional data. Deploy a dedicated database for private or production data.

## Online assignment 04 walkthrough

Use a disposable demo database for seeding and tests. Reseeding replaces sample leads. Keep the published demo credentials away from real business data.

1. Sign in as a researcher. Create a fictional business with a public source URL, research date and two service needs.
2. Try the same domain again. Show the duplicate warning and cancel the second entry.
3. Add suitability notes and a question for verification. Move the lead to Researching.
4. Sign in as a reviewer, verify the source and change the stage to Reviewed. Archive and restore the lead, then check the source and activity history.
5. Filter by industry and status, select records and export CSV. Compare the selected rows with the file and explain the dashboard totals.

Verification and outreach stage are separate so a reviewer can confirm a source without implying contact. Archiving preserves history and supports duplicate checks.

