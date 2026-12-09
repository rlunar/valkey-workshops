---
title: 1. Measure your workload first
sidebar:
  order: 1910
---

## Outcome

You can measure what an application really sends to Valkey: the command mix, the time per command, the slow and large commands, and the size of the values.

**Time:** 10 minutes

## Real-life use case

A shop plans for its Black Friday traffic. Benchmarking SET and GET with 3-byte values, the defaults, says nothing about its own traffic: product pages of almost 1 KB, a session read and written on every request, a sorted set of views, and an export that returns every product at once. Measure first, then benchmark that.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/measure-your-workload" title="workload.py sends a shop's traffic to the Valkey Bundle; INFO commandstats, INFO latencystats and COMMANDLOG show what arrived" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/measure-your-workload">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    app["workload.py<br/>20 shoppers, 20 s"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    stats[["INFO, COMMANDLOG<br/>mix, µs, outliers"]]
    app -->|"7 commands"| valkey
    valkey -->|"counted"| stats
```

</details>

## Do it

This module's project, `~/workshop/workshops/performance-testing`:

| File | What it does |
| --- | --- |
| `workload.py` | an online shop's traffic, to measure (this lesson) |
| `bench.sh` | runs `valkey-benchmark` against the Valkey Bundle (lessons 2 to 4) |
| `load_catalog.py` | loads 10,000 movies with embeddings, and search queries to replay (lesson 5) |
| `replay_knn.py` | replays vector searches at several concurrencies (lesson 6) |
| `size.py`, `cleanup.py` | project the memory a server needs; remove everything (lesson 7) |

Every key starts with `perf:`. The module works on the Valkey Bundle (`127.0.0.1:16379`, the **Workshop** connection), and changes some of its settings for a while; lesson 7 restores them.

1. Open a terminal and go to the project:

```bash
cd ~/workshop/workshops/performance-testing
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Install the locked dependencies, and create the private `.env` with the instance's Valkey password, without printing it:

```bash
uv sync --locked
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Resolved 25 packages in 0.60ms
Installed 19 packages in 10ms
```

</details>

<!-- source: workshops/performance-testing/setup_env.py -->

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

3. Read what the workload sends. Each request is one product page view:

| Command | Why |
| --- | --- |
| `GET perf:product:<id>` | the product page, cached as JSON |
| `SET perf:product:<id> <json> EX 300` | on a miss only: cache the page for 5 minutes |
| `HGETALL`, `HSET`, `EXPIRE perf:session:<id>` | read the session, update `last_seen`, keep it 30 minutes |
| `ZINCRBY perf:top-products 1 <id>` | count the view |
| `ZRANGE perf:top-products 0 9 REV WITHSCORES` | the home page's top 10, every 20th request |
| `ZRANGE perf:top-products 0 -1 WITHSCORES` | a back-office export of every product, every 5,000th request |

Popular products get most views: half go to 156 of the 10,000 products. Twenty tasks share one GLIDE client, as the requests of a web server would:

```python
page = await client.get(f"{PRODUCTS}{pid}")
if page is None:  # a miss: read the database, then cache the page for 5 minutes
    await client.set(f"{PRODUCTS}{pid}", product_page(pid), expiry=ExpirySet(ExpiryType.SEC, PAGE_TTL))
```

<!-- source: workshops/performance-testing/workload.py -->

<details class="vk-expand"><summary>Complete file: workload.py (shipped, read only)</summary>

