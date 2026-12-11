# Burbank Lodge No. 406

<!-- Build and security -->

[![CI](https://github.com/untamed-jr/406/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/untamed-jr/406/actions/workflows/ci.yml)
[![CodeQL](https://github.com/untamed-jr/406/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/untamed-jr/406/actions/workflows/codeql.yml)
[![Deploy](https://github.com/untamed-jr/406/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/untamed-jr/406/actions/workflows/deploy.yml)
[![Dependabot](https://img.shields.io/badge/dependabot-enabled-025E8C?logo=dependabot&logoColor=white)](.github/dependabot.yml)
[![Last commit](https://img.shields.io/github/last-commit/untamed-jr/406/main)](https://github.com/untamed-jr/406/commits/main)

<!-- Code quality -->

[![Code style: Prettier](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/prettier?label=code%20style&logo=prettier&logoColor=white&color=F7B93E)](https://prettier.io)
[![Linted with ESLint](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/eslint?label=eslint&logo=eslint&logoColor=white&color=4B32C3)](https://eslint.org)
[![SQL: SQLFluff](https://img.shields.io/badge/SQL-SQLFluff-2F6DB5)](https://sqlfluff.com)
[![Tested with Vitest](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/vitest?label=vitest&logo=vitest&logoColor=white&color=6E9F18)](https://vitest.dev)
[![Tested with Playwright](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/@playwright/test?label=playwright&logo=playwright&logoColor=white&color=2EAD33)](https://playwright.dev)
[![Accessibility checked with axe](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/@axe-core/playwright?label=axe&color=663399)](https://github.com/dequelabs/axe-core-npm)
[![TypeScript](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/typescript?label=typescript&logo=typescript&logoColor=white&color=3178C6)](https://www.typescriptlang.org)
[![Conventional Commits](https://img.shields.io/badge/commits-conventional-FE5196?logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org)

<!-- Stack -->

[![Astro](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/astro?label=astro&logo=astro&logoColor=white&color=BC52EE)](https://astro.build)
[![React](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/react?label=react&logo=react&logoColor=black&color=61DAFB)](https://react.dev)
[![Tailwind CSS](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/tailwindcss?label=tailwind&logo=tailwindcss&logoColor=white&color=06B6D4)](https://tailwindcss.com)
[![three.js](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/three?label=three.js&logo=threedotjs&logoColor=white&color=000000)](https://threejs.org)
[![Supabase](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/@supabase/supabase-js?label=supabase-js&logo=supabase&logoColor=white&color=3FCF8E)](https://supabase.com)
[![Cloudflare Workers](https://img.shields.io/github/package-json/dependency-version/untamed-jr/406/dev/wrangler?label=wrangler&logo=cloudflareworkers&logoColor=white&color=F38020)](https://workers.cloudflare.com)
[![Node](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Funtamed-jr%2F406%2Fmain%2Fpackage.json&query=%24.engines.node&label=node&logo=nodedotjs&logoColor=white&color=5FA04E)](.nvmrc)

The public website and admin dashboard for Burbank Lodge No. 406, Free & Accepted Masons, under the Grand Lodge of California. It replaces the lodge's current template site at [burbankmasons.org](https://burbankmasons.org).

**Status:** v0.1 (Foundation) in progress. The infrastructure, database, access model, user-management API and public pages are built and tested. The dashboard screens come next.

## What it does

- **Public site:** who the lodge is, its history, events and calendar, how to become a Mason, and the legal pages (privacy, terms, cookies, accessibility). The home page opens on a scroll film into the lodge room, and a 3D tour of the room loads only when a visitor asks for it. Both use placeholder artwork until the lodge room is scanned. The history is three books kept like a Tyler's Register, every entry citing its sources.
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

- **Astro on a Cloudflare Worker.** Public pages are prerendered to static HTML. Only `/api/*`, the calendar page and the dashboard run on demand.
- **Supabase** provides sign-in (email one-time codes, sign-ups disabled) and Postgres. Row-level security is the permission boundary, and the dashboard only mirrors it.
- **The Worker holds the secret key for two endpoints only:** inviting and removing users. Every other request runs as the signed-in user.
- **A daily scheduled job** keeps the free Supabase project from pausing.
- **Running cost:** designed to fit inside the free tiers of every service it uses.

## Tech stack

| Layer     | Choice                                                                       |
| --------- | ---------------------------------------------------------------------------- |
| Framework | Astro 7, React 19 (dashboard only), TypeScript 6                             |
| Styling   | Tailwind CSS 4, self-hosted open-licence fonts, [design system](DESIGN.md)   |
| Hosting   | Cloudflare Workers                                                           |
| Data      | Supabase (Postgres, Auth)                                                    |
| Testing   | Vitest, PGlite (real Postgres in-process for RLS tests), Playwright with axe |
| Quality   | ESLint (with accessibility rules), Prettier, SQLFluff                        |
| CI/CD     | GitHub Actions, CodeQL, Dependabot, actionlint                               |

## Quality and safety checks

Every pull request must pass these before it can merge into `main`:

- Formatting: Prettier for TypeScript, JavaScript, Astro, CSS, JSON, YAML and Markdown; SQLFluff for SQL.
- Lint and type checks: ESLint (with accessibility rules) and the Astro/TypeScript checker.
- A colour contrast test: every surface in the design system must meet WCAG 2.1 AA.
- Unit tests, plus database tests that run the real migrations and check each access rule as different users.
- SQL lint on the migrations.
- Browser tests on desktop and phone sizes, against the built Worker: every page in the sitemap is checked with axe for WCAG 2.1 AA failures, and must set no cookies, store nothing in the browser and make no request to another site. Keyboard and menu behaviour are tested too, and every page must fit a 320-pixel screen without scrolling sideways.
- Lighthouse on the main pages, three runs each: performance at least 90, accessibility 95, best practices 90 and SEO 90. Reports stay on the CI runner.
- A production build.
- A privacy scan: it fails the build if an email address, phone number or secret key appears in the code or in the built site. Only the lodge's own published contact details are allowed.
- Workflow lint, and CodeQL code scanning.

All third-party GitHub Actions are pinned to a commit SHA.

## Project structure

```text
src/
  pages/          Site pages and API routes (/api/health, /api/admin/*)
  content/        Public events and their flyers (see docs/adding-events.md)
  layouts/        The page layout: head tags, header, footer
  components/     Site header and footer
  server/         Server-only code: user management, Supabase admin client, keep-alive
  lib/            Code shared with the browser (lodge details, navigation, permission model, Supabase client)
  worker.ts       Worker entry: serves the site and runs the daily job
supabase/
  migrations/     Database schema, access rules and grants
tests/
  unit/           Unit tests
  db/             Database and row-level security tests (PGlite)
  e2e/            Browser tests (Playwright and axe)
scripts/          Privacy scanner
docs/             Setup guide, adding events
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

Run the browser tests against a fresh build (the first time, install the browser with `npx playwright install chromium`):

```bash
npm run build && npm run test:e2e
```

Format everything (SQL needs [SQLFluff](https://sqlfluff.com) 4.6.0, `pip install sqlfluff==4.6.0`):

```bash
npm run format && npm run format:sql
```

The site runs without any accounts. Features that need Supabase return a clear "not set up yet" response until it is connected. To connect the lodge's own Supabase and Cloudflare accounts, follow [docs/setup.md](docs/setup.md).

## Roadmap

| Version | Adds                                                                         |
| ------- | ---------------------------------------------------------------------------- |
| 0.1     | Foundation: tooling, CI, design system, site shell, sign-in, user management |
| 0.2     | Events and RSVPs, with the public calendar run from the dashboard            |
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
