import { defineConfig } from 'vitest/config';
// Independent Node test runner fixtures are executed by QA's workflow.
export default defineConfig({test:{include:['tests/**/*.test.ts']}});
