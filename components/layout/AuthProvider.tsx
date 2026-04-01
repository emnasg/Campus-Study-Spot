'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  startTransition,
} from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  hasSubscription: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }): React.ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasSubscription, setHasSubscription] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    // Get initial session
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user ?? null);
      setLoading(false);

      if (user) {
        fetch('/api/subscriptions')
          .then((response) => response.json())
          .then((data) => setHasSubscription(Boolean(data?.data)))
          .catch(() => setHasSubscription(false));
      }
    });
    // Listen for auth state changes
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);

      if (session?.user) {
        fetch('/api/subscriptions')
          .then((response) => response.json())
          .then((data) => setHasSubscription(Boolean(data?.data)))
          .catch(() => setHasSubscription(false));
      } else {
        setHasSubscription(false);
      }
    });
    return () => {
      listener?.subscription.unsubscribe();
    };
  }, [supabase]);

  const signOut = async (): Promise<void> => {
    await supabase.auth.signOut();
    setUser(null);

    startTransition(() => {
      router.replace('/login');
      router.refresh();
    });
  };

  return (
    <AuthContext.Provider value={{ user, loading, hasSubscription, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