```python showLineNumbers
"""An online shop's traffic against Valkey, to measure before you benchmark.

  uv run python workload.py [--seconds 20] [--clients 20]

Each request is one product page view, as a web server would serve it:

  GET perf:product:<id>                  the page, cached as JSON (cache-aside)
  SET perf:product:<id> <json> EX 300    only on a miss
  HGETALL perf:session:<id>              the shopper's session
  HSET perf:session:<id> last_seen <t>   ... updated on every request
  EXPIRE perf:session:<id> 1800          ... and kept alive 30 minutes
  ZINCRBY perf:top-products 1 <id>       count the view
  ZRANGE perf:top-products 0 9 REV ...   the home page's top 10, every 20th request
  ZRANGE perf:top-products 0 -1 ...      a back-office export of every product, every 5,000th request

Popular products are viewed far more often than the rest (half the views go to 156 of the
10,000), as in a real shop. --clients tasks share one GLIDE client,
which sends their commands over one connection, as an application server would.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import random
import time
from collections import Counter

from glide import ExpirySet, ExpiryType, RangeByIndex
from rich.table import Table

from common import PRODUCTS, SESSIONS, TOP, connect, console, latency_row

CATALOG = 10_000
SHOPPERS = 2_000
PAGE_TTL = 300
SESSION_TTL = 1_800

def product_id(rng: random.Random) -> int:
    """A skewed choice: P(id < x * CATALOG) = x ** (1/6), so half the views go to the 156 lowest ids (0.5 ** 6 = 1.56%)."""
    return int(CATALOG * rng.random() ** 6)

def product_page(pid: int) -> str:
    """The product as the database would return it: about 700 to 900 bytes of JSON."""
    r = random.Random(pid)
    words = [r.choice(["fresh", "organic", "classic", "large", "small", "local", "dark", "roasted", "sweet", "spiced"])
             for _ in range(r.randint(90, 120))]
    return json.dumps({"id": pid, "name": f"Product {pid}", "price": round(r.uniform(1, 200), 2),
                       "stock": r.randint(0, 500), "description": " ".join(words)})

async def request(client, rng: random.Random, n: int, sent: Counter) -> None:
    pid, sid = product_id(rng), rng.randrange(SHOPPERS)
    page = await client.get(f"{PRODUCTS}{pid}")
    sent["GET"] += 1
    if page is None:  # a miss: read the database, then cache the page for 5 minutes
        await client.set(f"{PRODUCTS}{pid}", product_page(pid), expiry=ExpirySet(ExpiryType.SEC, PAGE_TTL))
        sent["SET"] += 1
    session = f"{SESSIONS}{sid}"
    await client.hgetall(session)
    await client.hset(session, {"user": f"shopper-{sid}", "last_seen": str(int(time.time()))})
    await client.expire(session, SESSION_TTL)
    await client.zincrby(TOP, 1, str(pid))
    sent.update(["HGETALL", "HSET", "EXPIRE", "ZINCRBY"])
    if n % 20 == 0:  # the home page
        await client.zrange_withscores(TOP, RangeByIndex(0, 9), reverse=True)
        sent["ZRANGE"] += 1
    if n % 5_000 == 0:  # the back-office export: every member, one big reply
        await client.zrange_withscores(TOP, RangeByIndex(0, -1))
        sent["ZRANGE"] += 1

async def shopper_task(client, seed: int, deadline: float, counter: list[int], sent: Counter, latencies: list[float]) -> None:
    rng = random.Random(seed)
    while time.monotonic() < deadline:
        counter[0] += 1
        start = time.perf_counter()
        await request(client, rng, counter[0], sent)
        latencies.append((time.perf_counter() - start) * 1000)

async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--seconds", type=float, default=20, help="how long to run")
    parser.add_argument("--clients", type=int, default=20, help="concurrent requests (tasks sharing one GLIDE client)")
    args = parser.parse_args()

    client = await connect("perf-workload")
    sent, latencies, counter = Counter(), [], [0]
    deadline = time.monotonic() + args.seconds
    console.print(f"{args.clients} concurrent shoppers for {args.seconds:g} s ...")
    await asyncio.gather(*(shopper_task(client, 18 + i, deadline, counter, sent, latencies) for i in range(args.clients)))
    await client.close()

    total = sum(sent.values())
    table = Table(title=f"{len(latencies):,} requests in {args.seconds:g} s ({len(latencies) / args.seconds:,.0f} requests/s)")
    table.add_column("command")
    table.add_column("sent", justify="right")
    table.add_column("share", justify="right")
    for name, count in sent.most_common():
        table.add_row(name, f"{count:,}", f"{count / total:.1%}")
    console.print(table)
    row = latency_row(latencies)
    console.print("request latency (ms): " + "  ".join(f"{k} {v:.2f}" for k, v in row.items()))

if __name__ == "__main__":
    asyncio.run(main())
```

