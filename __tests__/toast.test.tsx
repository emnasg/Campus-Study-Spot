// @vitest-environment jsdom

import { act } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider, useToast } from '@/components/ui/toast';

function ToastHarness(): React.ReactElement {
  const { showToast } = useToast();

  return (
    <div>
      <button
        type="button"
        onClick={() =>
          showToast({
            variant: 'success',
            title: 'Saved',
            description: 'Your booking details were updated.',
          })
        }
      >
        Show success toast
      </button>
      <button
        type="button"
        onClick={() =>
          showToast({
            variant: 'error',
            title: 'Failed',
            description: 'Check your connection and try again.',
          })
        }
      >
        Show error toast
      </button>
    </div>
  );
}

describe('ToastProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('auto-dismisses success toasts after five seconds', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show success toast' }));

    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    expect(screen.getByText('Your booking details were updated.')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('keeps error toasts visible until manually dismissed', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show error toast' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Failed');

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByText('Failed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Failed' }));

    expect(screen.queryByText('Failed')).not.toBeInTheDocument();
  });
});
