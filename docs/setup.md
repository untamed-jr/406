# Setup

How to connect this repository to the lodge's own accounts. Every service below has a free tier that covers the site. Create the accounts with a lodge-owned email address, not a personal one, so they can be handed over when officers change.

Until these steps are done, everything still works on GitHub: CI runs, and the **Deploy** workflow skips its jobs with a notice instead of failing.

## 1. Supabase (database and sign-in)

1. Create a project at supabase.com (free plan). Save the database password in the lodge's password manager.
2. **Authentication → Sign In / Providers**:
   - Turn **off** "Allow new users to sign up". The dashboard is invite-only, and the code also refuses to create users at sign-in.
   - Keep **Email** enabled.
3. **Authentication → URL Configuration**:
   - Site URL: the live site, e.g. `https://burbankmasons.org`.
   - Redirect URLs: add `<site>/admin` for every address the site runs at, including the preview address from step 3 below.
4. **Authentication → Emails → SMTP Settings**: connect a custom SMTP sender before inviting anyone. Supabase's built-in sender is for testing only: it sends very few emails per hour and may only deliver to the project's own team members. Check Supabase's docs for the current limits.
5. **Project Settings → API Keys**: note the **publishable** key and the **secret** key. The secret key is only ever stored as a GitHub secret and a Worker secret, never in the repo.
6. **Account → Access Tokens**: create a token for GitHub Actions to apply database migrations.

### The first admin

Run this once. It is not part of the code, and the email never goes in the repo.

1. **Authentication → Users → Invite user**: invite the first admin's email.
2. **SQL Editor**: run `update public.profiles set is_admin = true where email = '<their email>';`

From then on, admins invite everyone else from the dashboard. The database refuses to remove or demote the last admin.

## 2. Cloudflare (hosting)

1. Create a Cloudflare account (free plan).
2. **My Profile → API Tokens → Create Token** with the **Edit Cloudflare Workers** template, limited to the lodge's account.
3. Note the **Account ID**, shown on the Workers & Pages overview.

The first deploy creates a Worker named `burbank-lodge-406` at a `*.workers.dev` address. That address is the preview until the lodge's domain is pointed at it.

## 3. GitHub (connects the two)

**Settings → Environments → New environment** named `preview`, then add:

| Kind     | Name                              | Value                                                   |
| -------- | --------------------------------- | ------------------------------------------------------- |
| Secret   | `SUPABASE_ACCESS_TOKEN`           | the access token from Supabase step 6                   |
| Secret   | `SUPABASE_DB_PASSWORD`            | the database password                                   |
| Secret   | `SUPABASE_SECRET_KEY`             | the secret key                                          |
| Secret   | `CLOUDFLARE_API_TOKEN`            | the Cloudflare API token                                |
| Variable | `SUPABASE_PROJECT_REF`            | the project ref (the subdomain in the project URL)      |
| Variable | `PUBLIC_SUPABASE_URL`             | `https://<project-ref>.supabase.co`                     |
| Variable | `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key                                     |
| Variable | `CLOUDFLARE_ACCOUNT_ID`           | the Cloudflare account ID                               |
| Variable | `SITE_URL`                        | where the site runs now, e.g. the `workers.dev` address |
| Variable | `CALENDAR_ICS_URL`                | the calendar's public iCal address (see below)          |

Then run **Actions → Deploy → Run workflow**, or merge any pull request. The workflow:

1. applies new files in `supabase/migrations/`;
2. builds the site and checks the build for leaked secrets;
3. deploys the Worker with the public values as variables and the secret key as a Worker secret.

`SITE_URL` decides where invite emails link to. Change it when the lodge's domain moves to the new site, and keep the Supabase redirect URLs in step 1.3 in step with it.

`CALENDAR_ICS_URL` feeds the [calendar page](../src/pages/calendar.astro). In Google Calendar, open **Settings**, choose the lodge's calendar, and copy **Public address in iCal format** (it ends in `/public/basic.ics`; the calendar must be public). The page shows only each entry's title, date and time, never descriptions, locations or guests, and leaves out private, cancelled and "Busy" entries. Without the variable, the page says the calendar can't be loaded.

## Local development

```bash
cp .env.example .env
```

Fill in the two `PUBLIC_` values for a Supabase project you can test with. For the user-management endpoints, also put `SUPABASE_SECRET_KEY=...` in a `.dev.vars` file. Both files are git-ignored.

```bash
npm run dev
```

To run the built Worker exactly as Cloudflare would, including the daily keep-alive job:

```bash
npm run build && npm run preview
```

To fire the keep-alive by hand while `preview` runs:

```bash
curl "http://localhost:4329/cdn-cgi/handler/scheduled?cron=17+9+*+*+*"
```

## What runs on a schedule

| Job                               | When             | Why                                                                              |
| --------------------------------- | ---------------- | -------------------------------------------------------------------------------- |
| Supabase keep-alive (Worker cron) | daily, 09:17 UTC | free Supabase projects pause after a week without activity                       |
| CodeQL                            | weekly           | security scan of the code and workflows                                          |
| Dependabot                        | weekly           | proposes dependency updates, which are re-applied under the project's own author |
