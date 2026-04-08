import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const includeStorybookTests = process.env.VITEST_INCLUDE_STORYBOOK === 'true';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './'),
    },
  },
  test: {
    projects: [
      {
        extends: true as const,
        test: {
          environment: 'node',
          globals: true,
          setupFiles: ['./vitest.setup.ts'],
          css: true,
          include: ['**/*.{test,spec}.{ts,tsx}'],
        },
      },
      ...(includeStorybookTests
        ? [
            {
              extends: true as const,
              plugins: [
                // The plugin will run tests for the stories defined in your Storybook config
                // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
                storybookTest({
                  configDir: path.join(rootDir, '.storybook'),
                }),
              ],
              test: {
                name: 'storybook',
                browser: {
                  enabled: true,
                  headless: true,
                  provider: playwright({}),
                  instances: [
                    {
                      browser: 'chromium' as const,
                    },
                  ],
                },
              },
            },
          ]
        : []),
    ],
  },
});
