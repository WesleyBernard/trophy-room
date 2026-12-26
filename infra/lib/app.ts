import { App, Validations } from 'aws-cdk-lib';
import { AwsSolutionsChecks } from 'cdk-nag';
import { accountEnv } from './config';
import { GitHubConnectionStack } from './stacks/github-connection-stack';
import { PipelineStack } from './stacks/pipeline-stack';
import type { TrophyRoomStage } from './trophy-room-stage';

export interface TrophyRoomApp {
  readonly githubConnection: GitHubConnectionStack;
  readonly pipeline: PipelineStack;
  readonly dev: TrophyRoomStage;
  readonly prod: TrophyRoomStage;
}

/**
 * Registers the quality gates that run on every synth (today: cdk-nag).
 * Register them once, on the App: a validation plugin there also reaches
 * stacks inside Stages, including the ones CDK Pipelines synthesizes early
 * in addStage(). Registering on a Stage too would report findings twice.
 *
 * Any unacknowledged finding fails synth. Acknowledge one next to its
 * resource: Validations.of(construct).acknowledge({ id, reason }).
 *
 * Exported so tests can apply the same checks to a hand-built tree.
 */
export function addQualityChecks(app: App): void {
  Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }));
}

/**
 * Builds everything the CDK app contains onto `app`. bin/app.ts calls this
 * with a real App; tests call it with createTestApp(), so tests exercise
 * exactly the production wiring rather than a hand-assembled copy of it.
 */
export function buildApp(app: App): TrophyRoomApp {
  addQualityChecks(app);

  // Account-level, deployed once by hand: the pipeline reads its source
  // through this, so it can't be created by that same pipeline.
  const githubConnection = new GitHubConnectionStack(app, 'GitHubConnection', {
    stackName: 'TrophyRoom-GitHubConnection',
    description: 'Trophy Room: CodeConnections link to GitHub (account-level)',
    env: accountEnv,
    terminationProtection: true,
    tags: { project: 'trophy-room' },
  });

  // The pipeline builds, tests and deploys the application stages (Dev,
  // then Prod after approval). Deployed by hand once, then self-mutating.
  const pipeline = new PipelineStack(app, 'Pipeline', {
    stackName: 'TrophyRoom-Pipeline',
    description: 'Trophy Room: CI/CD pipeline (CDK Pipelines)',
    env: accountEnv,
    connectionArn: githubConnection.connectionArn,
    tags: { project: 'trophy-room' },
  });

  return { githubConnection, pipeline, dev: pipeline.dev, prod: pipeline.prod };
}
