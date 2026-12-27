import { CfnOutput, Stack, StackProps } from 'aws-cdk-lib';
import { CfnConnection } from 'aws-cdk-lib/aws-codeconnections';
import { Construct } from 'constructs';
import { project } from '../config';

/**
 * The account-level link between AWS and GitHub that the pipeline's source
 * action uses to read the repo and receive push events.
 *
 * Lives outside AppStage: there is one connection per account, not
 * one per stage, and the pipeline can't create the source it reads itself
 * from. Deploying this is only half the job: the connection starts PENDING
 * until someone completes the GitHub handshake in the AWS console.
 */
export class GitHubConnectionStack extends Stack {
  readonly connectionArn: string;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // L1 construct: aws-cdk-lib has no L2 for CodeConnections, so this maps
    // 1:1 onto the AWS::CodeConnections::Connection CloudFormation resource.
    const connection = new CfnConnection(this, 'Connection', {
      connectionName: `${project.id}-github`,
      providerType: 'GitHub',
    });

    this.connectionArn = connection.attrConnectionArn;

    new CfnOutput(this, 'ConnectionArn', {
      value: this.connectionArn,
      description: 'Complete the pending GitHub handshake in the console before first use',
    });
  }
}
