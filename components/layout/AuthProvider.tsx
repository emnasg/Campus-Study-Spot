'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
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
  subscriptionPlan: 'free' | 'premium' | null;
  ticketBalance: number;
  refreshSubscription: () => Promise<void>;
  refreshTicketBalance: () => Promise<void>;
  markPremiumActivated: () => void;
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
  const [subscriptionPlan, setSubscriptionPlan] = useState<'free' | 'premium' | null>(null);
  const [ticketBalance, setTicketBalance] = useState<number>(0);
  // Tracks until when an optimistic premium activation should be protected from being
  // overwritten by a refreshSubscription that returns 'free' (webhook may not have fired yet).
  const optimisticPremiumUntilRef = useRef<number | null>(null);
  const supabase = createClient();
  const router = useRouter();

  const refreshSubscription = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/subscriptions', { cache: 'no-store' });
      const data = await response.json();
      const plan = data?.data?.plan;
      const resolvedPlan: 'free' | 'premium' | null =
        plan === 'free' || plan === 'premium' ? plan : null;

      // If within the optimistic protection window and DB hasn't confirmed premium yet,
      // keep the optimistic premium state rather than reverting to free.
      if (
        resolvedPlan !== 'premium' &&
        optimisticPremiumUntilRef.current !== null &&
        Date.now() < optimisticPremiumUntilRef.current
      ) {
        setHasSubscription(true);
        setSubscriptionPlan('premium');
        return;
      }

      // Clear protection window once DB confirms premium (webhook fired).
      if (resolvedPlan === 'premium') {
        optimisticPremiumUntilRef.current = null;
        // Clear the subscription protection cookie now that webhook has confirmed subscription
        document.cookie = 'has-subscription=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';

        if (process.env.NODE_ENV === 'development') {
          console.log('[AUTH-PROVIDER] Premium confirmed in DB, clearing protection cookie');
        }
      }

      setHasSubscription(Boolean(data?.data));
      setSubscriptionPlan(resolvedPlan);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[AUTH-PROVIDER] Failed to refresh subscription:', error);
      }
      setHasSubscription(false);
      setSubscriptionPlan(null);
    }
  }, []);

  const refreshTicketBalance = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/tickets/balances', { cache: 'no-store' });
      const data = await response.json();
      const nextBalance = Number(data?.data?.ticketsRemaining);
      setTicketBalance(Number.isFinite(nextBalance) ? nextBalance : 0);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[AUTH-PROVIDER] Failed to refresh ticket balance:', error);
      }
      setTicketBalance(0);
    }
  }, []);

  const markPremiumActivated = useCallback((): void => {
    // Set optimistic premium state and protect it from being overwritten for 5 minutes,
    // matching the server-side protection cookie duration. This prevents the user from
    // being redirected while the Stripe webhook processes the subscription.
    optimisticPremiumUntilRef.current = Date.now() + 5 * 60 * 1000; // 5 minutes
    setHasSubscription(true);
    setSubscriptionPlan('premium');
    if (process.env.NODE_ENV === 'development') {
      console.log('[AUTH-PROVIDER] Marked premium as activated, protecting for 5 minutes');
    }
  }, []);

  useEffect(() => {
    // Get initial session
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user ?? null);
      setLoading(false);

      if (user) {
        void refreshSubscription();
        void refreshTicketBalance();
      } else {
        setHasSubscription(false);
        setSubscriptionPlan(null);
        setTicketBalance(0);
      }
    });
    // Listen for auth state changes
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);

      if (session?.user) {
        void refreshSubscription();
        void refreshTicketBalance();
      } else {
        setHasSubscription(false);
        setSubscriptionPlan(null);
        setTicketBalance(0);
      }
    });
    return () => {
      listener?.subscription.unsubscribe();
    };
  }, [supabase, refreshSubscription, refreshTicketBalance]);

  const signOut = async (): Promise<void> => {
    await supabase.auth.signOut();
    setUser(null);
    setHasSubscription(false);
    setSubscriptionPlan(null);
    setTicketBalance(0);

    startTransition(() => {
      router.replace('/login');
      router.refresh();
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        hasSubscription,
        subscriptionPlan,
        ticketBalance,
        refreshSubscription,
        refreshTicketBalance,
        markPremiumActivated,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
