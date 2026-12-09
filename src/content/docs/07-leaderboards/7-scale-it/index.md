---
title: 7. Scale it to 100,000 players
sidebar:
  order: 870
---

## Outcome

You can measure the board's operations at 1,000 and 100,000 players, see that they stay below a millisecond, and remove the game's keys.

**Time:** 8 minutes

## Real-life use case

Before launch, a team checks that the board will not be the bottleneck when the game succeeds: the same commands with a hundred times the players, measured from the application.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/scale-it" title="bench_board.py fills a board with 100,000 players and times ZADD, ZRANGE, ZREVRANK and ZCARD" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/scale-it">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    bench["bench_board.py<br/>p50 and p99"]
    board[("game:{bench}:board<br/>100,000 players")]
    out[["Latencies<br/>milliseconds"]]
    bench -->|"500 × each"| board
    board -->|"timed"| out
```

</details>

## Do it

1. `bench_board.py` fills `game:{bench}:board` (a key of its own, so the game is not affected), times each operation as the game sends it, one round trip each, and deletes the key. Stop the game first with **Ctrl+C** in terminal 1, so the two do not compete for the CPU.

<!-- source: workshops/harvest-game/bench_board.py -->

<details class="vk-expand"><summary>Complete file: bench_board.py (shipped, read only)</summary>

```python showLineNumbers
"""Time the board's operations at a size you choose, on a key of its own.

    uv run python bench_board.py --players 100000

It fills game:{bench}:board, then times each operation the game runs (as the
game runs them, one round trip each) and deletes the key.
"""

import argparse
import asyncio
import random
import time

from glide import Batch
from rich.console import Console
from rich.table import Table

from harvest.board import connect

KEY = "game:{bench}:board"

def percentile(samples: list[float], fraction: float) -> float:
    ordered = sorted(samples)
    return ordered[min(len(ordered) - 1, int(fraction * len(ordered)))]

async def main(players: int, changed: int, runs: int) -> None:
    client, rng = await connect(), random.Random(1)
    await client.custom_command(["DEL", KEY])
    for start in range(0, players, 10_000):  # fill in chunks of 10,000 members
        members = [p for n in range(start, min(players, start + 10_000)) for p in (str(rng.uniform(10, 5000)), f"bot:{n:06d}")]
        await client.custom_command(["ZADD", KEY, *members])

    async def tick() -> None:  # one ZADD with the players that grew this tick
        batch = Batch(is_atomic=False)
        members = [p for _ in range(changed) for p in (str(rng.uniform(10, 5000)), f"bot:{rng.randrange(players):06d}")]
        batch.custom_command(["ZADD", KEY, *members])
        await client.exec(batch, raise_on_error=True)

    me = f"bot:{players // 2:06d}"
    operations = {
        f"ZADD of {changed:,} players (a tick)": tick,
        "ZRANGE top 10 REV WITHSCORES": lambda: client.custom_command(["ZRANGE", KEY, "0", "9", "REV", "WITHSCORES"]),
        "ZREVRANK of one player": lambda: client.custom_command(["ZREVRANK", KEY, me]),
        "ZRANGE 5 around a rank REV": lambda: client.custom_command(
            ["ZRANGE", KEY, str(players // 2 - 2), str(players // 2 + 2), "REV", "WITHSCORES"]),
        "ZCARD": lambda: client.custom_command(["ZCARD", KEY]),
    }
    table = Table(title=f"{await client.custom_command(['ZCARD', KEY]):,} players, {runs:,} runs each")
    for column in ("operation", "p50 ms", "p99 ms"):
        table.add_column(column, justify="left" if column == "operation" else "right")
    for name, operation in operations.items():
        samples = []
        for _ in range(runs):
            started = time.perf_counter()
            await operation()
            samples.append((time.perf_counter() - started) * 1000)
        table.add_row(name, f"{percentile(samples, 0.5):.3f}", f"{percentile(samples, 0.99):.3f}")
    Console().print(table)
    await client.custom_command(["DEL", KEY])
    await client.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--players", type=int, default=100_000)
    parser.add_argument("--changed", type=int, default=1_000)
    parser.add_argument("--runs", type=int, default=500)
    args = parser.parse_args()
    asyncio.run(main(args.players, args.changed, args.runs))
```

</details>

```bash
uv run python bench_board.py --players 1000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
1,000 players, 500 runs each            
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ operation                      ┃ p50 ms ┃ p99 ms ┃
┡━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│ ZADD of 1,000 players (a tick) │  2.345 │  7.501 │
│ ZRANGE top 10 REV WITHSCORES   │  0.080 │  0.092 │
│ ZREVRANK of one player         │  0.090 │  0.106 │
│ ZRANGE 5 around a rank REV     │  0.102 │  0.117 │
│ ZCARD                          │  0.092 │  0.105 │
└────────────────────────────────┴────────┴────────┘
```

</details>

```bash
uv run python bench_board.py --players 100000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
100,000 players, 500 runs each           
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━┓
┃ operation                      ┃ p50 ms ┃ p99 ms ┃
┡━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━┩
│ ZADD of 1,000 players (a tick) │  3.303 │  8.743 │
│ ZRANGE top 10 REV WITHSCORES   │  0.099 │  0.144 │
│ ZREVRANK of one player         │  0.082 │  0.097 │
│ ZRANGE 5 around a rank REV     │  0.091 │  0.106 │
│ ZCARD                          │  0.076 │  0.092 │
└────────────────────────────────┴────────┴────────┘
```

</details>

Your numbers differ; compare the two tables. The reads stay near 0.1 ms at both sizes: most of that is the round trip, not the work in Valkey. The tick's `ZADD` of 1,000 members costs a few milliseconds, well inside the 100 ms between ticks.

2. Clean up: delete every key of the game (this game, the daily and seven-day boards, the players' hashes, the practice keys and the unique-player counters):

3. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scale-it.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/scale-it.mp4). Recorded with rrweb on the workshop instance.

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
EVAL "local n, c = 0, '0' repeat local r = server.call('SCAN', c, 'MATCH', ARGV[1], 'COUNT', 1000) c = r[1] for _, k in ipairs(r[2]) do server.call('UNLINK', k) n = n + 1 end until c == '0' return n" 0 game:{h1}:*
```

![What EVAL does: Every game:{h1} key is deleted](/static/diagrams/lessons/07-leaderboards/scale-it-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1013
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scale-it/01.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scale-it/01.mp4)

</details>

Valkey Admin asks you to confirm `EVAL`; type the first two words to run it.

## Check

No game key is left:

```bash
SCAN 0 MATCH game:{h1}:* COUNT 10000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) (empty array)
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/scale-it/02.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/scale-it/02.mp4)

</details>

## Why it works

Each skip-list level halves the distance to a member, so a rank or a range among 100,000 members takes about 17 steps, against 10 for 1,000; the network round trip dominates both. A write of many members costs O(M log N) and one round trip, which is why the game batches. For the full method (your own command mix, valkey-benchmark, percentiles) see [Performance testing](../../18-performance-testing/).

## Next

You have finished the leaderboards module. Pick another module from the workshop home page.
