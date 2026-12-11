import { App } from 'aws-cdk-lib';
import { Queue } from 'aws-cdk-lib/aws-sqs';
import { describe, expect, it } from 'vitest';
import { StageName, stages } from '../lib/config';
import { TrophyRoomStage } from '../lib/trophy-room-stage';
import { createTestApp } from './helpers';

/** A fresh App per test keeps tests independent: no shared construct tree. */
function buildStage(stageName: StageName): { app: App; stage: TrophyRoomStage } {
  const app = createTestApp();
  const stage = new TrophyRoomStage(app, stageName === 'dev' ? 'Dev' : 'Prod', {
    config: stages[stageName],
  });
  return { app, stage };
}

describe.each(['dev', 'prod'] as const)('TrophyRoomStage (%s)', (stageName) => {
  it('names stacks TrophyRoom-<stage>-<Stack>', () => {
    const { stage } = buildStage(stageName);

    expect(stage.foundation.stackName).toBe(`TrophyRoom-${stageName}-Foundation`);
  });

  it('tags stacks with project and stage', () => {
    const { stage } = buildStage(stageName);

    expect(stage.foundation.tags.tagValues()).toEqual({
      project: 'trophy-room',
      stage: stageName,
    });
  });

  it('deploys to the configured account and region', () => {
    const { stage } = buildStage(stageName);

    expect(stage.foundation.account).toBe(stages[stageName].env.account);
    expect(stage.foundation.region).toBe(stages[stageName].env.region);
  });

  // cdk-nag v3 runs as a CDK validation plugin: any unacknowledged finding
  // makes synth throw ValidationFailed. So "synth succeeds" == "nag is clean".
  it('synthesizes with no unacknowledged cdk-nag findings', () => {
    const { app } = buildStage(stageName);

    expect(() => app.synth()).not.toThrow();
  });
});

describe('cdk-nag wiring', () => {
  // Guards the guard: if the plugin were ever dropped or attached where it
  // doesn't reach, the "no findings" tests above would still pass, vacuously.
  // This proves nag actually inspects resources inside a stage.
  it('fails synth on a non-compliant resource added to a stage', () => {
    const { app, stage } = buildStage('dev');
    // A queue with no DLQ and no enforced TLS violates SQS3 and SQS4.
    new Queue(stage.foundation, 'NonCompliantQueue');

    expect(() => app.synth()).toThrow(/AwsSolutions-SQS4/);
  });
});
