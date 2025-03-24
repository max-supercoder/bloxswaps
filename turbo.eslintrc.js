// Separate Turbo-specific ESLint config to avoid conflicts
module.exports = {
  extends: ['turbo'],
  rules: {
    'turbo/no-undeclared-env-vars': 'warn',
  },
}; 