# Trophy Room

A cross-platform achievement tracker built on AWS serverless. Users link their gaming accounts (Steam first, then RetroAchievements and Xbox). The app syncs their achievements, scores them by rarity, and shows a unified profile: completion stats, a showcase of their rarest unlocks, an activity feed, and shareable profile-card images.

This is a portfolio project. It's meant to show solid AWS serverless design and a real CI/CD setup, not just to work. Choose the well-designed option over the quick hack, and explain trade-offs briefly. The owner is an experienced AWS developer, so skip the basics.

Full design: `docs/design.md`. Read it before starting a new milestone.

## Current milestone

**Milestone 1: Steam MVP.** Check `docs/design.md` → "Build order" for the checklist, and tick items off there as they're finished.

## Decided stack

- **Infrastructure:** AWS CDK v2 in TypeScript, for all infrastructure. No console changes.
- **Lambda:** TypeScript on Node.js with Powertools for AWS Lambda (Logger, Tracer, Metrics, Idempotency, Batch).
- **API:** API Gateway HTTP API with a Cognito user pool JWT authorizer.
- **Data:** a single DynamoDB table with Streams enabled.
- **Async work:** SQS, with one queue per platform, plus a DLQ for each queue.
- **Scheduling:** EventBridge Scheduler.
- **Secrets:** Secrets Manager, read through the Lambda Parameters and Secrets extension.
- **CI/CD:**
  - CDK Pipelines (CodePipeline + CodeBuild)
  - CodeDeploy canary deployments on Lambda aliases, with alarm-based rollback
  - `cdk-nag` in the build

## Open decisions (ask before choosing)

- Test framework (Vitest or Jest)
- Frontend framework and hosting details
- AWS region, and single-account vs. separate dev/prod accounts
- Package manager and monorepo tooling

## Rules

- **No live third-party API calls in unit tests.** Use recorded fixtures in `test/fixtures/`. Live calls only happen in the integration-test stage.
- **No secrets in code, config files or git.** API keys live in Secrets Manager.
- **Respect upstream rate limits.**
  - The Steam Web API allows roughly 100,000 calls/day per key.
  - RetroAchievements is rate limited.
  - Use SQS event-source *maximum concurrency* to cap throughput, not reserved concurrency.
  - On HTTP 429, report the item in `batchItemFailures` and back off with `ChangeMessageVisibility`.
- **Least-privilege IAM.** Each function gets its own role, and `cdk-nag` must pass.
- **Only public profile data.** Users must be able to unlink a platform and delete all of their data.
- **Out of scope:** PlayStation (no public API; the unofficial libraries are a terms-of-service gray area), and any scraping.
- **Check current API docs before writing an adapter.** Platform APIs change. For example, Steam replaced its old store reviews endpoint in 2026.

## Commands

npm workspaces; run from the repo root. Node 26 (`.nvmrc`).

- Install: `npm ci` (or `npm install` when changing dependencies)
- Typecheck: `npm run typecheck`
- Synth all stages: `npm run synth` (runs `tsc` then the CDK app; output in `infra/cdk.out`)
- Any CDK CLI command: `npm run cdk -w infra -- <args>` (e.g. `-- diff`, `-- ls`)
- Test, lint, deploy: not set up yet (Vitest + ESLint + cdk-nag next, then the pipeline)

Layout: `infra/` is the CDK app. `bin/app.ts` is the entry point, `lib/config.ts` holds per-stage config, `lib/trophy-room-stage.ts` is one full copy of the app, `lib/stacks/` holds the stacks. Dev and prod live in the same account and are separated by stage (`TrophyRoom-<stage>-<Stack>` names, `stage` tag).

## Other docs

- `docs/design.md`: architecture, data model, rate-limit strategy, CI/CD, build order
- `docs/future/`: briefs for other planned projects. Not for this repo; each becomes its own repo later.
