import { defineConfig } from 'vitest/config';

// Root config: each workspace is a Vitest "project" with its own settings
// (timeouts, environment), but `npx vitest` at the root runs them all and
// produces one combined report.
export default defineConfig({
  test: {
    projects: ['infra'],
    reporters: process.env.CI ? ['default', 'junit'] : ['default'],
    outputFile: { junit: 'reports/junit.xml' },
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      include: ['infra/lib/**', 'infra/bin/**'],
    },
  },
});
