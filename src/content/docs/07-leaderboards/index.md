---
title: "Leaderboards: you against 1,000 bots"
sidebar:
  order: 800
---

![Module 07: Leaderboards. You against 1,000 bots in a live game](/static/img/heroes/07-leaderboards.svg)

Harvest is a small browser game made for this workshop: every player is a settlement that gathers food, wood and stone on an open map, and population is the score. There is no combat; settlements that touch just push each other apart. You play against 1,000 bots while the board changes ten times a second. In 7 short lessons (about 1 hour) you read and write that board with Valkey sorted sets: batched updates, the top 10 and the players around you, daily and seven-day boards, fair tie-breaks, live updates with Pub/Sub, and the cost at 100,000 players.

**Level:** 200 · **Before you start:** [Getting started](../00-getting-started/), lessons 4 to 6 (the Valkey Bundle and the Workshop connection); sorted sets are introduced in [Core data structures](../01-data-structures/) · **Servers:** Valkey Bundle (`127.0.0.1:16379`) · **Game:** `~/workshop/workshops/harvest-game`, Python 3.13 with FastAPI and Valkey GLIDE, Phaser 3.90.0 in the browser

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/architecture" title="Browsers play over WebSockets with the game server, which writes the boards to Valkey sorted sets and publishes the top 10 on a channel" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Play against 1,000 bots](1-play/) | Start the Harvest game server, play it in the browser against 1,000 bots, and find the leaderboard it keeps in Valkey | 8 min |
| [2. Scores in a sorted set](2-scores-in-a-sorted-set/) | Write many scores with one ZADD, read scores and counts, and say why the game writes once per tick, not once per player | 9 min |
| [3. Top 10 and the players around you](3-top-10-and-around-me/) | Read the top of the board, a player's rank, and the players just above and below them | 9 min |
| [4. Daily and seven-day boards](4-daily-and-weekly-boards/) | Keep one board per day that expires on its own, keep each player's best with ZADD GT, and build a board of the last seven days with ZUNIONSTORE | 10 min |
| [5. Ties and fairness](5-ties-and-fairness/) | See how a sorted set orders equal scores, and encode a tie-break in the score so that whoever got there first ranks higher | 8 min |
| [6. Live updates with Pub/Sub](6-live-updates/) | Say why the game publishes the board instead of letting every browser poll it, and watch the messages arrive | 9 min |
| [7. Scale it to 100,000 players](7-scale-it/) | Measure the board's operations at 1,000 and 100,000 players, see that they stay below a millisecond, and remove the game's keys | 8 min |

Every key of the game starts with `game:{h1}:`; the hash tag keeps them in one cluster slot. Lesson 7 deletes them.
