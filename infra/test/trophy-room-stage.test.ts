import { describe, expect, it } from 'vitest';
import { buildApp } from '../lib/app';
import { StageName, stages } from '../lib/config';
import { TrophyRoomStage } from '../lib/trophy-room-stage';
import { createTestApp } from './helpers';

/**
 * Builds the full app the way bin/app.ts does and returns one stage, so these
 * tests check the production wiring. A fresh App per test keeps tests
 * independent: no shared construct tree.
 */
function buildStage(stageName: StageName): TrophyRoomStage {
  return buildApp(createTestApp())[stageName];
}

describe.each(['dev', 'prod'] as const)('TrophyRoomStage (%s)', (stageName) => {
  it('names stacks TrophyRoom-<stage>-<Stack>', () => {
    const stage = buildStage(stageName);

    expect(stage.foundation.stackName).toBe(`TrophyRoom-${stageName}-Foundation`);
  });

  it('tags stacks with project and stage', () => {
    const stage = buildStage(stageName);

    expect(stage.foundation.tags.tagValues()).toEqual({
      project: 'trophy-room',
      stage: stageName,
    });
  });

  it('deploys to the configured account and region', () => {
    const stage = buildStage(stageName);

    expect(stage.foundation.account).toBe(stages[stageName].env.account);
    expect(stage.foundation.region).toBe(stages[stageName].env.region);
  });
});
