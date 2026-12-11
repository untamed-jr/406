// @ts-check
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';

export default defineConfig(
  {
    ignores: ['dist/', '.astro/', '.wrangler/', 'node_modules/', 'coverage/', '.private/'],
  },
  ...tseslint.configs.strict,
  ...astro.configs['flat/jsx-a11y-strict'],
  { files: ['**/*.tsx'], ...jsxA11y.configs.strict },
  { files: ['**/*.tsx'], ...reactHooks.configs.flat['recommended-latest'] },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Server modules can hold the Supabase secret key. Only the Worker and API
    // routes may import them; browser code calls the /api endpoints instead.
    files: ['src/**/*.{ts,tsx,astro}'],
    // Pages rendered on request run only on the server, so they may use them too.
    ignores: ['src/server/**', 'src/pages/api/**', 'src/pages/calendar.astro', 'src/worker.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/server/**', 'cloudflare:workers'],
              message: 'Server-only. Browser code calls the /api endpoints instead.',
            },
          ],
        },
      ],
    },
  },
);
