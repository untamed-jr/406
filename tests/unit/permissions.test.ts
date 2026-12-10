import { describe, expect, it } from 'vitest';
import { levelsFor, visibleAreas, type SessionUser } from '../../src/lib/permissions.ts';

const user = (permissions: SessionUser['permissions'], isAdmin = false): SessionUser => ({
  id: 'u',
  email: 'u@example.com',
  isAdmin,
  permissions,
});

describe('visibleAreas', () => {
  it('shows admins every area in menu order', () => {
    expect(visibleAreas(user({}, true))).toEqual([
      'events',
      'calendar',
      'newsletters',
      'photos',
      'history',
      'social',
      'site',
    ]);
  });

  it('shows only the areas a user holds, including upload-only photos', () => {
    expect(visibleAreas(user({ photos: 'upload' }))).toEqual(['photos']);
    expect(visibleAreas(user({ social: 'edit', events: 'view' }))).toEqual(['events', 'social']);
  });

  it('shows nothing to a user with no permissions', () => {
    expect(visibleAreas(user({}))).toEqual([]);
  });
});

describe('levelsFor', () => {
  it('offers upload only for photos', () => {
    expect(levelsFor('photos')).toEqual(['view', 'upload', 'edit']);
    expect(levelsFor('events')).toEqual(['view', 'edit']);
  });
});
