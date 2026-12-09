---
title: 2. Scores in a sorted set
sidebar:
  order: 820
---

## Outcome

You can write many scores with one ZADD, read scores and counts, and say why the game writes once per tick, not once per player.

**Time:** 9 minutes

## Real-life use case

Ten times a second, a few hundred settlements grow. One command per player would be thousands of round trips per second; one `ZADD` with every changed member is one round trip per tick, whatever the number of players.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/scores-in-a-sorted-set" title="Each tick, one ZADD writes every population that changed; ZSCORE, ZMSCORE and ZCOUNT read them" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/scores-in-a-sorted-set">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    tick["Tick<br/>every 100 ms"]
    batch["Batch<br/>ZADD, ZADD GT, EXPIRE"]
    board[("game:{h1}:board<br/>this game")]
    tick -->|"~200 grew"| batch
    batch -->|"1 round trip"| board
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/scores-in-a-sorted-set-sequence" title="The same 200 updates, one by one and batched" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/scores-in-a-sorted-set-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant game as Game server
    participant valkey as Valkey Bundle
    Note over game,valkey: One command per player: 200 round trips
    game->>valkey: ZADD board 41.99… bot:0001
    valkey-->>game: 0
    game->>valkey: ZADD board 57.99… bot:0002
    valkey-->>game: 0
    game->>valkey: … 198 more
    valkey-->>game: …
    Note over game,valkey: Batched: 1 round trip
    game->>valkey: ZADD board 41.99… bot:0001 57.99… bot:0002 …
    valkey-->>game: 0
```

</details>

## Do it

1. Keep the game running from lesson 1. `Board.push` in `harvest/board.py` sends one batch per tick:

```python
async def push(self, scores: dict[str, float], today: date) -> None:
    flat = [part for member, score in scores.items() for part in (repr(score), member)]
    batch = Batch(is_atomic=False)                                 # a pipeline: one round trip
    batch.custom_command(["ZADD", BOARD, *flat])                    # this game
    batch.custom_command(["ZADD", day_board(today), "GT", *flat])  # today's best (lesson 4)
    batch.custom_command(["EXPIRE", day_board(today), str(DAY_TTL), "NX"])
    await self.client.exec(batch, raise_on_error=True)
```

| Method | Commands |
| --- | --- |
| `push(scores, today)` | `ZADD` on this game's board and today's, `EXPIRE … NX` |
| `register(players, today)` | `HSET` a hash per player, `PFADD` to today's unique players |
| `top(count)` | `ZRANGE … 0 9 REV WITHSCORES` (lesson 3) |
| `around(member)` | `ZREVRANK`, then `ZRANGE` around the rank (lesson 3) |
| `week(today)` | `ZUNIONSTORE … AGGREGATE MAX` (lesson 4) |
| `publish(event)` | `PUBLISH game:{h1}:events` (lesson 6) |

<!-- source: workshops/harvest-game/harvest/board.py -->

<details class="vk-expand"><summary>Complete file: harvest/board.py (shipped, read only)</summary>

```python showLineNumbers
"""The leaderboard in Valkey: sorted sets for the boards, hashes for players, HyperLogLog for unique players.

Every command is written out with custom_command, so the code shows exactly what
the lessons send from Valkey Admin.
"""

from __future__ import annotations

import json
import math
import os
from datetime import date, timedelta
from typing import Any

from dotenv import load_dotenv
from glide import Batch, GlideClient, GlideClientConfiguration, NodeAddress, ServerCredentials

GAME = os.environ.get("HARVEST_GAME", "h1")
PREFIX = f"game:{{{GAME}}}"  # the hash tag keeps every key of one game in one cluster slot
BOARD = f"{PREFIX}:board"  # this game: the server deletes it when it starts a new one
EVENTS = f"{PREFIX}:events"  # Pub/Sub channel: the top 10, once a second
DAY_TTL = 8 * 24 * 3600  # a daily board lives 8 days, long enough for a seven-day union
TIE_SCALE = 1e7  # world seconds; the tie-break fraction stays below 1 for 115 days

def day_board(day: date) -> str:
    return f"{PREFIX}:board:{day.isoformat()}"

