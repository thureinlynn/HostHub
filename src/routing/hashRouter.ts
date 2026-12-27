export type AppRoute =
  | { view: 'directory' }
  | { view: 'saved' }
  | { view: 'states' }
  | { view: 'settings' }
  | { view: 'admin' }
  | { view: 'detail'; slug: string };

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '').trim();
  if (!cleaned || cleaned === '/') {
    return { view: 'directory' };
  }

  if (cleaned === '/saved' || cleaned === 'saved') {
    return { view: 'saved' };
  }

  if (
    cleaned === '/states' ||
    cleaned === 'states' ||
    cleaned === '/regions' ||
    cleaned === 'regions'
  ) {
    return { view: 'states' };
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
