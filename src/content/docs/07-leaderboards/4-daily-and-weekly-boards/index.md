---
title: 4. Daily and seven-day boards
sidebar:
  order: 840
---

## Outcome

You can keep one board per day that expires on its own, keep each player's best with ZADD GT, and build a board of the last seven days with ZUNIONSTORE.

**Time:** 10 minutes

## Real-life use case

Players want "best today" and "best this week" as well as the current game. One sorted set per day, with a TTL, keeps the history bounded; the week is a union of seven days, computed when someone asks.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/daily-and-weekly-boards" title="Each tick writes this game's board and today's with ZADD GT; ZUNIONSTORE combines the last 7 days with AGGREGATE MAX" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/daily-and-weekly-boards">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    game[("This game<br/>deleted at restart")]
    day[("Today<br/>ZADD GT, TTL 8 days")]
    days[("6 earlier days<br/>expiring")]
    week[("Last 7 days<br/>ZUNIONSTORE, MAX")]
    game -->|"same tick"| day
    day -->|"union"| week
    days -->|"union"| week
```

</details>

## Do it

1. `ZADD … GT` updates a member only if the new score is greater, so a restarted game, where everyone starts at 10 again, cannot lower anyone's best of the day. Try it on the practice key from lesson 2:

2. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards.mp4). Recorded with rrweb on the workshop instance.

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
ZADD game:{h1}:practice GT 20 human:you
```

![What ZADD does: 20 is lower than 38: nothing changes](/static/diagrams/lessons/07-leaderboards/daily-and-weekly-boards-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/01.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/01.mp4)

</details>

```bash
ZADD game:{h1}:practice GT 60 human:you
```

![What ZADD does: 60 is higher: the best becomes 60](/static/diagrams/lessons/07-leaderboards/daily-and-weekly-boards-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/02.mp4" aria-label="Valkey Admin sending ZADD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZADD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/02.mp4)

</details>

```bash
ZSCORE game:{h1}:practice human:you
```

![What ZSCORE does: The best score kept](/static/diagrams/lessons/07-leaderboards/daily-and-weekly-boards-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"60"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/03.mp4" aria-label="Valkey Admin sending ZSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/03.mp4)

</details>

3. The game has run today only. `seed_history.py` fills the six days before it, as if the game had run every day: 1,000 bots and **you** with repeatable populations, and the TTL each day's board would have left. Run it in a second terminal (**Terminal** → **New Terminal**):

<!-- source: workshops/harvest-game/seed_history.py -->

<details class="vk-expand"><summary>Complete file: seed_history.py (shipped, read only)</summary>

```python showLineNumbers
"""Fill the daily boards of the six days before today, as if the game had run every day, for the seven-day board.

    uv run python seed_history.py

Each day gets the 1,000 bots and the player "you" with seeded, repeatable
populations, and the TTL that day's board would have left.
"""

import asyncio
import random
from datetime import date, timedelta

from glide import Batch
from rich.console import Console

from harvest.board import DAY_TTL, connect, day_board, encode

async def main() -> None:
    client = await connect()
    today, console = date.today(), Console()
    for offset in range(1, 7):
        day = today - timedelta(days=offset)
        rng = random.Random(day.toordinal())  # the same populations every time for the same day
        members = {f"bot:{n:04d}": encode(rng.randint(10, 400), rng.uniform(0, 3600)) for n in range(1, 1001)}
        members["human:you"] = encode(rng.randint(150, 450), rng.uniform(0, 3600))
        batch = Batch(is_atomic=False)
        batch.custom_command(["ZADD", day_board(day), *(p for m, s in members.items() for p in (repr(s), m))])
        batch.custom_command(["EXPIRE", day_board(day), str(DAY_TTL - offset * 86400)])
        await client.exec(batch, raise_on_error=True)
        console.print(f"{day_board(day)}: {len(members):,} players, you {int(members['human:you']):,}")
    await client.close()

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

```bash
cd ~/workshop/workshops/harvest-game
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

