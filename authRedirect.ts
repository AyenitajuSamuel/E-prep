const allowedPaths = new Set(['/dashboard', '/quiz', '/settings', '/uzorisadmin', '/subscription']);

export function safeAuthRedirect(candidate: string | null | undefined, origin: string): string {
  if (!candidate?.startsWith('/') || candidate.startsWith('//')) return '/dashboard';

  try {
    const url = new URL(candidate, origin);
    if (url.origin !== origin || !allowedPaths.has(url.pathname)) return '/dashboard';
    return `${url.pathname}${url.search}`;
  } catch {
    return '/dashboard';
  }
}
