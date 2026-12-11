import { Queue } from 'aws-cdk-lib/aws-sqs';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../lib/app';
import { createTestApp } from './helpers';

describe('buildApp', () => {
  // cdk-nag v3 runs as a CDK validation plugin: any unacknowledged finding
  // makes synth throw ValidationFailed. So "synth succeeds" == "nag is clean"
  // for every stack in the app, top-level and inside stages.
  it('synthesizes with no unacknowledged cdk-nag findings', () => {
    const app = createTestApp();
    buildApp(app);

    expect(() => app.synth()).not.toThrow();
  });

  // Guards the guard: if the nag plugin were dropped or registered where it
  // doesn't reach, the test above would pass vacuously. These prove it
  // inspects both kinds of stack the app has. A queue with no DLQ and no
  // enforced TLS violates AwsSolutions-SQS3 and SQS4.
  it('fails synth on a non-compliant resource in a top-level stack', () => {
    const app = createTestApp();
    const { githubConnection } = buildApp(app);
    new Queue(githubConnection, 'NonCompliantQueue');

    expect(() => app.synth()).toThrow(/AwsSolutions-SQS4/);
  });

  it('fails synth on a non-compliant resource inside a stage', () => {
    const app = createTestApp();
    const { dev } = buildApp(app);
    new Queue(dev.foundation, 'NonCompliantQueue');

    expect(() => app.synth()).toThrow(/AwsSolutions-SQS4/);
  });
});
