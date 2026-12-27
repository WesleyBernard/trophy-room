import { describe, expect, it } from 'vitest';
import { buildApp } from '../lib/app';
import { project, StageName, stages } from '../lib/config';
import { AppStage } from '../lib/app-stage';
import { createTestApp } from './helpers';

/**
 * Builds the full app the way bin/app.ts does and returns one stage, so these
 * tests check the production wiring. A fresh App per test keeps tests
 * independent: no shared construct tree.
 */
function buildStage(stageName: StageName): AppStage {
  return buildApp(createTestApp())[stageName];
}

describe.each(['dev', 'prod'] as const)('AppStage (%s)', (stageName) => {
  it('names stacks <prefix>-<stage>-<Stack>', () => {
    const stage = buildStage(stageName);

    expect(stage.foundation.stackName).toBe(`${project.stackPrefix}-${stageName}-Foundation`);
  });

  it('tags stacks with project and stage', () => {
    const stage = buildStage(stageName);

    expect(stage.foundation.tags.tagValues()).toEqual({
      project: project.id,
      stage: stageName,
    });
  });

  it('deploys to the configured account and region', () => {
    const stage = buildStage(stageName);

    expect(stage.foundation.account).toBe(stages[stageName].env.account);
    expect(stage.foundation.region).toBe(stages[stageName].env.region);
  });
});