def week_board(day: date) -> str:
    """The seven days that end on `day`."""
    return f"{PREFIX}:week:{day.isoformat()}"

def player_key(player_id: str) -> str:
    return f"{PREFIX}:player:{player_id}"

def players_today(day: date) -> str:
    return f"{PREFIX}:players:{day.isoformat()}"

def encode(population: int, reached_at: float) -> float:
    """Score = population + a fraction that is larger for whoever reached it first.

    At equal population, the settlement that got there earlier ranks higher. The
    fraction is below 1, so the integer part is always the population.
    """
    return population + (1 - reached_at / TIE_SCALE)

def decode(score: float) -> int:
    return math.floor(score)

async def connect(*, subscribe: bool = False) -> GlideClient:
    """A GLIDE client from .env (VALKEY_HOST, VALKEY_PORT, VALKEY_PASSWORD); optionally subscribed to EVENTS."""
    load_dotenv(os.environ.get("WORKSHOP_ENV_FILE", ".env"), override=False)
    password = os.environ.get("VALKEY_PASSWORD")
    config = GlideClientConfiguration(
        [NodeAddress(os.environ.get("VALKEY_HOST", "127.0.0.1"), int(os.environ.get("VALKEY_PORT", "16379")))],
        credentials=ServerCredentials(password=password, username=os.environ.get("VALKEY_USERNAME", "default"))
        if password else None,
        request_timeout=2000,
        client_name="harvest-subscriber" if subscribe else "harvest",
        pubsub_subscriptions=GlideClientConfiguration.PubSubSubscriptions(
            channels_and_patterns={GlideClientConfiguration.PubSubChannelModes.Exact: {EVENTS}}, callback=None, context=None)
        if subscribe else None,
    )
    return await GlideClient.create(config)

def _text(value: Any) -> str:
    return value.decode() if isinstance(value, bytes) else str(value)

def _pairs(reply: list) -> list[tuple[str, float]]:
    """[(member, score)] from a ZRANGE … WITHSCORES reply, in rank order.

    GLIDE returns RESP3 replies to custom commands as a dict {member: score}, in order.
    """
    if isinstance(reply, dict):
        return [(_text(member), float(score)) for member, score in reply.items()]
    if reply and isinstance(reply[0], list):
        return [(_text(member), float(score)) for member, score in reply]
    return [(_text(reply[i]), float(reply[i + 1])) for i in range(0, len(reply), 2)]

class Board:
    def __init__(self, client: GlideClient) -> None:
        self.client = client

    async def register(self, players: list[tuple[str, str, str]], today: date) -> None:
        """HSET each player's hash and PFADD it to today's unique players, in one round trip."""
        batch = Batch(is_atomic=False)
        for player_id, name, strategy in players:
            batch.custom_command(["HSET", player_key(player_id), "name", name, "strategy", strategy])
        batch.custom_command(["PFADD", players_today(today), *(player_id for player_id, _, _ in players)])
        batch.custom_command(["EXPIRE", players_today(today), str(DAY_TTL)])
        await self.client.exec(batch, raise_on_error=True)

    async def push(self, scores: dict[str, float], today: date) -> None:
        """One ZADD per board for every settlement that grew this tick: one round trip, not one per player."""
        if not scores:
            return
        flat = [part for member, score in scores.items() for part in (repr(score), member)]
        batch = Batch(is_atomic=False)
        batch.custom_command(["ZADD", BOARD, *flat])
        batch.custom_command(["ZADD", day_board(today), "GT", *flat])  # the day keeps each player's best, across games
        batch.custom_command(["EXPIRE", day_board(today), str(DAY_TTL), "NX"])  # set the TTL once, on the first write of the day
        await self.client.exec(batch, raise_on_error=True)

    async def new_game(self) -> None:
        await self.client.custom_command(["DEL", BOARD])

    async def top(self, count: int = 10, key: str = BOARD) -> list[tuple[str, int]]:
        reply = await self.client.custom_command(["ZRANGE", key, "0", str(count - 1), "REV", "WITHSCORES"])
        return [(member, decode(score)) for member, score in _pairs(reply)]

    async def around(self, member: str, span: int = 2, key: str = BOARD) -> tuple[int | None, list[tuple[int, str, int]]]:
        """The member's rank (1 = first) and the players just above and below it."""
        rank = await self.client.custom_command(["ZREVRANK", key, member])
        if rank is None:
            return None, []
        start = max(0, int(rank) - span)
        reply = await self.client.custom_command(["ZRANGE", key, str(start), str(int(rank) + span), "REV", "WITHSCORES"])
        return int(rank) + 1, [(start + i + 1, m, decode(s)) for i, (m, s) in enumerate(_pairs(reply))]

    async def week(self, today: date) -> str:
        """Union of the last 7 daily boards, each player's best day (AGGREGATE MAX), cached for a minute."""
        days = [day_board(today - timedelta(days=offset)) for offset in range(7)]
        destination = week_board(today)
        await self.client.custom_command(["ZUNIONSTORE", destination, str(len(days)), *days, "AGGREGATE", "MAX"])
        await self.client.custom_command(["EXPIRE", destination, "60"])
        return destination

    async def stats(self, today: date) -> dict[str, int]:
        batch = Batch(is_atomic=False)
        batch.custom_command(["ZCARD", BOARD])
        batch.custom_command(["PFCOUNT", players_today(today)])
        on_board, unique = await self.client.exec(batch, raise_on_error=True)
        return {"on_board": int(on_board), "unique_today": int(unique)}

    async def publish(self, event: dict) -> None:
        await self.client.custom_command(["PUBLISH", EVENTS, json.dumps(event, separators=(",", ":"))])
