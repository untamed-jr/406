/**
 * Privacy and secret guard for a public repository.
 *
 * Scans tracked text files (and, with --dist, the built client bundle) for
 * personal data (email addresses, phone numbers) and secrets (Supabase secret
 * keys, service-role JWTs, private keys, AWS keys). Public business details
 * that are meant to be published live in scripts/privacy-allowlist.json.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

export type Finding = { path: string; line: number; kind: string; match: string };

type Allowlist = { emails: string[]; emailDomains: string[]; phones: string[] };

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// North American numbers: (818) 555-0142, 818-555-0142, 818.555.0142, +1 818 555 0142
const PHONE = /(?<![\w.-])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?![\w-])/g;
const SECRET_PATTERNS: [string, RegExp][] = [
  ['supabase-secret-key', /sb_secret_[A-Za-z0-9_-]{8,}/g],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ['aws-access-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
];
const JWT = /eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g;

const BINARY_EXT = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.ico',
  '.woff',
  '.woff2',
  '.glb',
  '.ply',
  '.splat',
  '.ksplat',
  '.pdf',
  '.mp4',
  '.webm',
]);

export const DEFAULT_ALLOWLIST: Allowlist = {
  emails: ['noreply@anthropic.com'],
  emailDomains: ['example.com', 'example.org', 'example.net', 'users.noreply.github.com'],
  phones: [],
};

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function digitsOnly(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
}

export function findPersonalData(
  text: string,
  path: string,
  allow: Allowlist = DEFAULT_ALLOWLIST,
): Finding[] {
  const findings: Finding[] = [];
  const allowedEmails = new Set(allow.emails.map((e) => e.toLowerCase()));
  for (const m of text.matchAll(EMAIL)) {
    const email = m[0].toLowerCase();
    const domain = email.split('@')[1] ?? '';
    const domainAllowed = allow.emailDomains.some((d) => domain === d || domain.endsWith(`.${d}`));
    if (!allowedEmails.has(email) && !domainAllowed) {
      findings.push({ path, line: lineOf(text, m.index), kind: 'email', match: m[0] });
    }
  }
  const allowedPhones = new Set(allow.phones.map(digitsOnly));
  for (const m of text.matchAll(PHONE)) {
    if (!allowedPhones.has(digitsOnly(m[0]))) {
      findings.push({ path, line: lineOf(text, m.index), kind: 'phone', match: m[0] });
    }
  }
  return findings;
}

function decodeJwtPart(part: string): unknown {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function findSecrets(text: string, path: string): Finding[] {
  const findings: Finding[] = [];
  for (const [kind, re] of SECRET_PATTERNS) {
    for (const m of text.matchAll(re)) {
      findings.push({ path, line: lineOf(text, m.index), kind, match: `${m[0].slice(0, 12)}…` });
    }
  }
  for (const m of text.matchAll(JWT)) {
    const payload = decodeJwtPart(m[1] ?? '');
    if (
      payload &&
      typeof payload === 'object' &&
      (payload as { role?: unknown }).role === 'service_role'
    ) {
      findings.push({
        path,
        line: lineOf(text, m.index),
        kind: 'service-role-jwt',
        match: `${m[0].slice(0, 12)}…`,
      });
    }
  }
  return findings;
}

function loadAllowlist(): Allowlist {
  try {
    const extra = JSON.parse(
      readFileSync('scripts/privacy-allowlist.json', 'utf8'),
    ) as Partial<Allowlist>;
    return {
      emails: [...DEFAULT_ALLOWLIST.emails, ...(extra.emails ?? [])],
      emailDomains: [...DEFAULT_ALLOWLIST.emailDomains, ...(extra.emailDomains ?? [])],
      phones: [...DEFAULT_ALLOWLIST.phones, ...(extra.phones ?? [])],
    };
  } catch {
    return DEFAULT_ALLOWLIST;
  }
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const SKIP_FILES = new Set([
  'package-lock.json',
  'scripts/privacy-check.ts',
  'tests/unit/privacy-check.test.ts',
]);

function main(): void {
  const scanDist = process.argv.includes('--dist');
  const allow = loadAllowlist();
  const files = scanDist
    ? walk('dist/client')
    : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const findings: Finding[] = [];
  for (const file of files) {
    if (SKIP_FILES.has(file) || BINARY_EXT.has(extname(file).toLowerCase())) continue;
    const text = readFileSync(file, 'utf8');
    findings.push(...findSecrets(text, file));
    if (!scanDist) findings.push(...findPersonalData(text, file, allow));
  }
  if (findings.length > 0) {
    for (const f of findings) console.error(`${f.path}:${f.line}  ${f.kind}  ${f.match}`);
    console.error(
      `\n${findings.length} finding(s). Remove them, or add genuinely public business details to scripts/privacy-allowlist.json.`,
    );
    process.exit(1);
  }
  console.log(`Privacy check passed (${files.length} ${scanDist ? 'built' : 'tracked'} files).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
