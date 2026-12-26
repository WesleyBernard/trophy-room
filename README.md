# Trophy Room

A cross-platform achievement tracker on AWS serverless. Link your gaming accounts, and Trophy Room will sync your achievements, score them by rarity and show them on one profile. Steam comes first, then RetroAchievements and Xbox.

**Status: early.** The infrastructure scaffold and CI/CD pipeline are running. The app's features aren't built yet; see the [build order](docs/design.md#build-order).

## How a change ships

```
push to main ─▶ build & checks ─▶ pipeline updates itself ─▶ Dev ─▶ manual approval ─▶ Prod
```

- **One gate everywhere.** The pipeline runs `npm run check`, the same command you run locally: typecheck, lint, tests and synth.
- **Security checks fail the build.** cdk-nag runs on every synth. Each exception is recorded next to its resource, with a reason.
- **Dev and Prod come from the same build.** They're separate CDK stages in one AWS account.
- **Everything can be deleted.** A test fails if any resource would outlive its stack.

Built with AWS CDK (TypeScript), CDK Pipelines, Vitest and ESLint.

## Working on it

Needs Node 26.

```sh
npm ci
npm test
```

`npm run check` runs everything the pipeline does. It includes synth, which needs AWS credentials to know which account to target.

## Deploying your own copy

You need an AWS account, the AWS CLI signed in to it, and a fork of this repo. Everything deploys to `us-east-1`.

1. Point `sourceRepo` in `infra/lib/config.ts` at your fork, and push that change.
2. Bootstrap CDK, once per account and region:

   ```sh
   npm run cdk -w infra -- bootstrap
   ```

3. Create the GitHub connection:

   ```sh
   npm run cdk -w infra -- deploy GitHubConnection
   ```

4. Install [AWS Connector for GitHub](https://github.com/apps/aws-connector-for-github) on your fork only. **Don't skip this:** without it, the connection can still show as available and the first run can pass, but later pushes won't start the pipeline.
5. In the AWS console, go to **Developer Tools → Settings → Connections** and complete the pending `trophy-room-github` connection.
6. Deploy the pipeline. This is the last deploy you do by hand:

   ```sh
   npm run cdk -w infra -- deploy Pipeline
   ```

From then on, every push to `main` runs the pipeline. Approve Prod in the CodePipeline console.

## Docs

- [Design](docs/design.md): architecture, data model, rate limits and build order
- [Teardown](docs/teardown.md): how to remove everything from AWS
