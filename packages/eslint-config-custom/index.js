module.exports = {
    extends: [
        'next/core-web-vitals',
        'eslint:recommended',
        'plugin:@typescript-eslint/recommended',
        'prettier',
    ],
    rules: {
        'react/react-in-jsx-scope': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
        'unused-imports/no-unused-imports': 'warn',
        'unused-imports/no-unused-vars': [
            'warn',
            {
                vars: 'all',
                varsIgnorePattern: '^_',
                args: 'after-used',
                argsIgnorePattern: '^_',
            },
        ],
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
        'react/display-name': 'off',
        'react/no-unescaped-entities': 'off',
        '@next/next/no-img-element': 'warn',
        'jsx-a11y/alt-text': 'warn',
        '@typescript-eslint/no-empty-interface': 'warn',
        'turbo/no-undeclared-env-vars': 'warn',
        '@next/next/no-html-link-for-pages': 'off',
    },
    parser: '@typescript-eslint/parser',
    plugins: ['@typescript-eslint', 'unused-imports'],
    settings: {
        next: {
            rootDir: ['apps/web/*/'],
        },
    },
    ignorePatterns: ['**/*.d.ts'],
};
