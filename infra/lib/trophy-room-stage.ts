import { Stage, StageProps, Tags, Validations } from 'aws-cdk-lib';
import { AwsSolutionsChecks } from 'cdk-nag';
import { Construct } from 'constructs';
import { StageConfig } from './config';
import { FoundationStack } from './stacks/foundation-stack';

export interface TrophyRoomStageProps extends StageProps {
  readonly config: StageConfig;
}

/**
 * One complete copy of the application. bin/app.ts creates it once per
 * stage today; later the pipeline will create it instead, so dev and prod
 * are guaranteed to be built from the same code.
 */
export class TrophyRoomStage extends Stage {
  readonly foundation: FoundationStack;

  constructor(scope: Construct, id: string, props: TrophyRoomStageProps) {
    super(scope, id, { ...props, env: props.config.env });

    const { config } = props;

    // The stage tag is what lets Cost Explorer split dev from prod in one account.
    const tags = { project: 'trophy-room', stage: config.stageName };

    // Stack-level tags: CloudFormation copies these onto every resource it
    // creates in the stack, including ones CDK doesn't tag in the template.
    // With the explicitStackTags feature flag on, they must be passed here;
    // Tags.of(stage) alone no longer reaches the stack itself.
    this.foundation = new FoundationStack(this, 'Foundation', {
      stackName: `TrophyRoom-${config.stageName}-Foundation`,
      description: `Trophy Room (${config.stageName}): shared foundation`,
      tags,
    });

    // Resource-level tags: written into each taggable resource in the
    // template, so they're visible in synth output and assertable in tests.
    for (const [key, value] of Object.entries(tags)) {
      Tags.of(this).add(key, value);
    }

    // cdk-nag: checks every resource in this stage against the AWS Solutions
    // rule pack at synth time, as a CDK policy-validation plugin. A finding we
    // accept must be acknowledged in code next to the resource, with a reason:
    //   Validations.of(construct).acknowledge({ id: 'AwsSolutions-XX', reason })
    Validations.of(this).addPlugins(new AwsSolutionsChecks(this, { verbose: true }));
  }
}
