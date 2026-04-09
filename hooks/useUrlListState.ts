import { useCallback, useMemo, useState } from 'react';

export interface UrlListState {
  query: string;
  status: string;
  sort: 'newest' | 'oldest' | 'title';
}

interface UseUrlListStateOptions {
  pathname: string;
  initialSearchParams: URLSearchParams;
  replace: (href: string) => void;
}

function parseUrlListState(searchParams: URLSearchParams): UrlListState {
  const status = searchParams.get('status') ?? 'all';
  const sortParam = searchParams.get('sort');
  const sort = sortParam === 'oldest' || sortParam === 'title' ? sortParam : 'newest';

  return {
    query: searchParams.get('query') ?? '',
    status,
    sort,
  };
}

function buildQuery(state: UrlListState): string {
  const params = new URLSearchParams();

  if (state.query.trim().length > 0) {
    params.set('query', state.query.trim());
  }

  if (state.status !== 'all') {
    params.set('status', state.status);
  }

  if (state.sort !== 'newest') {
    params.set('sort', state.sort);
  }

  const query = params.toString();
  return query.length > 0 ? `?${query}` : '';
}

export interface UseUrlListStateResult {
  state: UrlListState;
  setQuery: (query: string) => void;
  setStatus: (status: string) => void;
  setSort: (sort: UrlListState['sort']) => void;
}

export function useUrlListState({
  pathname,
  initialSearchParams,
  replace,
}: UseUrlListStateOptions): UseUrlListStateResult {
  const [state, setState] = useState<UrlListState>(() => parseUrlListState(initialSearchParams));

  const updateState = useCallback(
    (nextState: UrlListState) => {
      setState(nextState);
      replace(`${pathname}${buildQuery(nextState)}`);
    },
    [pathname, replace]
  );

  const setQuery = useCallback(
    (query: string) => {
      updateState({ ...state, query });
    },
    [state, updateState]
  );

  const setStatus = useCallback(
    (status: string) => {
      updateState({ ...state, status });
    },
    [state, updateState]
  );

  const setSort = useCallback(
    (sort: UrlListState['sort']) => {
      updateState({ ...state, sort });
    },
    [state, updateState]
  );

  return useMemo(
    () => ({
      state,
      setQuery,
      setStatus,
      setSort,
    }),
    [setQuery, setSort, setStatus, state]
  );
}
