import { defineConfig } from "vitest/config";

// root `npm test` = backend tests only.
// frontend tests need a fake browser (jsdom) that only frontend/vitest.config.ts sets up,
// so run those from frontend/ instead: `cd frontend && npx vitest run`
export default defineConfig({
  test: {
    include: ["backend/tests/**/*.test.ts"],
  },
});
