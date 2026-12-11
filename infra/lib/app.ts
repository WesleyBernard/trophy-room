import { App, Validations } from 'aws-cdk-lib';
import { AwsSolutionsChecks } from 'cdk-nag';
import { accountEnv, stages } from './config';
import { GitHubConnectionStack } from './stacks/github-connection-stack';
import { TrophyRoomStage } from './trophy-room-stage';

export interface TrophyRoomApp {
  readonly githubConnection: GitHubConnectionStack;
  readonly dev: TrophyRoomStage;
  readonly prod: TrophyRoomStage;
}

/**
 * Builds everything the CDK app contains onto `app`. bin/app.ts calls this
 * with a real App; tests call it with createTestApp(), so tests exercise
 * exactly the production wiring rather than a hand-assembled copy of it.
 */
export function buildApp(app: App): TrophyRoomApp {
  // cdk-nag, registered once at the root. App-level validation plugins also
  // reach every nested Stage (registering on both would double findings).
  // Any unacknowledged finding fails synth; acknowledge one next to its
  // resource: Validations.of(construct).acknowledge({ id, reason }).
  Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }));

  // Account-level, deployed once by hand: the pipeline reads its source
  // through this, so it can't be created by that same pipeline.
  const githubConnection = new GitHubConnectionStack(app, 'GitHubConnection', {
    stackName: 'TrophyRoom-GitHubConnection',
    description: 'Trophy Room: CodeConnections link to GitHub (account-level)',
    env: accountEnv,
    terminationProtection: true,
    tags: { project: 'trophy-room' },
  });

  // Temporary: stages are created directly so we can synth and inspect them.
  // Once the pipeline exists, it will own these stages instead.
  const dev = new TrophyRoomStage(app, 'Dev', { config: stages.dev });
  const prod = new TrophyRoomStage(app, 'Prod', { config: stages.prod });

  return { githubConnection, dev, prod };
}
