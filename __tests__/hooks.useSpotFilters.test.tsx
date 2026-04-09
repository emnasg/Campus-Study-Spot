// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { buildSpotFiltersQuery, parseSpotFilters, useSpotFilters } from '@/hooks/useSpotFilters';

describe('useSpotFilters', () => {
  it('parses and serializes filter query params', () => {
    const parsed = parseSpotFilters(
      new URLSearchParams('spotType=premium&status=available&time=10:00:00&restriction=quiet')
    );

    expect(parsed).toEqual({
      spotType: 'premium',
      status: 'available',
      time: '10:00:00',
      restrictions: ['quiet'],
    });

    expect(buildSpotFiltersQuery(parsed)).toBe(
      '?spotType=premium&status=available&time=10%3A00%3A00&restriction=quiet'
    );
  });

  it('updates URL when toggling spot type and resetting filters', () => {
    const replace = vi.fn();

    const { result } = renderHook(() =>
      useSpotFilters({
        initialSearchParams: new URLSearchParams(),
        pathname: '/dashboard',
        replace,
      })
    );

    act(() => {
      result.current.toggleSpotType('premium');
    });

    expect(replace).toHaveBeenCalledWith('/dashboard?spotType=premium');

    act(() => {
      result.current.resetFilters();
    });

    expect(replace).toHaveBeenLastCalledWith('/dashboard');
  });
});
