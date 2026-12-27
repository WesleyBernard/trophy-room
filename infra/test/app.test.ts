import { Stack } from 'aws-cdk-lib';
import type { CloudFormationStackArtifact } from 'aws-cdk-lib/cx-api';
import { Queue } from 'aws-cdk-lib/aws-sqs';
import { describe, expect, it } from 'vitest';
import { addQualityChecks, buildApp } from '../lib/app';
import { accountEnv, project, stages } from '../lib/config';
import { AppStage } from '../lib/app-stage';
import { createTestApp } from './helpers';

interface TemplateResource {
  DeletionPolicy?: string;
  UpdateReplacePolicy?: string;
}

/** One line per resource that would outlive its stack, naming the setting to fix. */
function resourcesKeptAfterDeletion(stack: CloudFormationStackArtifact): string[] {
  const { Resources = {} } = stack.template as { Resources?: Record<string, TemplateResource> };
  return Object.entries(Resources).flatMap(([id, resource]) =>
    (['DeletionPolicy', 'UpdateReplacePolicy'] as const)
      .filter((policy) => (resource[policy] ?? 'Delete') !== 'Delete')
      .map((policy) => `${stack.stackName}/${id} (${policy}: ${String(resource[policy])})`),
  );
}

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

  it('fails synth on a non-compliant resource inside a pipeline stage', () => {
    // CDK Pipelines synthesizes each stage inside addStage(), so the real Dev
    // stage can't be changed after buildApp(). Rebuild the same shape instead:
    // a stage nested in a stack, synthesized early, then the whole App. The
    // test above proves buildApp() registers these same checks on the App.
    const app = createTestApp();
    addQualityChecks(app);
    const host = new Stack(app, 'Host', { env: accountEnv });
    const stage = new AppStage(host, 'Dev', { config: stages.dev });
    new Queue(stage.foundation, 'NonCompliantQueue');
    stage.synth(); // what addStage() does

    expect(() => app.synth()).toThrow(/AwsSolutions-SQS4/);
  });

  // This project is meant to be torn down completely. CDK keeps stateful
  // resources (tables, buckets, log groups) by default, so each needs an
  // explicit RemovalPolicy.DESTROY; this catches any that don't have one.
  it('deletes every resource with its stack, in every stage', () => {
    const app = createTestApp();
    buildApp(app);
    const stacks = app.synth().stacksRecursively;

    expect(stacks.map((s) => s.stackName)).toEqual(
      expect.arrayContaining([
        `${project.stackPrefix}-Pipeline`,
        `${project.stackPrefix}-dev-Foundation`,
        `${project.stackPrefix}-prod-Foundation`,
      ]),
    );
    expect(stacks.flatMap(resourcesKeptAfterDeletion)).toEqual([]);
  });
});
