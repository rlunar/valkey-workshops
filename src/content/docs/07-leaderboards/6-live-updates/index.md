---
title: 6. Live updates with Pub/Sub
sidebar:
  order: 860
---

## Outcome

You can say why the game publishes the board instead of letting every browser poll it, and watch the messages arrive.

**Time:** 9 minutes

## Real-life use case

With several game servers behind a load balancer, each one has some of the players connected. If every browser polled the board, the reads would grow with the players; one message per second to every server costs the same for ten players or ten thousand.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/live-updates" title="Once a second, the game server publishes the top 10 to game:{h1}:events; every subscribed server forwards it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/live-updates">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    game["Game server<br/>PUBLISH"]
    ch[("game:{h1}:events<br/>channel")]
    s1["Game servers<br/>SUBSCRIBE"]
    you(["Browsers<br/>WebSocket"])
    game -->|"PUBLISH"| ch
    ch -->|"message"| s1
    s1 -->|"push"| you
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/live-updates-sequence" title="N browsers polling cost N reads a second; publishing costs one" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/live-updates-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant browser as Browsers
    participant game as Game server
    participant valkey as Valkey Bundle
    Note over browser,valkey: Polling: N reads a second
    Note left of browser: t = 0
    browser->>valkey: ZRANGE board 0 9 REV (every browser)
    valkey-->>browser: top 10
    Note left of browser: t = 1 s
    browser->>valkey: ZRANGE board 0 9 REV (again)
    valkey-->>browser: top 10
    Note over browser,valkey: Publishing: 1 message a second
    Note left of browser: t = 0
    game->>valkey: PUBLISH game:{h1}:events {top, counters}
    valkey-->>game: subscribers
    valkey->>game: message (to every subscriber)
    game->>browser: WebSocket push
```

</details>

## Do it

1. `Game.run` in `harvest/server.py` publishes once a second, and `Game.listen` keeps the latest message for the WebSockets:

```python
if ticks % 10 == 0:   # once a second
    await self.board.publish({"top": await self.board.top(10), **await self.board.stats(date.today()), ...})

async def listen(self) -> None:   # a second GLIDE client, subscribed to game:{h1}:events
    while True:
        message = await self.subscriber.get_pubsub_message()
        self.latest_event = json.loads(message.message)
```

<!-- source: workshops/harvest-game/harvest/server.py -->

<details class="vk-expand"><summary>Complete file: harvest/server.py (shipped, read only)</summary>

```python showLineNumbers
"""The Harvest game server: an authoritative tick ten times a second, bots, WebSockets, and the board in Valkey."""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import re
import time
from datetime import date
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .board import Board, connect, encode
from .world import World

LOGGER = logging.getLogger("harvest")
STATIC = Path(__file__).resolve().parent.parent / "static"
TICK = 0.1  # seconds
NAME = re.compile(r"^[A-Za-z0-9_-]{1,16}$")

class Game:
    """The world, its Valkey board, and the WebSocket clients watching it."""

    def __init__(self, bots: int) -> None:
        self.world = World()
        self.world.add_bots(bots)
        self.board: Board | None = None
        self.subscriber = None
        self.latest_event: dict = {}
        self.tick_ms = 0.0
        self.push_ms = 0.0

    async def start(self) -> None:
        self.board = Board(await connect())
        self.subscriber = await connect(subscribe=True)
        await self.board.new_game()
        bots = [(s.id, s.name, s.strategy) for s in self.world.settlements.values()]
        await self.board.register(bots, date.today())
        await self.board.push({s.id: encode(s.population, s.reached_at) for s in self.world.settlements.values()}, date.today())

    async def run(self) -> None:
        """The tick: move everyone, push the scores that changed, and publish the top 10 once a second."""
        next_tick, ticks = time.monotonic(), 0
        while True:
            started = time.perf_counter()
            changed = self.world.tick(TICK)
            self.tick_ms = (time.perf_counter() - started) * 1000
            started = time.perf_counter()
            try:
                await self.board.push({s.id: encode(s.population, s.reached_at) for s in changed}, date.today())
                ticks += 1
                if ticks % 10 == 0:
                    await self.board.publish({"top": await self.board.top(10), **await self.board.stats(date.today()),
                                              "tick_ms": round(self.tick_ms, 1), "push_ms": round(self.push_ms, 1)})
            except Exception as error:  # Valkey unreachable: the game goes on, the board catches up later
                LOGGER.warning("board update failed: %s", type(error).__name__)
            self.push_ms = (time.perf_counter() - started) * 1000
            next_tick += TICK
            await asyncio.sleep(max(0.0, next_tick - time.monotonic()))

    async def listen(self) -> None:
        """Every game server subscribes to the events channel; the latest message is what clients see."""
        while True:
            message = await self.subscriber.get_pubsub_message()
            self.latest_event = json.loads(message.message)