```

</details>

2. Open a console on the Workshop connection. Practise on a key of your own first:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

This is the Valkey Bundle (`127.0.0.1:16379` on the instance, 6379 inside its container), with the JSON and Search modules. Paste one command at a time at the prompt, in a terminal of its own.

</div>

</div>

```bash
ZADD game:{h1}:practice 40 bot:0001 55 bot:0002 30 human:you
```

![What ZADD does: Three members in one command](/static/diagrams/lessons/07-leaderboards/scores-in-a-sorted-set-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/01.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/01.mp4)

</details>

```bash
ZADD game:{h1}:practice 42 bot:0001 35 human:you
```

![What ZADD does: Existing members get the new score; 0 means none was new](/static/diagrams/lessons/07-leaderboards/scores-in-a-sorted-set-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/02.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/02.mp4)

</details>

`ZADD` returns the number of members it added, not updated; Valkey Admin shows `0` as an empty response.

```bash
ZINCRBY game:{h1}:practice 3 human:you
```

![What ZINCRBY does: Add to a score in place: you gathered a stone](/static/diagrams/lessons/07-leaderboards/scores-in-a-sorted-set-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"38"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/03.mp4" aria-label="Valkey Admin sending ZINCRBY and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZINCRBY in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/03.mp4)

</details>

3. Now read the live board:

```bash
ZMSCORE game:{h1}:board bot:0001 bot:0002 human:you
```

![What ZMSCORE does: Several scores in one command](/static/diagrams/lessons/07-leaderboards/scores-in-a-sorted-set-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "24.99999781"
2) "102.99999785"
3) "72.99999783"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/04.mp4" aria-label="Valkey Admin sending ZMSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZMSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/04.mp4)

</details>

Your numbers differ and grow while you read them.

```bash
ZCOUNT game:{h1}:board 100 +inf
```

![What ZCOUNT does: How many settlements have a population of 100 or more](/static/diagrams/lessons/07-leaderboards/scores-in-a-sorted-set-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 90
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/05.mp4" aria-label="Valkey Admin sending ZCOUNT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCOUNT in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/05.mp4)

</details>

## Check

Your practice score is 38:

```bash
ZSCORE game:{h1}:practice human:you
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"38"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/06.mp4" aria-label="Valkey Admin sending ZSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scores-in-a-sorted-set/06.mp4)

</details>

## Why it works

`ZADD` takes any number of score-member pairs, so the cost of a tick is one network round trip plus O(log N) per member inside Valkey. The game computes populations itself and writes them with `ZADD`; `ZINCRBY` is the choice when many writers add to the same score and none of them knows the total. The server's `Batch(is_atomic=False)` is a pipeline: it sends the three commands together without a transaction, because each is correct on its own.

## Next

[3. Top 10 and the players around you](../3-top-10-and-around-me/)
