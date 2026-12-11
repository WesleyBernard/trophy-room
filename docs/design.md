# Trophy Room: design

## Overview

Users sign up with Cognito, then link their platform accounts. A scheduled planner finds accounts that are due for a sync and queues work per platform. Each platform has its own worker Lambda, which pulls achievements while staying inside that platform's rate limits and writes them to DynamoDB. A DynamoDB Streams aggregator keeps the profile totals current and publishes unlock events, which drive features like Discord alerts and profile-card refreshes.

## Platforms

| Platform | Access | Notes |
|---|---|---|
| Steam | Official Web API (needs a key) | About 100,000 calls/day per key, under the Steam Web API Terms. The user's "Game details" privacy setting must be public. Login uses OpenID 2.0. |
| RetroAchievements | Official public API (needs a key) | Rate limited. Official JS library: `@retroachievements/api`. |
| Xbox | OpenXBL (third party) | Each user authorizes their own account. Store their tokens encrypted with KMS. |
| PlayStation | Not supported | No public API. |

Useful Steam endpoints:
- `GetOwnedGames` and `GetRecentlyPlayedGames` (IPlayerService)
- `GetPlayerAchievements` and `GetSchemaForGame` (ISteamUserStats)
- `GetGlobalAchievementPercentagesForApp`

Check each one against the current Steamworks docs before building.

## Architecture

```
Link account ─▶ API GW ─▶ Lambda (Steam OpenID verify / OpenXBL OAuth)
                                   │
EventBridge Scheduler ─▶ Planner Lambda ─▶ finds stale accounts in DynamoDB
                                   │
              ┌────────────────────┼────────────────────┐
         SQS: steam-sync      SQS: ra-sync         SQS: xbox-sync
              │ (max concurrency 2)  │ (1)               │ (2)
         Steam worker λ       RA worker λ          Xbox worker λ
              └──────────────▶ DynamoDB ◀───────────────┘
                                   │ Streams
                     Stats aggregator λ ─▶ EventBridge "AchievementUnlocked"
                                                   ├─▶ Discord webhook (rare unlocks)
                                                   └─▶ Card version bump
CloudFront (OAC) ─▶ Lambda function URL ─▶ renders profile card PNG
```

### 1. Account linking

- Cognito doesn't support OpenID 2.0, which Steam uses. So users sign up with Cognito first, then run a "Link Steam" flow:
  1. Redirect the user to Steam's OpenID login.
  2. A Lambda verifies the response directly with Steam (`check_authentication`).
  3. The verified SteamID is saved under the Cognito user.
- Xbox linking uses OAuth through OpenXBL. Each user's token is encrypted with KMS before it's stored.
- The shared Steam and RetroAchievements API keys live in Secrets Manager.

### 2. Sync pipeline and rate limits

- **One queue per platform,** so one platform's outage or throttling never holds up the others.
- **Use SQS event-source maximum concurrency to cap throughput.** Reserved concurrency would cause Lambda throttling and send messages back to the queue repeatedly.
- **On a 429:**
  - return the item in `batchItemFailures` (partial batch response)
  - call `ChangeMessageVisibility` with an increasing delay (exponential backoff)
  - after `maxReceiveCount`, the message goes to the DLQ, which you redrive later
- **Circuit breaker:** a CloudWatch alarm on the 429 rate triggers a Lambda that disables that platform's event source mapping. A one-time EventBridge Scheduler schedule turns it back on after a cooldown.
- **Quota monitoring:** count calls per platform with Powertools EMF metrics, and alarm at 80% of the daily quota.

### 3. Saving quota

- Do incremental syncs. Check `GetRecentlyPlayedGames` and the last-played times first, and only fetch achievements for games played since the last sync.
- Global rarity is the same for every user. Cache it per game in DynamoDB with a daily TTL, and use one call per game, not one per user.

### 4. Data model (single table)

| PK | SK | Holds |
|---|---|---|
| `USER#<id>` | `PROFILE` | Totals, rarity score, card version |
| `USER#<id>` | `LINK#steam` | SteamID, last sync time |
| `USER#<id>` | `GAME#steam#<appid>` | Completion %, unlocked count, last played |
| `USER#<id>` | `ACH#steam#<appid>#<apiname>` | Unlock time |
| `GAME#steam#<appid>` | `META` | Name, icon, total achievement count |
| `GAME#steam#<appid>` | `ACH#<apiname>` | Name, description, global unlock % (with TTL) |

Indexes:
- **GSI1** (`USER#<id>`, `unlockTime`) for the recent-unlocks feed.
- **Sparse GSI** that only holds unlocks under 1% global rarity, for the rarest-unlocks showcase.

Streams feed an aggregator that keeps the `PROFILE` item current, so the profile page is a single `GetItem`.

### 5. Scoring and extras

- **Cross-platform score weighted by rarity.** Rarer achievements earn more points. Pick the exact formula during Milestone 2.
- **Rare-unlock alerts:** unlocks under 1% post to a Discord channel through a webhook.
- **Later:** 100% completion badges, a yearly "Wrapped" recap (a Step Functions batch job), and "you vs. a friend" on shared games.

### 6. Profile cards

- `GET /card/<user>/v<version>.png` goes through CloudFront, with Origin Access Control in front of a Lambda function URL that renders an SVG to PNG (Satori or resvg).
- Put the version number in the URL, not cache invalidation. A sync bumps the version on `PROFILE`, and old cards simply expire from the cache.

## CI/CD

```
GitHub ──(CodeConnections)──▶ CodePipeline (CDK Pipelines, self-mutating)
  ├─ CodeBuild: lint, unit tests (recorded fixtures), cdk synth, cdk-nag, test reports
  ├─ Deploy → dev
  ├─ CodeBuild: integration tests + contract tests against live APIs (low volume)
  ├─ Manual approval
  └─ Deploy → prod
       └─ CodeDeploy canary (10% / 5 min) on worker + card renderer + API Lambdas
            ├─ PreTraffic hook: smoke test
            └─ Alarms (5xx, DLQ depth, error rate) → automatic rollback
```

- Keep each platform adapter in its own stack so adapters deploy independently.
- Contract tests compare live API responses with the recorded fixtures and alert if the format changed upstream.

## Build order

### Milestone 1: Steam MVP
- [ ] Scaffold the CDK app, the repo layout and the pipeline skeleton (deploy an empty stack through the pipeline first)
- [ ] Cognito user pool and HTTP API with the JWT authorizer
- [ ] Steam OpenID link flow, storing the SteamID on the user
- [ ] DynamoDB table, GSIs and Streams
- [ ] Planner, steam-sync queue, DLQ and Steam worker (incremental sync, 429 handling)
- [ ] Profile API and a minimal profile page

### Milestone 2: Rarity
- [ ] Global rarity cache with TTL
- [ ] Stats aggregator on Streams, and the rarity score
- [ ] Rarest-unlocks showcase (sparse GSI)

### Milestone 3: RetroAchievements
- [ ] RetroAchievements adapter, queue and worker
- [ ] Circuit breaker and quota alarms for every platform

### Milestone 4: Sharing
- [ ] Profile card renderer behind CloudFront
- [ ] `AchievementUnlocked` events and Discord rare-unlock webhook

### Milestone 5: Xbox and extras
- [ ] OpenXBL OAuth linking and adapter
- [ ] Yearly "Wrapped" recap
