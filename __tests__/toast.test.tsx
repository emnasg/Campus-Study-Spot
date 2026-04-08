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
      <button
        type="button"
        onClick={() =>
          showToast({
            variant: 'warning',
            title: 'Heads up',
            description: 'Please review your booking settings.',
          })
        }
      >
        Show warning toast
      </button>
      <button
        type="button"
        onClick={() =>
          showToast({
            variant: 'info',
            title: 'Refreshed',
            description: 'Availability data was refreshed.',
          })
        }
      >
        Show info toast
      </button>
      <button
        type="button"
        onClick={() => {
          showToast({
            variant: 'success',
            title: 'First toast',
            description: 'First queue item',
          });
          showToast({
            variant: 'success',
            title: 'Second toast',
            description: 'Second queue item',
          });
        }}
      >
        Show stacked toasts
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

  it('renders multiple toasts in the queue without replacing previous entries', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show stacked toasts' }));

    expect(screen.getByText('First toast')).toBeInTheDocument();
    expect(screen.getByText('Second toast')).toBeInTheDocument();

    const statusToasts = screen.getAllByRole('status');
    expect(statusToasts).toHaveLength(2);
    expect(statusToasts[0]).toHaveTextContent('Second toast');
    expect(statusToasts[1]).toHaveTextContent('First toast');
  });

  it('keeps warning toasts visible until manually dismissed', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show warning toast' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Heads up');

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByText('Heads up')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Heads up' }));

    expect(screen.queryByText('Heads up')).not.toBeInTheDocument();
  });

  it('auto-dismisses info toasts after five seconds', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show info toast' }));

    expect(screen.getByRole('status')).toHaveTextContent('Refreshed');

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByText('Refreshed')).not.toBeInTheDocument();
  });
});
