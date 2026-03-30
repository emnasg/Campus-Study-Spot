interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

export function isRlsPolicyDenied(error: unknown): error is PostgrestLikeError {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const maybeError = error as PostgrestLikeError;
  return maybeError.code === '42501';
}

export function logRlsPolicyDenied(context: string, error: unknown) {
  const maybeError = (error ?? {}) as PostgrestLikeError;
  console.error(`${context} denied by RLS policy`, {
    code: maybeError.code,
    message: maybeError.message,
    details: maybeError.details,
    hint: maybeError.hint,
  });
}
