'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

const DEFAULT_TOAST_DURATION_MS = 5000;

const variantLabelMap: Record<ToastVariant, string> = {
  success: 'Success',
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
};

const variantClassMap: Record<ToastVariant, string> = {
  success: 'border-success/30 bg-success/10 text-success',
  error: 'border-destructive/30 bg-destructive/10 text-destructive',
  warning: 'border-warning/30 bg-warning/10 text-warning',
  info: 'border-info/30 bg-info/10 text-info',
};

const variantRoleMap: Record<ToastVariant, 'alert' | 'status'> = {
  success: 'status',
  error: 'alert',
  warning: 'alert',
  info: 'status',
};

const variantDurationMap: Record<ToastVariant, number | null> = {
  success: DEFAULT_TOAST_DURATION_MS,
  error: null,
  warning: null,
  info: DEFAULT_TOAST_DURATION_MS,
};

/**
 * Values used to create a new toast entry in the shared queue.
 */
export interface ToastInput {
  /** Short, action-oriented heading shown at the top of the toast. */
  title: string;
  /** Optional supporting explanation or next-step guidance. */
  description?: string;
  /** Visual and accessibility variant for the toast. */
  variant?: ToastVariant;
  /** Override for auto-dismiss timing in milliseconds. Use null for manual dismissal only. */
  duration?: number | null;
}

/**
 * Toast item rendered in the global viewport.
 */
export interface ToastRecord extends ToastInput {
  /** Stable identifier used for queue management and dismissal. */
  id: string;
  /** Variant resolved with defaults applied. */
  variant: ToastVariant;
  /** Final duration after defaults are applied. */
  duration: number | null;
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const createToastId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

/**
 * Renders the fixed-position stack of queued toasts.
 */
export interface ToastViewportProps {
  /** Toast items displayed in the current queue. */
  toasts: ToastRecord[];
  /** Called when the user dismisses an individual toast. */
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps): ReactElement | null {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed right-4 top-20 z-[70] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3">
      {toasts.map((toast) => {
        const role = variantRoleMap[toast.variant];

        return (
          <div
            key={toast.id}
            role={role}
            aria-live={role === 'alert' ? 'assertive' : 'polite'}
            className={cn(
              'pointer-events-auto rounded-xl border shadow-lg backdrop-blur-sm',
              'bg-background/95 p-4',
              variantClassMap[toast.variant]
            )}
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
                  {variantLabelMap[toast.variant]}
                </p>
                <p className="mt-1 text-sm font-semibold tracking-tight">{toast.title}</p>
                {toast.description ? (
                  <p className="mt-1 text-sm leading-5 opacity-90">{toast.description}</p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 shrink-0 rounded-full px-0 text-current hover:bg-black/5 dark:hover:bg-white/10"
                onClick={() => onDismiss(toast.id)}
                aria-label={`Dismiss ${toast.title}`}
              >
                <span aria-hidden="true">×</span>
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Provides the global toast queue used for transient application feedback.
 */
export function ToastProvider({ children }: { children: ReactNode }): ReactElement {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const timeoutMapRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string): void => {
    const activeTimeout = timeoutMapRef.current.get(id);
    if (activeTimeout) {
      clearTimeout(activeTimeout);
      timeoutMapRef.current.delete(id);
    }

    setToasts((currentToasts) => currentToasts.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, variant = 'info', duration }: ToastInput): string => {
      const id = createToastId();
      const resolvedDuration = duration === undefined ? variantDurationMap[variant] : duration;
      const toast: ToastRecord = {
        id,
        title,
        description,
        variant,
        duration: resolvedDuration,
      };

      setToasts((currentToasts) => [toast, ...currentToasts]);

      if (resolvedDuration !== null) {
        const timeoutHandle = setTimeout(() => {
          dismissToast(id);
        }, resolvedDuration);

        timeoutMapRef.current.set(id, timeoutHandle);
      }

      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const timeoutMap = timeoutMapRef.current;

    return () => {
      timeoutMap.forEach((timeoutHandle) => clearTimeout(timeoutHandle));
      timeoutMap.clear();
    };
  }, []);

  const contextValue = useMemo<ToastContextValue>(
    () => ({
      showToast,
      dismissToast,
    }),
    [dismissToast, showToast]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }

  return context;
}
