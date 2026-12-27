import { Match, Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../lib/app';
import { project } from '../lib/config';
import { GitHubConnectionStack } from '../lib/stacks/github-connection-stack';
import { createTestApp } from './helpers';

function buildConnectionStack(): GitHubConnectionStack {
  return buildApp(createTestApp()).githubConnection;
}

describe('GitHubConnectionStack', () => {
  it('creates exactly one GitHub connection', () => {
    const template = Template.fromStack(buildConnectionStack());

    template.resourceCountIs('AWS::CodeConnections::Connection', 1);
    template.hasResourceProperties('AWS::CodeConnections::Connection', {
      ConnectionName: `${project.id}-github`,
      ProviderType: 'GitHub',
    });
  });

  it('outputs the connection ARN', () => {
    const template = Template.fromStack(buildConnectionStack());

    template.hasOutput('ConnectionArn', {
      Value: { 'Fn::GetAtt': [Match.anyValue(), 'ConnectionArn'] },
    });
  });

  it('is a protected, account-level stack', () => {
    const stack = buildConnectionStack();

    expect(stack.stackName).toBe(`${project.stackPrefix}-GitHubConnection`);
    expect(stack.terminationProtection).toBe(true);
    // Belongs to the account, not to dev or prod: no stage tag.
    expect(stack.tags.tagValues()).toEqual({ project: project.id });
  });
});
