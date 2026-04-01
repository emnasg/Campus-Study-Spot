import type { ReactElement, ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';

interface TestProvidersProps {
  children: ReactNode;
}

function TestProviders({ children }: TestProvidersProps): ReactElement {
  return <>{children}</>;
}

export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return render(ui, {
    wrapper: TestProviders,
    ...options,
  });
}

export * from '@testing-library/react';
