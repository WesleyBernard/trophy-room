# Future project: "Split Verdict" (critic vs. player review aggregator)

Not for the Trophy Room repo. When this project starts, give it its own repo and turn this brief into that repo's CLAUDE.md and design doc. It's planned for after Trophy Room and can reuse Trophy Room's Steam client and rate-limiting code.

## Concept

The user searches for a game. Its page shows:
- critic scores and player ratings from each source, side by side
- a divergence meter showing how far apart critics and players are
- an AI summary in four parts: what critics praised, what players love, what players complain about that critics missed, and who the game is for

Extras:
- a "Most divisive games" leaderboard
- review-bomb detection: recent player sentiment compared with the all-time rating, plotted against patch dates

## Data sources (as checked in Dec 2026; check again before building)

| Source | What you get | Notes |
|---|---|---|
| IGDB | Search, metadata, `rating` (users), `aggregated_rating` (critics), mapping to Steam app IDs | Twitch client-credentials token, sent as a Client-ID header plus a bearer token. About 4 requests/sec. Credit IGDB.com. |
| Steam user reviews | Review text, playtime, helpful votes, date/playtime/Steam Deck/hardware filters | Use `IUserReviewsService/GetAppReviews`. The old `store.steampowered.com/appreviews` endpoint stopped working on Oct 22, 2026. |
| OpenCritic | Critic scores and links | No confirmed public API. They offer data exports and ask for credit. Contact them before relying on it. |
| Metacritic | — | No public API. Don't scrape it. |

Critic review text is the hard part. Show critic scores and link to each critic's review, and base the critic side of the AI summary on scores plus any snippets you're licensed to use. Never scrape full critic articles.

## Architecture

```
CloudFront + S3 (frontend)
  ├─ GET /search?q=  ─▶ Lambda ─▶ IGDB (token bucket) ─▶ cache results in DynamoDB
  └─ GET /games/{id} ─▶ Lambda
        ├─ fresh report in DynamoDB? → return it
        └─ none → conditional put "GENERATING" lock → start Step Functions → 202 + jobId
                                                          (client listens via AppSync Events)

Step Functions "BuildReport" (Standard)
  ├─ Parallel: IGDB scores | Steam reviews (helpful + recent, playtime > 2h) → S3 | critic data
  ├─ Stats: divergence score, recent vs all-time trend, sentiment timeline
  ├─ Distributed Map over review chunks → Bedrock (small model): themes + review IDs
  ├─ Reduce → Bedrock (larger model, JSON schema output): final verdict with review citations
  ├─ Guardrails check → save report → publish "ReportReady"
  └─ Catch → mark failed, release lock
```

## What it shows off

- **Map-reduce summarization** with every claim tied back to source review IDs.
- **A conditional-write lock** (`attribute_not_exists`), so 50 people searching at once trigger only one generation run.
- **Async request-reply** (202 + push), because generation takes longer than an API Gateway request can run.
- **Cost control:**
  - cached reports
  - scheduled weekly refreshes for popular games using Bedrock batch inference
  - token-usage metrics

## CI/CD

- CodeBuild unit tests use recorded IGDB and Steam responses.
- A prompt regression stage runs the summarizer on about 10 well-known games and checks for valid JSON, quotes that trace back to real review IDs, and known complaints showing up.
- A CodeDeploy canary rolls back on alarms for report failures or Guardrails blocks.

## Build order

1. IGDB search plus a game page with the score comparison and divergence meter (no AI)
2. Steam review ingestion and the recent vs. all-time trend
3. Bedrock map-reduce summary with review citations
4. Generation lock, async delivery and caching
5. "Most divisive" leaderboard and review-bomb alerts
