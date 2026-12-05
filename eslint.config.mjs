// @ts-check

// import eslint from '@eslint/js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// eslint-disable-next-line import/no-unresolved
import tseslint from 'typescript-eslint';
import reactPlugin from 'eslint-plugin-react';
import importPlugin from 'eslint-plugin-import';
import prettierPlugin from 'eslint-plugin-prettier/recommended';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import betterTailwind from 'eslint-plugin-better-tailwindcss';
import { getDefaultCallees } from 'eslint-plugin-better-tailwindcss/api/defaults';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tailwindEntryPoint = path.resolve(
  __dirname,
  'apps/aurora/.plone/publicui.css',
);
const tailwindCallees = [...getDefaultCallees(), 'composeTailwindRenderProps'];

const JS_GLOB = ['**/*.{ts,tsx,js,jsx}'];

const generateFilesArray = (packages) => {
  return packages.map((pkg) => `**/${pkg}/**/*.{js,ts,tsx,jsx}`);
};

const nonAddons = [
  'packages/client',
  'packages/components',
  'packages/icons',
  'packages/quanta',
  'packages/registry',
  'packages/helpers',
  'packages/react-router',
  'packages/scripts',
  'packages/tooling',
  // Add more packages as needed
];

export default tseslint.config(
  reactPlugin.configs.flat.recommended,
  importPlugin.flatConfigs.recommended,
  prettierPlugin,
  jsxA11y.flatConfigs.recommended,
  tseslint.configs.recommended,
  {
    name: 'General ESlint Config',
    files: JS_GLOB,
    languageOptions: {
      ecmaVersion: 2020,
    },
    plugins: {
      'react-hooks': reactHooksPlugin,
    },
    rules: {
      ...reactHooksPlugin.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'none',
        },
      ],
      '@typescript-eslint/no-empty-object-type': 'off',
      'jsx-a11y/no-autofocus': 'off',
      'react/jsx-key': [2, { checkFragmentShorthand: true }],
      'react/jsx-filename-extension': [
        'error',
        { extensions: ['.tsx', '.jsx'] },
      ],
      'no-alert': 'warn',
      'no-debugger': 'warn',
      'react/no-children-prop': 'off',
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'off',
    },
    settings: {
      react: {
        version: 'detect',
      },
      'import/resolver': {
        typescript: {
          project: ['packages/*/tsconfig.json', 'apps/aurora/tsconfig.json'],
          alwaysTryTypes: true,
          noWarnOnMultipleProjects: true,
        },
        node: true,
      },
    },
  },
  {
    name: 'TypeScript Specific - Rules',
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/ban-ts-comment': 0,
    },
  },
  {
    // The accordion and grid blocks, the container model and the block
    // settings work in any editor that installs @plone/plate, such as Volto,
    // so they don't depend on the Aurora app packages. They may use
    // @plone/quanta, which works in both.
    name: 'Plate container blocks - host-neutral imports',
    files: [
      'packages/plate/components/editor/plugins/accordion/**/*.{ts,tsx}',
      'packages/plate/components/editor/plugins/containers/**/*.{ts,tsx}',
      'packages/plate/components/editor/plugins/block-settings/**/*.{ts,tsx}',
      'packages/plate/components/editor/plugins/grid/**/*.{ts,tsx}',
      'packages/plate/components/ui/accordion-*.{ts,tsx}',
      'packages/plate/components/ui/block-settings.tsx',
      'packages/plate/components/ui/grid-*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@plone/cmsui',
                '@plone/cmsui/*',
                '@plone/layout',
                '@plone/layout/*',
                '@plone/blocks',
                '@plone/blocks/*',
                'react-router',
                'react-router/*',
              ],
              message:
                'This code must work in any editor that installs @plone/plate: use plugin options or @plone/plate itself instead.',
            },
          ],
        },
      ],
    },
  },
  {
    name: 'JS React - Rules',
    files: ['**/*.js', '**/*.jsx'],
    rules: {
      'react/prop-types': 0,
      'react/no-unescaped-entities': 0,
    },
  },
  {
    name: 'JSX Runtime plugin',
    files: JS_GLOB,
    ignores: generateFilesArray(nonAddons),
    ...reactPlugin.configs.flat['jsx-runtime'],
  },
  {
    name: 'Addons - Rules',
    files: JS_GLOB,
    ignores: generateFilesArray(nonAddons),
    rules: {
      'no-console': 'warn',
    },
  },
  {
    name: 'Tailwind Readability',
    files: ['**/*.{tsx,jsx}'],
    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    plugins: {
      'better-tailwindcss': betterTailwind,
    },
    rules: {
      // enable all recommended rules to report a warning
      ...betterTailwind.configs['recommended-warn'].rules,
      // enable all recommended rules to report an error
      ...betterTailwind.configs['recommended-error'].rules,
      'better-tailwindcss/enforce-consistent-line-wrapping': [
        'warn',
        {
          printWidth: 100,
          classesPerLine: 0,
          group: 'newLine',
          preferSingleLine: false,
        },
      ],
      'better-tailwindcss/enforce-consistent-class-order': [
        'warn',
        {
          order: 'improved',
        },
      ],
      'better-tailwindcss/no-duplicate-classes': 'warn',
      'better-tailwindcss/no-unnecessary-whitespace': 'warn',
      'better-tailwindcss/no-unregistered-classes': 0,
    },
    settings: {
      'better-tailwindcss': {
        // tailwindcss 4: the path to the entry file of the css based tailwind config (eg: `src/global.css`)
        entryPoint: tailwindEntryPoint,
        callees: tailwindCallees,
      },
    },
  },
  {
    // Every import must be declared in the `package.json` of its package. In
    // the monorepo, an undeclared import often resolves anyway, because pnpm
    // links the workspace packages and hoists some dependencies, but it fails
    // in an app that installs the package from npm. Test, story and build
    // files may use dev dependencies. The acceptance tests use the tools of
    // the repository root, and are never published.
    name: 'Packages - declared dependencies',
    files: ['{apps,packages}/**/*.{js,jsx,mjs,ts,tsx}'],
    ignores: ['**/acceptance/**'],
    rules: {
      'import/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: [
            '**/*.test.{js,jsx,ts,tsx}',
            '**/*.stories.{js,jsx,ts,tsx}',
            '**/stories/**',
            '**/*.config.{js,mjs,cjs,ts}',
            '**/setupTesting.ts',
            '**/tests/**',
            '**/testing/**',
            '**/__tests__/**',
            '**/.storybook/**',
            'packages/client/src/utils/test.ts',
            'packages/controlpanels/build-css.mjs',
            // The release and audit scripts of this repository.
            'packages/scripts/prepublish.js',
            'packages/scripts/check-vite-optimize-deps.js',
            'packages/scripts/check-edge.js',
            // A private package: the Playwright helpers of this repository.
            'packages/tooling/**',
            // Evaluated by React Router at build time only.
            'apps/aurora/app/routes.ts',
          ],
          peerDependencies: true,
          optionalDependencies: true,
        },
      ],
    },
  },
  {
    // A package can't know which app it runs in, so it must not import from the
    // app. The request contexts and `getPloneClientClass` are in
    // `@plone/react-router`, the root loader data type in `@plone/types`, and
    // the app's stylesheets in `@plone/registry/styles/*`.
    // The control panels rule below repeats these patterns: in a flat config,
    // a later `no-restricted-imports` replaces this one for its files.
    // `@plone/aurora` is the framework now: it builds on the packages, so they
    // must not import it either.
    name: 'Packages - no imports from the app',
    files: ['packages/**/*.{js,jsx,ts,tsx}'],
    ignores: ['packages/aurora/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@plone/aurora',
                '@plone/aurora/*',
                '@plone/aurora-dev',
                '@plone/aurora-dev/*',
              ],
              message:
                'Packages must not import from the app or from the @plone/aurora framework: see the "Packages - no imports from the app" rule in eslint.config.mjs for where each export lives.',
            },
          ],
        },
      ],
    },
  },
  {
    // The screens run in Aurora and in Volto: framework specifics come in
    // through the provider and the drivers (see packages/controlpanels/AGENTS.md).
    name: 'Control panels - framework-agnostic imports',
    files: ['packages/controlpanels/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react-router',
                'react-router/*',
                'react-i18next',
                'react-intl',
                'i18next',
                '@plone/client',
                '@plone/cmsui',
                '@plone/cmsui/*',
                '@plone/components',
                '@plone/components/*',
                '@plone/layout',
                '@plone/layout/*',
                '@plone/react-router',
                '@plone/volto',
                '@plone/volto/*',
              ],
              message:
                '@plone/controlpanels must run in Aurora and Volto: get this through the provider or a driver.',
            },
            {
              group: [
                '@plone/aurora',
                '@plone/aurora/*',
                '@plone/aurora-dev',
                '@plone/aurora-dev/*',
              ],
              message:
                'Packages must not import from the app or from the @plone/aurora framework: see the "Packages - no imports from the app" rule in eslint.config.mjs for where each export lives.',
            },
          ],
        },
      ],
    },
  },
  {
    name: 'General Ignores',
    ignores: [
      '**/node_modules',
      '**/build',
      '**/storybook-static/*',
      '**/.storybook/*',
      'packages/volto/*',
      'packages/volto-slate',
      '!**/.*',
      '**/dist',
      '**/*.config.ts',
      '**/*.config.js',
      'packages/registry/lib',
      'packages/registry/docs',
      '**/.react-router/*',
      '**/+types/*',
      '**/.plone/*',
    ],
  },
);
