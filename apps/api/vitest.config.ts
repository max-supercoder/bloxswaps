import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    passWithNoTests: true,
    clearMocks: true,
    restoreMocks: true,
  },
  resolve: {
    // Mirrors the `@api/*` path alias in tsconfig.json
    alias: { "@api": path.resolve(__dirname) },
  },
});
