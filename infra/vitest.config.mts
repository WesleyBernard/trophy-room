import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'infra',
    include: ['test/**/*.test.ts'],
    // Synthesizing a stage runs the whole CDK app in-process (and cdk-nag on
    // top), which is far slower than a unit test. Give it room.
    testTimeout: 30_000,
    // Tests never run through the CDK CLI, so nothing sets the real account.
    // Use AWS's documented example account ID: tests stay hermetic (no AWS
    // credentials needed, same result on any machine or in CI) and the real
    // ID stays out of the repo.
    env: {
      CDK_DEFAULT_ACCOUNT: '123456789012',
    },
  },
});
