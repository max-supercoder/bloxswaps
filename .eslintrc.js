/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  env: {
    node: true,
    es2023: true,
  },
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 2023,
    sourceType: 'module',
    // If you want typed linting for all packages, you could add:
    // project: ['./tsconfig.json'],
    // tsconfigRootDir: __dirname,
  },
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'prettier',
    // Use turbo.eslintrc.js for Turbo-specific rules
    './turbo.eslintrc.js',
  ],
  ignorePatterns: [
    'node_modules',
    'dist',
    '.next',
    // any other build artifacts
  ],
  rules: {
    // Basic rules:
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/no-explicit-any': 'off', // or 'warn' if you prefer
    // Additional rules if desired...
  },
};
