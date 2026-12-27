import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../lib/app';
import { project, sourceRepo } from '../lib/config';
import { createTestApp } from './helpers';

// Just the parts of the synthesized CloudFormation we assert on.
interface PipelineAction {
  Name: string;
  ActionTypeId: { Category: string; Provider: string };
  RunOrder?: number;
  Configuration?: Record<string, unknown>;
}
interface PipelineStage {
  Name: string;
  Actions: PipelineAction[];
}
interface BuildSpecJson {
  phases?: Record<string, { commands?: string[]; 'runtime-versions'?: Record<string, string> }>;
}

function onlyPipelineStages(template: Template): PipelineStage[] {
  const pipelines = Object.values(template.findResources('AWS::CodePipeline::Pipeline'));
  const [pipeline] = pipelines as { Properties: { Stages: PipelineStage[] } }[];
  if (!pipeline || pipelines.length !== 1) throw new Error('expected exactly one pipeline');
  return pipeline.Properties.Stages;
}

function buildSpecs(template: Template): BuildSpecJson[] {
  const projects = Object.values(template.findResources('AWS::CodeBuild::Project')) as {
    Properties: { Source: { BuildSpec: string } };
  }[];
  return projects.map((p) => JSON.parse(p.Properties.Source.BuildSpec) as BuildSpecJson);
}

describe('PipelineStack', () => {
  // Synthesizing the pipeline (with both stages nested inside) is the slow
  // part, and these tests only read the result, so do it once.
  let template: Template;
  let stages: PipelineStage[];
  beforeAll(() => {
    template = Template.fromStack(buildApp(createTestApp()).pipeline);
    stages = onlyPipelineStages(template);
  });

  it('is a V2 pipeline named after the project', () => {
    template.hasResourceProperties('AWS::CodePipeline::Pipeline', {
      Name: project.id,
      PipelineType: 'V2',
    });
  });

  it('pulls the configured branch from GitHub through the connection', () => {
    const actions = stages.find((s) => s.Name === 'Source')?.Actions ?? [];
    const [source] = actions;

    expect(actions).toHaveLength(1);
    expect(source?.ActionTypeId.Provider).toBe('CodeStarSourceConnection');
    expect(source?.Configuration).toMatchObject({
      FullRepositoryId: `${sourceRepo.owner}/${sourceRepo.repo}`,
      BranchName: sourceRepo.branch,
    });
  });

  it('deploys Dev, then Prod, after building and updating itself', () => {
    const names = stages.map((s) => s.Name);

    expect(names.slice(0, 3)).toEqual(['Source', 'Build', 'UpdatePipeline']);
    expect(names.indexOf('Dev')).toBeGreaterThan(names.indexOf('UpdatePipeline'));
    expect(names.indexOf('Prod')).toBeGreaterThan(names.indexOf('Dev'));
  });

  it('requires manual approval before anything deploys to Prod', () => {
    const prod = stages.find((s) => s.Name === 'Prod');
    const approval = prod?.Actions.find((a) => a.ActionTypeId.Category === 'Approval');
    const others = prod?.Actions.filter((a) => a !== approval) ?? [];

    expect(approval?.Name).toBe('PromoteToProd');
    expect(others.length).toBeGreaterThan(0);
    for (const action of others) {
      expect(action.RunOrder ?? 1).toBeGreaterThan(approval?.RunOrder ?? 1);
    }
  });

  it('builds every CodeBuild project on standard:8.0 with Node 26', () => {
    template.allResourcesProperties('AWS::CodeBuild::Project', {
      Environment: Match.objectLike({ Image: 'aws/codebuild/standard:8.0' }),
    });
    for (const spec of buildSpecs(template)) {
      expect(spec.phases?.install?.['runtime-versions']).toEqual({ nodejs: '26' });
    }
  });

  // The artifacts bucket is ours, not CDK Pipelines' generated one, so the
  // whole stack can be torn down. That also makes its security settings ours.
  describe('artifacts bucket', () => {
    let bucketId: string;
    beforeAll(() => {
      const ids = Object.keys(template.findResources('AWS::S3::Bucket'));
      if (ids.length !== 1 || !ids[0]) throw new Error('expected exactly one bucket');
      bucketId = ids[0];
    });

    it('is the one the pipeline stores its artifacts in', () => {
      template.hasResourceProperties('AWS::CodePipeline::Pipeline', {
        ArtifactStore: Match.objectLike({ Type: 'S3', Location: { Ref: bucketId } }),
      });
    });

    it('is emptied and deleted with the stack, and expires old artifacts', () => {
      template.hasResource('AWS::S3::Bucket', {
        DeletionPolicy: 'Delete',
        UpdateReplacePolicy: 'Delete',
        Properties: Match.objectLike({
          LifecycleConfiguration: { Rules: [{ ExpirationInDays: 30, Status: 'Enabled' }] },
        }),
      });
      // CloudFormation can't delete a non-empty bucket; this custom resource
      // empties it first.
      template.hasResourceProperties('Custom::S3AutoDeleteObjects', {
        BucketName: { Ref: bucketId },
      });
    });

    it('keeps the generated bucket\'s security settings', () => {
      template.hasResourceProperties('AWS::S3::Bucket', {
        BucketEncryption: {
          ServerSideEncryptionConfiguration: [
            { ServerSideEncryptionByDefault: { SSEAlgorithm: 'aws:kms' } },
          ],
        },
        PublicAccessBlockConfiguration: {
          BlockPublicAcls: true,
          BlockPublicPolicy: true,
          IgnorePublicAcls: true,
          RestrictPublicBuckets: true,
        },
      });
      template.hasResourceProperties('AWS::S3::BucketPolicy', {
        Bucket: { Ref: bucketId },
        PolicyDocument: {
          Statement: Match.arrayWith([
            Match.objectLike({
              Effect: 'Deny',
              Action: 's3:*',
              Condition: { Bool: { 'aws:SecureTransport': 'false' } },
            }),
          ]),
        },
      });
    });
  });

  it('runs npm ci, then the full local check, in synth', () => {
    const synth = buildSpecs(template).find((s) =>
      s.phases?.build?.commands?.includes('npm run check'),
    );

    expect(synth?.phases?.install?.commands).toContain('npm ci');
  });
});
