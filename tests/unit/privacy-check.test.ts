import { describe, expect, it } from 'vitest';
import { DEFAULT_ALLOWLIST, findPersonalData, findSecrets } from '../../scripts/privacy-check.ts';

const jwt = (payload: object) =>
  [
    Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify(payload)).toString('base64url'),
    'c2lnbmF0dXJlc2lnbmF0dXJl',
  ].join('.');

describe('findPersonalData', () => {
  it('flags personal email addresses', () => {
    const found = findPersonalData('contact jane.doe@gmail.com', 'a.md');
    expect(found).toEqual([{ path: 'a.md', line: 1, kind: 'email', match: 'jane.doe@gmail.com' }]);
  });

  it('flags phone numbers in common formats', () => {
    const text = ['(818) 555-0142', '818-555-0142', '818.555.0142', '+1 818 555 0142'].join('\n');
    expect(findPersonalData(text, 'a.md').map((f) => f.line)).toEqual([1, 2, 3, 4]);
  });

  it('allows example, noreply and allowlisted addresses', () => {
    const text =
      'admin@example.com 126912135+someone@users.noreply.github.com noreply@anthropic.com';
    expect(findPersonalData(text, 'a.md')).toEqual([]);
  });

  it('allows public business details from the allowlist', () => {
    const allow = {
      ...DEFAULT_ALLOWLIST,
      emails: ['secretary@lodge.test'],
      phones: ['818-555-0100'],
    };
    expect(findPersonalData('secretary@lodge.test (818) 555-0100', 'a.md', allow)).toEqual([]);
  });

  it('does not treat versions, dates or hashes as phone numbers', () => {
    expect(findPersonalData('v4.39.6 2026-12-10 sha512-abc 1.2.3.4567', 'a.md')).toEqual([]);
  });
});

describe('findSecrets', () => {
  it('flags Supabase secret keys', () => {
    expect(findSecrets('KEY=sb_secret_abcdefghijklmnop', 'x')[0]?.kind).toBe('supabase-secret-key');
  });

  it('flags service-role JWTs but not anon JWTs', () => {
    expect(findSecrets(jwt({ role: 'service_role' }), 'x')[0]?.kind).toBe('service-role-jwt');
    expect(findSecrets(jwt({ role: 'anon' }), 'x')).toEqual([]);
  });

  it('flags private keys and AWS access keys', () => {
    const kinds = findSecrets('-----BEGIN RSA PRIVATE KEY-----\nAKIAABCDEFGHIJKLMNOP', 'x').map(
      (f) => f.kind,
    );
    expect(kinds.sort()).toEqual(['aws-access-key', 'private-key']);
  });
});
