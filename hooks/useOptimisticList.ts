import { useCallback, useOptimistic } from 'react';

type OptimisticAction<TItem> =
  | { type: 'add'; item: TItem }
  | { type: 'remove'; id: string }
  | { type: 'replace'; item: TItem }
  | { type: 'set'; items: TItem[] };

export interface UseOptimisticListResult<TItem> {
  items: TItem[];
  addItem: (item: TItem) => void;
  removeById: (id: string) => void;
  replaceItem: (item: TItem) => void;
  setItems: (items: TItem[]) => void;
}

export function useOptimisticList<TItem>(
  baseItems: TItem[],
  getId: (item: TItem) => string
): UseOptimisticListResult<TItem> {
  const [items, updateOptimistic] = useOptimistic(
    baseItems,
    (currentItems: TItem[], action: OptimisticAction<TItem>) => {
      switch (action.type) {
        case 'add':
          return [action.item, ...currentItems];
        case 'remove':
          return currentItems.filter((item) => getId(item) !== action.id);
        case 'replace':
          return currentItems.map((item) =>
            getId(item) === getId(action.item) ? action.item : item
          );
        case 'set':
          return action.items;
        default:
          return currentItems;
      }
    }
  );

  const addItem = useCallback(
    (item: TItem): void => {
      updateOptimistic({ type: 'add', item });
    },
    [updateOptimistic]
  );

  const removeById = useCallback(
    (id: string): void => {
      updateOptimistic({ type: 'remove', id });
    },
    [updateOptimistic]
  );

  const replaceItem = useCallback(
    (item: TItem): void => {
      updateOptimistic({ type: 'replace', item });
    },
    [updateOptimistic]
  );

  const setItems = useCallback(
    (nextItems: TItem[]): void => {
      updateOptimistic({ type: 'set', items: nextItems });
    },
    [updateOptimistic]
  );

  return {
    items,
    addItem,
    removeById,
    replaceItem,
    setItems,
  };
}
