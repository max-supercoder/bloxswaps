/** @type {import('eslint').Linter.Config} */
module.exports = {
  // Do NOT set root: true here if you're extending a root monorepo config
  extends: [
    // 1) Inherit from your root config
    '../../.eslintrc.js',

    // 2) React + Next.js recommended rules
    'plugin:react/recommended',
    'next/core-web-vitals',

    // 4) Accessibility recommended rules
    'plugin:jsx-a11y/recommended',

    // 5) Prettier recommended to avoid conflicts with ESLint
    'plugin:prettier/recommended',
  ],
  plugins: [
    'react',
    'jsx-a11y',
    // If you want to automatically remove unused imports:
    // 'unused-imports',
  ],
  parserOptions: {
    // If you want typed linting for just this package, uncomment and customize:
    // project: './tsconfig.json',
    // tsconfigRootDir: __dirname,

    ecmaFeatures: {
      jsx: true,
    },
  },
  rules: {
    // Next.js rule – disable if you don't have a /pages dir
    '@next/next/no-html-link-for-pages': 'off',

    // Next.js doesn't need React in scope for JSX
    'react/react-in-jsx-scope': 'off',

    // **JSX Formatting & Style** (Prettier-friendly)
    // Make sure you don't enable ESLint rules that Prettier already handles

    'react/jsx-sort-props': [
      'error',
      {
        callbacksLast: true,
        shorthandFirst: true,
        ignoreCase: true,
        reservedFirst: true,
      },
    ],
    'react/jsx-first-prop-new-line': 'off',
    'react/jsx-max-props-per-line': 'off',
    'react/jsx-closing-bracket-location': ['error', 'line-aligned'],
    'react/jsx-tag-spacing': [
      'error',
      {
        closingSlash: 'never',
        beforeSelfClosing: 'always',
        afterOpening: 'never',
        beforeClosing: 'never',
      },
    ],
    'react/jsx-one-expression-per-line': 'off',
    'react/self-closing-comp': 'error',

    // This is partially handled by Prettier, but can be okay to keep
    'react/jsx-curly-spacing': ['error', { when: 'never', children: true }],
    'react/jsx-curly-brace-presence': ['error', { props: 'never', children: 'never' }],
    'react/jsx-pascal-case': 'error',

    // **React Hooks** correctness
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',

    // **Accessibility** (jsx-a11y)
    // Already enabled by 'plugin:jsx-a11y/recommended', but you can override:
    // 'jsx-a11y/alt-text': 'error',
    // 'jsx-a11y/anchor-is-valid': ['error', { ... }],

    // **Optional**: If you want to enforce a max line length
    'max-len': [
      'error',
      {
        code: 100,
        ignoreStrings: true,
        ignoreTemplateLiterals: true,
        ignoreComments: true,
        ignoreRegExpLiterals: true,
      },
    ],

    // **Unused Imports** if you installed 'unused-imports' plugin:
    // 'unused-imports/no-unused-imports': 'error',
    // 'unused-imports/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
};
