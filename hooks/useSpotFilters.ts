import { useCallback, useMemo, useState } from 'react';

import type { SpotStatus, SpotType } from '@/types';

export interface SpotFilters {
  spotType?: SpotType;
  status?: SpotStatus;
  time?: string;
  restrictions: string[];
}

export interface UseSpotFiltersOptions {
  initialSearchParams: URLSearchParams;
  pathname: string;
  replace: (href: string) => void;
}

export function parseSpotFilters(searchParams: URLSearchParams): SpotFilters {
  const spotType = searchParams.get('spotType') as SpotType | null;
  const status = searchParams.get('status') as SpotStatus | null;
  const time = searchParams.get('time');
  const restrictions = searchParams.getAll('restriction').filter(Boolean);

  return {
    spotType: spotType ?? undefined,
    status: status ?? undefined,
    time: time ?? undefined,
    restrictions,
  };
}

export function buildSpotFiltersQuery(filters: SpotFilters): string {
  const params = new URLSearchParams();

  if (filters.spotType) params.set('spotType', filters.spotType);
  if (filters.status) params.set('status', filters.status);
  if (filters.time) params.set('time', filters.time);

  for (const restriction of filters.restrictions) {
    params.append('restriction', restriction);
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : '';
}

export interface UseSpotFiltersResult {
  filters: SpotFilters;
  setFilters: (nextFilters: SpotFilters) => void;
  toggleSpotType: (spotType: SpotType) => void;
  toggleStatus: (status: SpotStatus) => void;
  changeTime: (time: string) => void;
  toggleRestriction: (restriction: string) => void;
  resetFilters: () => void;
}

export function useSpotFilters({
  initialSearchParams,
  pathname,
  replace,
}: UseSpotFiltersOptions): UseSpotFiltersResult {
  const [filters, setFiltersState] = useState<SpotFilters>(() =>
    parseSpotFilters(initialSearchParams)
  );

  const updateUrl = useCallback(
    (nextFilters: SpotFilters): void => {
      const query = buildSpotFiltersQuery(nextFilters);
      replace(`${pathname}${query}`);
    },
    [pathname, replace]
  );

  const setFilters = useCallback(
    (nextFilters: SpotFilters): void => {
      setFiltersState(nextFilters);
      updateUrl(nextFilters);
    },
    [updateUrl]
  );

  const toggleSpotType = useCallback(
    (spotType: SpotType): void => {
      setFilters({
        ...filters,
        spotType: filters.spotType === spotType ? undefined : spotType,
      });
    },
    [filters, setFilters]
  );

  const toggleStatus = useCallback(
    (status: SpotStatus): void => {
      setFilters({
        ...filters,
        status: filters.status === status ? undefined : status,
      });
    },
    [filters, setFilters]
  );

  const changeTime = useCallback(
    (time: string): void => {
      setFilters({
        ...filters,
        time: time ? `${time}:00` : undefined,
      });
    },
    [filters, setFilters]
  );

  const toggleRestriction = useCallback(
    (restriction: string): void => {
      const restrictions = filters.restrictions.includes(restriction)
        ? filters.restrictions.filter((value) => value !== restriction)
        : [...filters.restrictions, restriction];

      setFilters({
        ...filters,
        restrictions,
      });
    },
    [filters, setFilters]
  );

  const resetFilters = useCallback((): void => {
    setFilters({ restrictions: [] });
  }, [setFilters]);

  return useMemo(
    () => ({
      filters,
      setFilters,
      toggleSpotType,
      toggleStatus,
      changeTime,
      toggleRestriction,
      resetFilters,
    }),
    [changeTime, filters, resetFilters, setFilters, toggleRestriction, toggleSpotType, toggleStatus]
  );
}
