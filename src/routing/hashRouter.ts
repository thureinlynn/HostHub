export type AppRoute =
  | { view: 'directory' }
  | { view: 'pages' }
  | { view: 'groups'; groupId?: string }
  | { view: 'saved' }
  | { view: 'profile' }
  | { view: 'settings' }
  | { view: 'admin' }
  | { view: 'detail'; slug: string };

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '').trim();
  if (!cleaned || cleaned === '/') {
    return { view: 'directory' };
  }

  if (cleaned === '/pages' || cleaned === 'pages') {
    return { view: 'pages' };
  }

  if (cleaned === '/profile' || cleaned === 'profile') {
    return { view: 'profile' };
  }

  const groupMatch = cleaned.match(/^\/?groups\/([^/?#]+)/i);
  if (groupMatch && groupMatch[1]) {
    return { view: 'groups', groupId: decodeURIComponent(groupMatch[1]) };
  }
  if (cleaned === '/groups' || cleaned === 'groups') {
    return { view: 'groups' };
  }

  if (cleaned === '/saved' || cleaned === 'saved') {
    return { view: 'saved' };
  }

  if (cleaned === '/settings' || cleaned === 'settings') {
    return { view: 'settings' };
  }

  if (cleaned === '/admin' || cleaned === 'admin') {
    return { view: 'admin' };
  }

  const detailMatch = cleaned.match(/^\/?s\/([^/?#]+)/i);
  if (detailMatch && detailMatch[1]) {
    return { view: 'detail', slug: decodeURIComponent(detailMatch[1]) };
  }

  return { view: 'directory' };
}

export function buildDetailHash(slug: string): string {
  return `#/s/${encodeURIComponent(slug)}`;
}

export function navigateToHash(hash: string): void {
  if (typeof window !== 'undefined') {
    window.location.hash = hash;
  }
}
