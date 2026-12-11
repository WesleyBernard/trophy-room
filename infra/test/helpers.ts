import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { App } from 'aws-cdk-lib';

interface CdkJson {
  context: Record<string, unknown>;
}

const cdkJson = JSON.parse(
  readFileSync(join(__dirname, '..', 'cdk.json'), 'utf8'),
) as CdkJson;

/**
 * An App configured the way `cdk synth` configures it.
 *
 * `new App()` on its own reads nothing from cdk.json, so tests would run
 * with every feature flag at its legacy default and could pass while real
 * synth fails (or the reverse). Loading the same context keeps them honest.
 * analyticsReporting mirrors the CLI default, which adds the CDKMetadata
 * resource to each stack.
 */
export function createTestApp(): App {
  return new App({ context: cdkJson.context, analyticsReporting: true });
}
