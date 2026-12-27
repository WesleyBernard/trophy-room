/**
 * What makes this app this app. Starting a new project from this scaffold?
 * Change these values and `sourceRepo` below. Everything deployed is named
 * from them. Changing them after deploying creates new stacks and leaves the
 * old ones behind.
 */
export const project = {
  /** Lowercase, with hyphens: the pipeline, the connection and the `project` tag. */
  id: 'trophy-room',
  /** For people: stack descriptions. */
  displayName: 'Trophy Room',
  /** Start of every stack name: TrophyRoom-Pipeline, TrophyRoom-dev-Foundation. */
  stackPrefix: 'TrophyRoom',
} as const;

/**
 * Per-stage configuration, resolved at synth time.
 *
 * We use plain typed objects instead of CloudFormation Parameters so that
 * every value is concrete when CDK synthesizes: code can branch on it,
 * tests can assert on it, and cdk-nag sees real values. Add a field here
 * only when a resource actually needs it.
 */
export type StageName = 'dev' | 'prod';

export interface StageConfig {
  /** Lowercase stage name, used in tags and resource naming. */
  readonly stageName: StageName;
  /** Where this stage deploys. Explicit env keeps synth deterministic. */
  readonly env: {
    readonly account: string;
    readonly region: string;
  };
}

/**
 * The target account comes from the environment, not from source control,
 * so the account ID never lands in the (public) repo. The CDK CLI sets
 * CDK_DEFAULT_ACCOUNT from whatever credentials it runs with: your SSO
 * session locally, the CodeBuild role in the pipeline.
 */
function resolveAccount(): string {
  const account = process.env.CDK_DEFAULT_ACCOUNT;
  if (!account) {
    throw new Error(
      'CDK_DEFAULT_ACCOUNT is not set. Run CDK through the CLI with valid AWS ' +
        'credentials (e.g. `aws sso login`), or set it explicitly in tests.',
    );
  }
  return account;
}

const ACCOUNT = resolveAccount();
const REGION = 'us-east-1';

/** The single account + region everything deploys to (dev and prod share it). */
export const accountEnv = { account: ACCOUNT, region: REGION } as const;

export const stages: Record<StageName, StageConfig> = {
  dev: {
    stageName: 'dev',
    env: accountEnv,
  },
  prod: {
    stageName: 'prod',
    env: accountEnv,
  },
};

/**
 * The GitHub repo and branch the pipeline builds from. Pushes to this
 * branch trigger a pipeline run (through the CodeConnections connection).
 * The repo is public, so none of this is sensitive.
 */
export const sourceRepo = {
  owner: 'WesleyBernard',
  repo: 'trophy-room',
  branch: 'main',
} as const;
