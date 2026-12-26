import { Validations } from 'aws-cdk-lib';
import type { IConstruct } from 'constructs';

/**
 * Acknowledges specific cdk-nag IAM5 (wildcard permission) findings on `scope`
 * and everything under it. Each finding is named exactly, e.g.
 * 'Action::s3:List*', so a new wildcard still fails synth.
 *
 * Some findings contain the account ID. Build those from Stack.account, never
 * by pasting synth output: this repo is public.
 */
export function acknowledgeWildcards(
  scope: IConstruct,
  reason: string,
  findings: readonly string[],
): void {
  Validations.of(scope).acknowledge(
    ...findings.map((finding) => ({
      id: `AwsSolutions::AwsSolutions-IAM5[${finding}]`,
      reason,
    })),
  );
}