```bash
uv run python seed_history.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
game:{h1}:board:2026-11-29: 1,001 players, you 282
game:{h1}:board:2026-11-28: 1,001 players, you 439
game:{h1}:board:2026-11-27: 1,001 players, you 228
game:{h1}:board:2026-11-26: 1,001 players, you 404
game:{h1}:board:2026-11-25: 1,001 players, you 414
game:{h1}:board:2026-11-24: 1,001 players, you 433
```

</details>

```bash
SCAN 0 MATCH game:{h1}:board:* COUNT 10000
```

![What SCAN does: Seven daily boards: today and the six before](/static/diagrams/lessons/07-leaderboards/daily-and-weekly-boards-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "game:{h1}:board:2026-11-30"
   2) "game:{h1}:board:2026-11-29"
   3) "game:{h1}:board:2026-11-24"
   4) "game:{h1}:board:2026-11-28"
   5) "game:{h1}:board:2026-11-26"
   6) "game:{h1}:board:2026-11-27"
   7) "game:{h1}:board:2026-11-25"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/04.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/04.mp4)

</details>

The dates are today's and the six before it, so yours differ.

4. `Board.week` builds the seven-day board with one command: every player's best day (`AGGREGATE MAX`; the default `SUM` would add the days up), cached for 60 seconds:

```python
days = [day_board(today - timedelta(days=offset)) for offset in range(7)]
await self.client.custom_command(["ZUNIONSTORE", week_board(today), str(len(days)), *days, "AGGREGATE", "MAX"])
await self.client.custom_command(["EXPIRE", week_board(today), "60"])
```

`week_board.py` calls it and prints the top 5 and your best day:

<!-- source: workshops/harvest-game/week_board.py -->

<details class="vk-expand"><summary>Complete file: week_board.py (shipped, read only)</summary>

```python showLineNumbers
"""Build the board of the last seven days from the daily boards, and print its top 5 and your best day.

    uv run python week_board.py [--name you]
"""

import argparse
import asyncio
from datetime import date

from rich.console import Console

from harvest.board import Board, connect, decode

async def main(name: str) -> None:
    board, today, console = Board(await connect()), date.today(), Console()
    key = await board.week(today)  # ZUNIONSTORE … AGGREGATE MAX, then EXPIRE 60
    ttl = await board.client.custom_command(["TTL", key])
    console.print(f"{key}: {await board.client.custom_command(['ZCARD', key]):,} players, TTL {ttl} s")
    for rank, (member, population) in enumerate(await board.top(5, key=key), 1):
        console.print(f"  {rank}. {member:<10} {population:>5,}")
    score = await board.client.custom_command(["ZSCORE", key, f"human:{name}"])
    console.print(f"your best day of the seven: {decode(float(score)):,}" if score else "you have not played in these seven days")
    await board.client.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--name", default="you")
    asyncio.run(main(parser.parse_args().name))
```

</details>

```bash
uv run python week_board.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
game:{h1}:week:2026-11-30: 1,001 players, TTL 60 s
  1. human:you    439
  2. bot:0010     400
  3. bot:0466     400
  4. bot:0527     400
  5. bot:0552     400
your best day of the seven: 439
```

</details>

Your best day comes from the seeded history unless you passed it today. The populations are repeatable, except today's.

## Check

The seven-day board exists for 60 seconds after it is built (run the check within a minute of the script):

```bash
SCAN 0 MATCH game:{h1}:week:* COUNT 10000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "game:{h1}:week:2026-11-30"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/05.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/daily-and-weekly-boards/05.mp4)

</details>

## Why it works

A key per period turns "forget old data" into a TTL: Valkey deletes each daily board 8 days after its first write (`EXPIRE … NX` sets the TTL once), with no cleanup job. `GT` makes the daily board a record of bests, and `ZUNIONSTORE` combines any set of periods at read time, so a month or a season is another union, not another write per tick. Keep the period keys of one game in one slot (`{h1}`), because `ZUNIONSTORE` on a cluster needs all its keys in the same slot.

## Next

[5. Ties and fairness](../5-ties-and-fairness/)
