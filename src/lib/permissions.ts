/**
 * Dashboard permission model. Mirrors public.has_access() in the database,
 * which is the real boundary; this copy only decides what the UI shows.
 */

export type Area = 'events' | 'newsletters' | 'calendar' | 'photos' | 'social' | 'history' | 'site';

export type AccessLevel = 'view' | 'edit' | 'upload';

export type AreaInfo = {
  id: Area;
  label: string;
  /** The release that brings this area's tools. */
  milestone: string;
};

export const AREAS: readonly AreaInfo[] = [
  { id: 'events', label: 'Events & RSVPs', milestone: '0.2' },
  { id: 'calendar', label: 'Calendar', milestone: '0.2' },
  { id: 'newsletters', label: 'Newsletters', milestone: '0.3' },
  { id: 'photos', label: 'Photos', milestone: '0.4' },
  { id: 'history', label: 'History', milestone: '0.5' },
  { id: 'social', label: 'Social', milestone: '0.7' },
  { id: 'site', label: 'Site content', milestone: '0.8' },
];

export type SessionUser = {
  id: string;
  email: string;
  isAdmin: boolean;
  permissions: Partial<Record<Area, AccessLevel>>;
};

/** The levels a user may hold in an area. Upload-only exists for photos alone. */
export function levelsFor(area: Area): AccessLevel[] {
  return area === 'photos' ? ['view', 'upload', 'edit'] : ['view', 'edit'];
}

export function hasAccess(user: SessionUser, area: Area, level: AccessLevel): boolean {
  if (user.isAdmin) return true;
  const held = user.permissions[area];
  if (!held) return false;
  switch (level) {
    case 'view':
      return held === 'view' || held === 'edit';
    case 'edit':
      return held === 'edit';
    case 'upload':
      return area === 'photos' && (held === 'upload' || held === 'edit');
  }
}

/** Areas that appear in the user's dashboard menu, in menu order. */
export function visibleAreas(user: SessionUser): Area[] {
  return AREAS.filter(({ id }) => hasAccess(user, id, 'view') || hasAccess(user, id, 'upload')).map(
    ({ id }) => id,
  );
}
