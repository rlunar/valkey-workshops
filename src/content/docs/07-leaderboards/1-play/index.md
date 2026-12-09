---
title: 1. Play against 1,000 bots
sidebar:
  order: 810
---

## Outcome

You can start the Harvest game server, play it in the browser against 1,000 bots, and find the leaderboard it keeps in Valkey.

**Time:** 8 minutes

## Real-life use case

A multiplayer game shows every player where they stand, and the standings change many times a second. Harvest is a small, original example: settlements gather food, wood and stone, population is the score, and there is no combat. Its leaderboard is a Valkey sorted set.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/play" title="The browser plays over a WebSocket; the game server runs 1,000 bots and writes every population to a sorted set" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/play">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    you(["Your browser<br/>/proxy/8086/"])
    game["Game server<br/>10 ticks/s, 1,000 bots"]
    board[("game:{h1}:board<br/>sorted set")]
    you -->|"WebSocket"| game
    game -->|"ZADD"| board
```

</details>

## Do it

The game is in `~/workshop/workshops/harvest-game`:

| Part | What it does |
| --- | --- |
| `harvest/world.py` | the simulation: 1,500 resources on a 4,000 × 4,000 map, settlements, three bot strategies (greedy, wanderer, farmer) |
| `harvest/board.py` | the board in Valkey: every command the lessons send, in code |
| `harvest/server.py` | FastAPI: the tick ten times a second, the WebSocket, and the Pub/Sub listener |
| `static/` | the browser client, drawn with Phaser 3.90.0 (MIT) |

The server is authoritative: the browser only sends a direction and draws what it receives. Gathering food adds 1 to your population, wood 2 and stone 3; bigger settlements cover more ground but move slower.

1. Open a terminal (**terminal 1**) and go to the project:

```bash
cd ~/workshop/workshops/harvest-game
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Install the locked dependencies and create the private `.env`, which copies the instance's Valkey password without printing it:

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Resolved 42 packages in 0.63ms
Checked 33 packages in 0.30ms
```

</details>

<!-- source: workshops/harvest-game/setup_env.py -->

<details class="vk-expand"><summary>Complete file: setup_env.py (shipped, read only)</summary>

```python showLineNumbers
"""Create private workshop settings without printing credentials."""

from pathlib import Path
import os
import secrets

from dotenv import dotenv_values, set_key
from rich.console import Console

def provisioned_password(destination: Path) -> str | None:
    explicit = os.environ.get("WORKSHOP_CREDENTIALS_FILE")
    candidates = [Path(explicit).expanduser()] if explicit else []
    parent = destination.resolve().parent
    candidates.extend(folder / ".valkey.env" for folder in (parent, *parent.parents))
    candidates.extend(
        [
            Path.home() / "workshop/.valkey.env",
            Path.home() / "workshop/valkey/.valkey.env",
        ]
    )
    for candidate in dict.fromkeys(candidates):
        if candidate.is_file():
            password = dotenv_values(candidate).get("VALKEY_PASSWORD")
            if password:
                return password
    return None

def main() -> None:
    destination = Path(os.environ.get("WORKSHOP_ENV_FILE", ".env"))
    if not destination.exists():
        destination.write_text(Path(".env.example").read_text())
    destination.chmod(0o600)
    if not dotenv_values(destination).get("VALKEY_PASSWORD"):
        password = (
            os.environ.get("VALKEY_PASSWORD")
            or provisioned_password(destination)
            or secrets.token_urlsafe(32)
        )
        set_key(destination, "VALKEY_PASSWORD", password)
    Console().print(f"[green]Private configuration ready:[/green] {destination}")

if __name__ == "__main__":
    main()
```

</details>

```bash
uv run python setup_env.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Private configuration ready: .env
```

</details>

3. Start the game server. It deletes the board of any previous game, creates the 1,000 bots, and listens on `127.0.0.1:8086`:

```bash
uv run python -m harvest
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Harvest · 1,000 bots · http://127.0.0.1:8086
```

</details>

Leave it running.

4. Play:

Open the game: replace everything after `.cloudfront.net` in your code-server address with `/proxy/8086/`. Keep the name **you** and choose **Play**. Steer with the mouse or the arrow keys.

<img src="/static/img/en/07-leaderboards/harvest.png" alt="Harvest in the browser: your settlement in the centre among 1,000 bots, with your rank and the top 10 read from Valkey" width="800" loading="lazy" decoding="async" />

Play for a minute: the panel on the right shows your population, your rank, the players around you and the top 10, all read from Valkey once a second.

5. Open a console on the Workshop connection and look at the board.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/play.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/play.mp4). Recorded with rrweb on the workshop instance.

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
ZCARD game:{h1}:board
```

![What ZCARD does: 1,001 members: the bots and you](/static/diagrams/lessons/07-leaderboards/play-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1001
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/play/01.mp4" aria-label="Valkey Admin sending ZCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/play/01.mp4)

</details>

```bash
ZRANGE game:{h1}:board 0 2 REV
```

![What ZRANGE does: The three largest populations, highest first](/static/diagrams/lessons/07-leaderboards/play-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "bot:0780"
2) "bot:0177"
3) "bot:0242"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/play/02.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/play/02.mp4)

</details>

The board changes ten times a second, so your top three differ.

```bash
ZSCORE game:{h1}:board human:you
```

![What ZSCORE does: Your score: your population, plus a fraction lesson 5 explains](/static/diagrams/lessons/07-leaderboards/play-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"72.99999783"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/play/03.mp4" aria-label="Valkey Admin sending ZSCORE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZSCORE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/play/03.mp4)

</details>

## Check

The board is a sorted set:

```bash
TYPE game:{h1}:board
```

<details class="vk-expand"><summary>Expected response</summary>

```text
zset
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/play/04.mp4" aria-label="Valkey Admin sending TYPE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TYPE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/play/04.mp4)

</details>

## Why it works

A sorted set keeps its members ordered by score at every write, so reading the top of the board, or any player's rank, never sorts anything: Valkey keeps a skip list next to a hash of the members, and a rank or a range costs O(log N). The game server keeps the world in its own memory and writes only the scores; any number of servers, pages and tools can read the same board. The next lessons send the commands the server sends.

## Next

[2. Scores in a sorted set](../2-scores-in-a-sorted-set/)
