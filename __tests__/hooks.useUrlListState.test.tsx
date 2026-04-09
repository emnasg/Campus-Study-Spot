// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useUrlListState } from '@/hooks/useUrlListState';

describe('useUrlListState', () => {
  it('initializes from URL params', () => {
    const replace = vi.fn();

    const { result } = renderHook(() =>
      useUrlListState({
        pathname: '/admin/dashboard/my-posted-spots',
        initialSearchParams: new URLSearchParams('query=quiet&status=available&sort=title'),
        replace,
      })
    );

    expect(result.current.state).toEqual({
      query: 'quiet',
      status: 'available',
      sort: 'title',
    });
  });

  it('syncs query state back to URL', () => {
    const replace = vi.fn();

    const { result } = renderHook(() =>
      useUrlListState({
        pathname: '/admin/dashboard/my-posted-spots',
        initialSearchParams: new URLSearchParams(),
        replace,
      })
    );

    act(() => {
      result.current.setQuery('focus room');
    });

    expect(replace).toHaveBeenCalledWith('/admin/dashboard/my-posted-spots?query=focus+room');

    act(() => {
      result.current.setStatus('available');
    });

    expect(replace).toHaveBeenLastCalledWith(
      '/admin/dashboard/my-posted-spots?query=focus+room&status=available'
    );
  });
});
