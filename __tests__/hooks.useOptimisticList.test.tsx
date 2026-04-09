// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useOptimisticList } from '@/hooks/useOptimisticList';

interface RecordItem {
  id: string;
  label: string;
}

describe('useOptimisticList', () => {
  it('supports add, replace, and remove operations', () => {
    const initialItems: RecordItem[] = [{ id: '1', label: 'First' }];

    const { result } = renderHook(() => useOptimisticList(initialItems, (item) => item.id));

    act(() => {
      result.current.addItem({ id: '2', label: 'Second' });
    });
    expect(result.current.items.map((item) => item.id)).toEqual(['2', '1']);

    act(() => {
      result.current.replaceItem({ id: '2', label: 'Second Updated' });
    });
    expect(result.current.items.find((item) => item.id === '2')?.label).toBe('Second Updated');

    act(() => {
      result.current.removeById('1');
    });
    expect(result.current.items.map((item) => item.id)).toEqual(['2']);
  });
});
