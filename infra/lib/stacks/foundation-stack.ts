import { Stack, StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { StageConfig } from '../config';

export interface FoundationStackProps extends StackProps {
  readonly config: StageConfig;
}

/**
 * Intentionally empty for now. The first build-order step is to get an
 * empty stack deploying through the pipeline; real resources come after.
 */
export class FoundationStack extends Stack {
  constructor(scope: Construct, id: string, props: FoundationStackProps) {
    super(scope, id, props);
  }
}