</details>

4. Open a console on the Workshop connection. Reset the counters, so that they show only the workload:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload.mp4). Recorded with rrweb on the workshop instance.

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
CONFIG RESETSTAT
```

![What CONFIG RESETSTAT does: Every counter of INFO commandstats and latencystats back to zero](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/01.mp4" aria-label="Valkey Admin sending CONFIG RESETSTAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG RESETSTAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/01.mp4)

</details>

This resets the statistics of the whole server, including what other modules sent. Valkey Admin asks you to confirm it: type the command to run it.

```bash
COMMANDLOG RESET slow
```

![What COMMANDLOG does: The slow-command log is empty](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/02.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/02.mp4)

</details>

```bash
COMMANDLOG RESET large-reply
```

![What COMMANDLOG does: The large-reply log is empty](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/03.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/03.mp4)

</details>

5. The command log records commands slower than 10 ms and replies larger than 1 MB by default. A cache measured in microseconds needs lower limits. Log anything slower than 1 ms, and any reply larger than 64 KB:

```bash
CONFIG SET commandlog-execution-slower-than 1000
```

![What CONFIG SET does: 1,000 µs: the slow log's limit](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/04.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/04.mp4)

</details>

```bash
CONFIG SET commandlog-reply-larger-than 65536
```

![What CONFIG SET does: 64 KB: the large-reply log's limit](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/05.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/05.mp4)

</details>

6. Run the shop's traffic for 20 seconds:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

workload.py is a program; run it in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
uv run python workload.py
```

<details class="vk-expand"><summary>Expected output</summary>

```text
20 concurrent shoppers for 20 s ...
  204,658 requests in 20 s   
     (10,233 requests/s)     
┏━━━━━━━━━┳━━━━━━━━━┳━━━━━━━┓
┃ command ┃    sent ┃ share ┃
┡━━━━━━━━━╇━━━━━━━━━╇━━━━━━━┩
│ GET     │ 204,658 │ 19.6% │
│ HGETALL │ 204,658 │ 19.6% │
│ HSET    │ 204,658 │ 19.6% │
│ EXPIRE  │ 204,658 │ 19.6% │
│ ZINCRBY │ 204,658 │ 19.6% │
│ ZRANGE  │  10,272 │  1.0% │
│ SET     │   9,939 │  1.0% │
└─────────┴─────────┴───────┘
request latency (ms): p50 1.94  p95 2.36  p99 2.61  p99.9 7.08  max 18.15
```

</details>

Your counts differ. Five commands per request, plus the top 10 every 20th request and a `SET` on each miss. The request latency is what the application waits: five or six round trips one after the other, plus Python's own time.

</div>

</div>

7. Now read what Valkey counted. Valkey Admin shows every command; the CLI tab keeps the workload's seven:

```bash
INFO commandstats
```

![What INFO does: The mix: calls and microseconds per call](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
cmdstat_zrange:calls=10272,usec=36876,usec_per_call=3.59,rejected_calls=0,failed_calls=0
cmdstat_get:calls=204658,usec=107620,usec_per_call=0.53,rejected_calls=0,failed_calls=0
cmdstat_zincrby:calls=204658,usec=295715,usec_per_call=1.44,rejected_calls=0,failed_calls=0
cmdstat_expire:calls=204658,usec=149612,usec_per_call=0.73,rejected_calls=0,failed_calls=0
cmdstat_hgetall:calls=204658,usec=121314,usec_per_call=0.59,rejected_calls=0,failed_calls=0
cmdstat_hset:calls=204658,usec=167736,usec_per_call=0.82,rejected_calls=0,failed_calls=0
cmdstat_set:calls=9939,usec=18356,usec_per_call=1.85,rejected_calls=0,failed_calls=0
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/06.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/06.mp4)

