// Lint for the whole repository: recommended rules plus the architecture from docs/architecture.md.
// No formatting or style rules.
import js from '@eslint/js';
import boundaries from 'eslint-plugin-boundaries';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const code = '**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}';

/** Web layers, top to bottom. A layer imports only from the layers after it. */
const layers = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
/** These are divided into slices. `app` and `shared` are divided only into segments. */
const sliced = ['pages', 'widgets', 'features', 'entities'];

const folder = (type, pattern, capture) => ({ type, pattern, capture, partialMatch: false });

const to = (type, fileInternalPath) => ({ to: { element: { type, fileInternalPath } } });

/** How one web layer may be reached from outside: slices only through their index.ts. */
const publicApi = (layer) =>
  sliced.includes(layer) ? to(`web-${layer}`, 'index.{ts,tsx}') : to(`web-${layer}`);

const allow = (type, targets) => ({ from: { element: { type } }, allow: targets });

const webPolicies = layers.map((layer, index) => {
  // `app` and `shared` are each one element, so imports inside them are not checked.
  // A slice importing itself is not checked either; a sibling slice is not in the list.
  const below = layers.slice(index + 1).map(publicApi);
  return allow(`web-${layer}`, [...below, to('package')]);
});

export default defineConfig([
  globalIgnores([
    '**/dist/**',
    // Installed design skill and its scratch files, not our code.
    '.claude/**',
    '**/.impeccable/**',
    '**/.next/**',
    '**/coverage/**',
    '**/playwright-report/**',
    '**/test-results/**',
    '**/next-env.d.ts',
  ]),

  {
    files: [code],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/{app,src}/**'],
    languageOptions: { globals: globals.browser },
  },

  // Who may import whom. Anything not allowed below is an error.
  {
    files: [code],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': import.meta.dirname,
      'boundaries/dependency-nodes': ['import', 'export', 'dynamic-import', 'require'],
      'import/resolver': {
        typescript: {
          project: ['apps/*/tsconfig.json', 'packages/*/tsconfig.json'],
          noWarnOnMultipleProjects: true,
        },
      },
      'boundaries/elements': [
        ...layers.map((layer) =>
          sliced.includes(layer)
            ? folder(`web-${layer}`, `apps/web/src/${layer}/*`, ['slice'])
            : folder(`web-${layer}`, `apps/web/src/${layer}`),
        ),
        folder('web-routes', 'apps/web/app'),
        folder('web-root', 'apps/web'),
        folder('api-module', 'apps/api/src/modules/*', ['module']),
        folder('api-test', 'apps/api/test'),
        folder('api-root', 'apps/api'),
        folder('package', 'packages/*', ['name']),
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          // Also report imports of files that belong to none of the elements above.
          checkUnknownLocals: true,
          message:
            '{{from.element.types.[0]}} may not import "{{dependency.source}}". See the import rules in docs/architecture.md.',
          policies: [
            // The shared packages, also matched by name, so that they stay allowed when the resolver
            // lands on a path no element claims. Listed one by one so the apps cannot slip in.
            { allow: { dependency: { source: '@foodtaste/{contracts,api-client,tokens}{,/**}' } } },
            ...webPolicies,
            allow('web-routes', [
              publicApi('app'),
              publicApi('pages'),
              publicApi('shared'),
              to('package'),
            ]),
            // next.config.ts and other files Next.js wants at the app's root.
            allow('web-root', [to('web-root'), publicApi('shared'), to('package')]),

            // Another module is reachable only through its service or module file.
            allow('api-module', [
              to('api-module', '*.{service,module}.ts'),
              to('api-root'),
              to('package'),
            ]),
            allow('api-root', [
              to('api-root'),
              to('api-module', '*.{service,module}.ts'),
              to('package'),
            ]),
            allow('api-test', [to('api-test'), to('api-root'), to('api-module'), to('package')]),

            allow('package', [to('package')]),
          ],
        },
      ],
    },
  },

  // Every file under apps/web/src belongs to a layer (and to a slice, where the layer has slices).
  {
    files: [`apps/web/src/${code}`],
    ignores: [`apps/web/src/{app,shared}/**`, `apps/web/src/{${sliced.join(',')}}/*/**`],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message:
            'Move this file into src/app, src/shared, or a slice folder such as src/features/<name>.',
        },
      ],
    },
  },

  // packages/* never import from apps/*. Relative paths are covered above; this covers package names.
  {
    files: [`packages/${code}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@foodtaste/(api|web)(/|$)',
              message: 'packages/* never import from apps/*.',
            },
          ],
        },
      ],
    },
  },
]);
