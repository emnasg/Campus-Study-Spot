import type { StorybookConfig } from '@storybook/nextjs-vite';

const shouldEnableChromatic =
  process.env.CHROMATIC === 'true' || Boolean(process.env.CHROMATIC_PROJECT_TOKEN);

const config: StorybookConfig = {
  stories: [
    '../stories/**/*.mdx',
    '../stories/**/*.stories.@(js|jsx|mjs|ts|tsx)',
    '../app/**/*.stories.@(js|jsx|mjs|ts|tsx)',
    '../components/**/*.stories.@(js|jsx|mjs|ts|tsx)',
  ],
  addons: [
    ...(shouldEnableChromatic ? ['@chromatic-com/storybook'] : []),
    '@storybook/addon-vitest',
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
    '@storybook/addon-onboarding',
  ],
  framework: '@storybook/nextjs-vite',
  staticDirs: ['../public'],
};
export default config;
