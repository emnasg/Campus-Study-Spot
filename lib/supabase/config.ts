type SupabasePublicEnvName = 'NEXT_PUBLIC_SUPABASE_URL' | 'NEXT_PUBLIC_SUPABASE_ANON_KEY';

function getRequiredPublicEnv(value: string | undefined, name: SupabasePublicEnvName) {
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". Set it in .env.local for local development, or in your deployment environment variables.`
    );
  }

  return value;
}

export function getSupabasePublicConfig() {
  const supabaseUrl = getRequiredPublicEnv(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    'NEXT_PUBLIC_SUPABASE_URL'
  );
  const supabaseAnonKey = getRequiredPublicEnv(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    'NEXT_PUBLIC_SUPABASE_ANON_KEY'
  );

  return {
    supabaseUrl,
    supabaseAnonKey,
  };
}
