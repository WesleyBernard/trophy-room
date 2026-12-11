import { Stack } from 'aws-cdk-lib';

/**
 * Intentionally empty for now. The first build-order step is to get an
 * empty stack deploying through the pipeline; real resources come after.
 * It gains its own props (and a constructor) when its first resource needs
 * stage config.
 */
export class FoundationStack extends Stack {}
