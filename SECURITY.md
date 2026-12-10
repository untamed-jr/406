# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report them privately through GitHub's
[private vulnerability reporting](https://github.com/untamed-jr/406/security/advisories/new)
for this repository. Include what you found, how to reproduce it, and its impact.
You can expect an acknowledgement within 7 days.

## Scope

- The website and admin dashboard source in this repository.
- Its configuration (CI workflows, database migrations and access rules).

Hosted services (Cloudflare, Supabase, Amazon SES) have their own security programs.

## How this project protects data

- Personal data and secrets never live in this repository. CI scans every change for
  email addresses, phone numbers and secret keys, and scans the built site for leaked keys.
- Access to the admin dashboard is by invitation only, with permissions enforced by the
  database (row-level security), not just the interface.
- Dependencies are updated by Dependabot, and code is scanned by CodeQL.
