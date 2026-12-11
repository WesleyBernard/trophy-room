# Future project: anime fantasy draft league

Not for the Trophy Room repo. When this project starts, give it its own repo. The goal is to have it ready for a real draft night before a season starts. Spring anime starts in early April.

## Concept

Fantasy football, but for anime. Friends form a league and snake-draft currently airing shows at the start of each season. Shows earn points every week from AniList data (score, popularity changes) and an in-league "episode of the week" vote. Standings update weekly through the season.

## Architecture highlights

- **Live draft room:**
  - API Gateway WebSocket API
  - The pick timer is a Step Functions task token with a timeout, and a missed pick triggers an auto-draft.
- **Pick ordering:** an SQS FIFO queue with one message group per league, so picks are processed in strict order without locks.
- **Weekly scoring:** EventBridge Scheduler starts a Step Functions **Distributed Map** that scores every league in parallel.
- **Standings:** DynamoDB Streams update a precomputed standings item, so reads stay cheap.
- **Data:** AniList's public GraphQL API. Check its current rate limits and terms before building.
- **Auth:** Cognito, with league invites.

## Open design questions

- The scoring formula. It needs to be fair to sequels vs. new shows, and to shows with different episode counts and cours.
- What happens when a show is delayed or goes on hiatus partway through the season.
- Whether the draft runs on the web, through a Discord bot, or both.

## CI/CD

The same pattern as Trophy Room: CDK Pipelines, CodeBuild with fixture-based tests, CodeDeploy canaries, `cdk-nag`. Add a CodeBuild stage that replays a recorded season of AniList data through the scoring workflow and compares final standings with expected results.