</details>

`calls` is the mix. `usec_per_call` is the time Valkey spent running the command: about a microsecond, against almost 2 ms per request in the application. The rest is the network, the client and the waiting.

```bash
INFO latencystats
```

![What INFO does: Percentiles per command, measured in the server](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
latency_percentiles_usec_zrange:p50=1.003,p99=3.007,p99.9=647.167
latency_percentiles_usec_get:p50=1.003,p99=1.003,p99.9=2.007
latency_percentiles_usec_zincrby:p50=1.003,p99=4.015,p99.9=7.007
latency_percentiles_usec_expire:p50=1.003,p99=2.007,p99.9=6.015
latency_percentiles_usec_hgetall:p50=1.003,p99=1.003,p99.9=3.007
latency_percentiles_usec_hset:p50=1.003,p99=3.007,p99.9=6.015
latency_percentiles_usec_set:p50=1.003,p99=6.015,p99.9=11.007
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/07.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/07.mp4)

</details>

The server keeps a histogram per command. `ZRANGE`'s p99.9 is the export: one call in a few hundred reads every member.

```bash
COMMANDLOG LEN slow
```

![What COMMANDLOG does: Nothing took 1 ms](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/08.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/08.mp4)

</details>

No command ran for 1 ms or more.

```bash
COMMANDLOG LEN large-reply
```

![What COMMANDLOG does: Every export is in the large-reply log](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 38
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/09.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/09.mp4)

</details>

```bash
COMMANDLOG GET 1 large-reply
```

![What COMMANDLOG does: The export: ZRANGE of every member, about 180 KB](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) (integer) 888
   2) (integer) 1796086279
   3) (integer) 180713
   4) 1) "ZRANGE"
      2) "perf:top-products"
      3) "0"
      4) "-1"
      5) "WITHSCORES"
   5) "172.17.0.1:44456"
   6) "perf-workload"
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/10.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/10.mp4)

</details>

Each entry: an id, the time, the reply size in bytes, the command and the client's address. The export returns about 180 KB on every call; on a slow network that is the command to watch.

8. Last, the sizes. A value's size decides the bandwidth and the memory; read one of each:

```bash
STRLEN perf:product:0
```

![What STRLEN does: A product page: about 860 bytes of JSON](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 861
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/11.mp4" aria-label="Valkey Admin sending STRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch STRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/11.mp4)

</details>

```bash
MEMORY USAGE perf:product:0
```

![What MEMORY USAGE does: In memory, with the key and its overhead](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 944
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/12.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/12.mp4)

</details>

```bash
MEMORY USAGE perf:session:0
```

![What MEMORY USAGE does: A session: two fields](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 96
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/13.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/13.mp4)

</details>

```bash
ZCARD perf:top-products
```

![What ZCARD does: One member per product viewed](/static/diagrams/lessons/18-performance-testing/measure-your-workload-commands/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 9930
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/14.mp4" aria-label="Valkey Admin sending ZCARD and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZCARD in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/14.mp4)

</details>

## Check

The three most viewed products are the lowest ids, with thousands of views each:

```bash
ZRANGE perf:top-products 0 2 REV WITHSCORES
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) "44446"
3) "1"
4) "5329"
5) "2"
6) "3428"
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/measure-your-workload/15.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/measure-your-workload/15.mp4)

</details>

## Why it works

Valkey counts every command it runs, `INFO commandstats` for the totals and `INFO latencystats` for the percentiles, and the command log keeps the outliers with their arguments and client. That is the specification of a benchmark: which commands, in which proportion, on which value sizes, and which rare command to watch. Measure on production the same way; `CONFIG RESETSTAT` is the only command here that changes anything, and only the counters.

## Next

[2. Benchmark your mix with valkey-benchmark](../2-benchmark-your-mix/)