def create_app(bots: int | None = None) -> FastAPI:
    game = Game(bots if bots is not None else int(os.environ.get("HARVEST_BOTS", "1000")))

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI):
        await game.start()
        tasks = [asyncio.create_task(game.run()), asyncio.create_task(game.listen())]
        yield
        for task in tasks:
            task.cancel()
        await game.board.client.close()
        await game.subscriber.close()

    app = FastAPI(lifespan=lifespan)
    app.state.game = game
    app.mount("/static", StaticFiles(directory=STATIC), name="static")

    @app.get("/")
    def index() -> FileResponse:
        return FileResponse(STATIC / "index.html")

    @app.get("/api/board")
    async def board() -> JSONResponse:
        """The latest event the server received on the events channel: top 10 and counters."""
        return JSONResponse(game.latest_event)

    @app.websocket("/ws")
    async def play(websocket: WebSocket, name: str = "you") -> None:
        if not NAME.match(name):
            await websocket.close(code=1008)
            return
        await websocket.accept()
        me = game.world.add_human(name)
        await game.board.register([(me.id, me.name, "human")], date.today())

        async def receive() -> None:
            while True:
                data = json.loads(await websocket.receive_text())
                dx, dy = float(data.get("dx", 0)), float(data.get("dy", 0))
                length = (dx * dx + dy * dy) ** 0.5
                me.steer = (dx / length, dy / length) if length > 0.05 else (0.0, 0.0)

        receiver = asyncio.create_task(receive())
        try:
            ticks = 0
            while not receiver.done():
                view = game.world.view(me.x, me.y)
                message = {"t": "view", "me": [round(me.x), round(me.y), round(me.radius, 1), me.population], **view}
                if ticks % 10 == 0:  # once a second: the board as Valkey has it
                    rank, around = await game.board.around(me.id)
                    message.update(t="view+board", board=game.latest_event, rank=rank, around=around)
                await websocket.send_text(json.dumps(message, separators=(",", ":")))
                ticks += 1
                await asyncio.sleep(TICK)
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            receiver.cancel()
            me.steer = (0.0, 0.0)  # the settlement stays on the map and on the board

    return app
```

</details>

2. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/live-updates.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/live-updates.mp4). Recorded with rrweb on the workshop instance.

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
PUBSUB NUMSUB game:{h1}:events
```

![What PUBSUB does: One subscriber: the game server's own listener](/static/diagrams/lessons/07-leaderboards/live-updates-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "game:{h1}:events"
2) (integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/live-updates/01.mp4" aria-label="Valkey Admin sending PUBSUB and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBSUB in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/live-updates/01.mp4)

</details>

```bash
PUBLISH game:{h1}:events "{\"top\":[[\"human:you\",9999]]}"
```

![What PUBLISH does: Anyone may publish: the server takes your message as the latest board](/static/diagrams/lessons/07-leaderboards/live-updates-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/live-updates/02.mp4" aria-label="Valkey Admin sending PUBLISH and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch PUBLISH in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/live-updates/02.mp4)

</details>

For up to a second the game's panel shows you at 9,999 in the top 10, until the server's next message. That is why production channels sit behind ACLs: `&game:{h1}:events` in a user's channel rules.

3. Watch the messages yourself, then stop with **Ctrl+C** after a few of them.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Valkey Admin's console cannot hold a subscription open; use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-bundle sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli SUBSCRIBE game:{h1}:events'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
1) "subscribe"
2) "game:{h1}:events"
3) (integer) 1
1) "message"
2) "game:{h1}:events"
3) "{\"top\":[[\"bot:0446\",1058],[\"bot:0471\",1027],[\"bot:0882\",1023],[\"bot:0387\",1022],[\"bot:0093\",1012],[\"bot:0689\",964],[\"bot:0735\",961],[\"bot:0531\",961],[\"bot:0474\",952],[\"bot:0189\",950]],\"on_board\":1001,\"unique_today\":998,\"tick_ms\":13.5,\"push_ms\":1.0}"
1) "message"
2) "game:{h1}:events"
3) "{\"top\":[[\"bot:0446\",1061],[\"bot:0471\",1031],[\"bot:0882\",1026],[\"bot:0387\",1026],[\"bot:0093\",1015],[\"bot:0689\",971],[\"bot:0735\",964],[\"bot:0531\",964],[\"bot:0189\",956],[\"bot:0474\",955]],\"on_board\":1001,\"unique_today\":998,\"tick_ms\":13.3,\"push_ms\":0.9}"
```

</details>

One message a second: the top 10 and the counters, as JSON. `unique_today` comes from `PFCOUNT` on a HyperLogLog of today's player ids, an estimate within about 1% that takes 12 KB whatever the number of players; it may read 998 for 1,001 players. Your values differ.

</div>

</div>

## Check

The server's latest message, as its `/api/board` endpoint returns it:

```bash
curl -s http://127.0.0.1:8086/api/board | head -c 300
```

<details class="vk-expand"><summary>Expected output</summary>

```text
{"top":[["human:you",9999]]}
```

</details>

## Why it works

Pub/Sub fans one message out to every subscriber in the order it was published, and keeps nothing: a server that is down misses messages, which is fine here because the next one comes a second later. Polling would also work, and cost one `ZRANGE` per browser per second; publishing costs one `ZRANGE` and one `PUBLISH` per second in total. For messages that must not be lost, use a stream instead (see [Core data structures](../../01-data-structures/)).

## Next

[7. Scale it to 100,000 players](../7-scale-it/)
