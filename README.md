# Burbank Lodge No. 406

[![CI](https://github.com/untamed-jr/406/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/untamed-jr/406/actions/workflows/ci.yml)
[![CodeQL](https://github.com/untamed-jr/406/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/untamed-jr/406/actions/workflows/codeql.yml)
[![Deploy](https://github.com/untamed-jr/406/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/untamed-jr/406/actions/workflows/deploy.yml)

The public website and admin dashboard for Burbank Lodge No. 406, Free & Accepted Masons, under the Grand Lodge of California. It replaces the lodge's current template site at [burbankmasons.org](https://burbankmasons.org).

**Status:** v0.1 (Foundation) in progress. The infrastructure, database, access model and user-management API are built and tested. The public pages and the dashboard screens come next.

## What it does

- **Public site:** who the lodge is, its history, events and calendar, how to become a Mason, and the legal pages (privacy, terms, cookies, accessibility).
- **Admin dashboard:** officers sign in with a one-time email code and manage the site. Access is by invitation only.
- **Per-area permissions:** admins give each person a level (view, edit, or upload for photos) in each area of the dashboard. The database enforces these rules, so the interface can't be used to get around them.

## Architecture

```mermaid
flowchart LR
  visitor([Visitor]) --> worker
  officer([Officer]) --> worker
  subgraph Cloudflare
    worker[Worker<br/>Astro pages + /api]
    assets[(Static assets)]
  end
  worker --> assets
  worker -- "publishable key + user session" --> auth[Supabase Auth]
  worker -- "secret key, invite and remove only" --> admin[Supabase Admin API]
  auth --> db[(Postgres<br/>row-level security)]
  admin --> db
  cron[[Daily cron]] --> worker
```

- **Astro on a Cloudflare Worker.** Public pages are prerendered to static HTML. Only `/api/*` and the dashboard run on demand.
- **Supabase** provides sign-in (email one-time codes, sign-ups disabled) and Postgres. Row-level security is the permission boundary, and the dashboard only mirrors it.
- **The Worker holds the secret key for two endpoints only:** inviting and removing users. Every other request runs as the signed-in user.
- **A daily scheduled job** keeps the free Supabase project from pausing.
- **Running cost:** designed to fit inside the free tiers of every service it uses.

## Tech stack

| Layer     | Choice                                                  |
| --------- | ------------------------------------------------------- |
| Framework | Astro 7, React 19 (dashboard only), TypeScript 6        |
| Styling   | Tailwind CSS 4, self-hosted open-licence fonts          |
| Hosting   | Cloudflare Workers                                      |
| Data      | Supabase (Postgres, Auth)                               |
| Testing   | Vitest, PGlite (real Postgres in-process for RLS tests) |
| Quality   | ESLint (with accessibility rules), Prettier, SQLFluff   |
| CI/CD     | GitHub Actions, CodeQL, Dependabot, actionlint          |

## Quality and safety checks

Every pull request must pass these before it can merge into `main`:

- Formatting, lint and type checks.
- Unit tests, plus database tests that run the real migrations and check each access rule as different users.
- SQL lint on the migrations.
- A production build.
- A privacy scan: it fails the build if an email address, phone number or secret key appears in the code or in the built site.
- Workflow lint, and CodeQL code scanning.

All third-party GitHub Actions are pinned to a commit SHA.

## Project structure

```text
src/
  pages/          Site pages and API routes (/api/health, /api/admin/*)
  server/         Server-only code: user management, Supabase admin client, keep-alive
  lib/            Code shared with the browser (permission model, Supabase client)
  worker.ts       Worker entry: serves the site and runs the daily job
supabase/
  migrations/     Database schema, access rules and grants
tests/
  unit/           Unit tests
  db/             Database and row-level security tests (PGlite)
scripts/          Privacy scanner
docs/             Setup guide
```

## Running it locally

Requires Node.js 22.23.4 or later.

```bash
npm ci
```

```bash
npm run dev
```

Run every check that CI runs (format, lint, types, tests, build):

```bash
npm run verify
```

The site runs without any accounts. Features that need Supabase return a clear "not set up yet" response until it is connected. To connect the lodge's own Supabase and Cloudflare accounts, follow [docs/setup.md](docs/setup.md).

## Roadmap

| Version | Adds                                                                         |
| ------- | ---------------------------------------------------------------------------- |
| 0.1     | Foundation: tooling, CI, design system, site shell, sign-in, user management |
| 0.2     | Events and RSVPs, and the public calendar                                    |
| 0.3     | Newsletters                                                                  |
| 0.4     | Photo library and event highlights                                           |
| 0.5     | Lodge history books                                                          |
| 0.6     | Home page hero and a virtual tour                                            |
| 0.7     | Social media posting                                                         |
| 0.8     | Past Masters, SEO, and moving content over from the old site                 |

## Security

Please report security problems privately. See [SECURITY.md](SECURITY.md).

## Licence

No licence has been chosen yet, so all rights are reserved for now. Lodge names and emblems belong to their respective owners.
