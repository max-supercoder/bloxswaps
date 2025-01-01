/** @type {import('eslint').Linter.Config} */
module.exports = {
  // Extend the root config + Prettier
  extends: ['../../.eslintrc.js', 'plugin:prettier/recommended'],

  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
    extraFileExtensions: ['.json'],
  },

  env: {
    node: true,
    jest: true,
  },

  // Ignore certain files (optional)
  ignorePatterns: ['.eslintrc.js', '*.json'],

  rules: {
    // Example TypeScript rules often found in Nest.js or Node API
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-explicit-any': 'off',

    // Example for 4-space indentation in server code:
    // indent: ['error', 4, { ignoredNodes: ['PropertyDefinition'], SwitchCase: 1 }],
    // or remove the "indent" rule entirely if you prefer to let Prettier handle it
  },
};
