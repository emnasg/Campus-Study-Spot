const DEFAULT_INTERNAL_ORIGIN = 'https://campus-study-spot.local';

/**
 * Allow only internal absolute app paths and reject external redirect targets.
 */
export function getSafeInternalRedirectPath(
  redirectTo: string | null | undefined,
  fallbackPath: string = '/dashboard'
): string {
  if (!redirectTo) {
    return fallbackPath;
  }

  const trimmedRedirect = redirectTo.trim();
  if (trimmedRedirect.length === 0 || /[\n\r\0]/.test(trimmedRedirect)) {
    return fallbackPath;
  }

  let decodedRedirect = trimmedRedirect;
  try {
    decodedRedirect = decodeURIComponent(trimmedRedirect);
  } catch {
    return fallbackPath;
  }

  if (!decodedRedirect.startsWith('/') || decodedRedirect.startsWith('//')) {
    return fallbackPath;
  }

  const parsedRedirect = new URL(decodedRedirect, DEFAULT_INTERNAL_ORIGIN);
  if (parsedRedirect.origin !== DEFAULT_INTERNAL_ORIGIN) {
    return fallbackPath;
  }

  return `${parsedRedirect.pathname}${parsedRedirect.search}${parsedRedirect.hash}`;
}
