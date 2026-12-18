---
title: 29. Batch commands and clean up
sidebar:
  order: 490
---

## Outcome

You can measure how much batching saves on the same workload, and delete every key this module created.

**Time:** 8 minutes

## Real-life use case

A page that makes 50 Valkey calls one after another waits for 50 network round trips, even though the server spends microseconds on each. Client libraries send commands in batches (pipelines) to pay one round trip instead; the Performance testing module measures this for your own workload.

<!-- flix:start -->
**In Valkey Flix.** Each row of the home page is read in one round trip, a pipeline of `HMGET`s; the app's **Valkey commands** panels show it. The clean-up deletes the lessons' keys and leaves the app's `flix:` catalog. Run the app as on the [module page](../#valkey-flix) and its **From your lessons** panels show these keys.

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-29" title="Valkey Flix after lesson 29: the app reads 9 kinds of data structure from Valkey; this lesson adds ds:* to the atomic · scripts" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/app-29">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    viewer(["Viewer<br/>browser"])
    app["Valkey Flix<br/>Streamlit app"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    strings[["Strings<br/>titles · views · locks"]]
    hashes[["Hashes<br/>movies · rentals"]]
    pathhash[["Path Hash<br/>playback settings"]]
    lists[["Lists<br/>recent · jobs"]]
    sets[["Sets<br/>genres · watched"]]
    zsets[["Sorted sets<br/>top 10 · titles"]]
    counting[["Bitmaps · HLL · Geo<br/>active · unique"]]
    events[["Pub/Sub · Streams<br/>playback events"]]
    atomic[["Atomic · scripts<br/>one play, one device"]]
    viewer -->|"pages"| app
    app -->|"GLIDE"| valkey
    valkey --> strings
    valkey --> hashes
    valkey --> pathhash
    valkey --> lists
    valkey --> sets
    valkey --> zsets
    valkey --> counting
    valkey --> events
    valkey --> atomic
```

</details>

<!-- flix:end -->

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/batch-commands" title="Round trips for 500 INCR commands sent one by one and in batches of 50" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/batch-commands">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["benchmark.py  (500 INCR, one by one)<br/>→ 32.36 ms"]
    s2["benchmark.py  (500 INCR, batches of 50)<br/>→ 2.41 ms"]
    s3["EVAL 'local cursor, n = '0', 0 repeat local r = server.call('SCAN', cursor, 'MATCH', 'ds:*', 'COUNT', 1000) cursor = r[1] for _, k in ipairs(r[2]) do server.call('UNLINK', k) n = n + 1 end until cursor == '0' return n' 0<br/>→ (integer) 49"]
    s1 --> s2
    s2 --> s3
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/batch-commands-sequence" title="Sending commands one at a time costs one round trip each; a pipeline sends many in one round trip but other clients can still run in between; an atomic batch (MULTI … EXEC) is one round trip with nothing in between" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/batch-commands-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as benchmark.py
    participant valkey as Valkey
    participant other as Other client
    Note over app,other: One by one: 500 round trips (32 ms)
    Note left of app: trip 1
    app->>valkey: INCR ds:bench
    valkey-->>app: (integer) 1
    Note left of app: trip 2
    app->>valkey: INCR ds:bench
    valkey-->>app: (integer) 2
    Note left of app: trip 500
    app->>valkey: INCR ds:bench
    valkey-->>app: (integer) 500
    Note over app,other: Pipeline (non-atomic batch): 10 round trips (2.4 ms)
    Note left of app: trip 1
    app->>valkey: INCR ×50 in one write
    valkey-->>app: 50 replies
    other->>valkey: SET ds:bench 0
    valkey-->>other: OK
    Note over valkey: not atomic: others may interleave
    Note over app,other: Atomic batch (MULTI … EXEC): 1 round trip, nothing in between
    Note left of app: trip 1
    app->>valkey: MULTI, INCR ×50, EXEC in one write
    valkey-->>app: 50 replies
    other->>valkey: SET ds:bench 0
    valkey-->>other: OK
    Note over valkey: atomic: never between MULTI and EXEC
```

</details>

## Do it

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/batch-commands.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/batch-commands.mp4). Recorded with rrweb on the workshop instance.

</details>

1. In a code-server terminal, go to the module's Python project and install its locked dependencies:

Installs the lab's Python dependencies exactly as pinned in its lockfile; `--locked` fails instead of changing the lockfile. This prepares the client programs and sends nothing to Valkey.

```bash
cd ~/workshop/workshops/valkey-data-structures && uv sync --locked
```

<details class="vk-expand"><summary>Expected response</summary>

```text
Resolved … packages
Installed … packages
```

</details>

2. Read what `setup_env.py` does before you run it. It writes the private `.env` that every program in the project reads: on the workshop instance it points at the Workshop server (`127.0.0.1:16379`) and copies the provisioned password from `~/workshop/.valkey.env`; elsewhere it generates a random password for the project's own Docker Compose server. It never prints the password and never replaces an existing `.env`.

<!-- source: workshops/valkey-data-structures/setup_env.py -->

<details class="vk-expand"><summary>Complete file: setup_env.py</summary>

```python showLineNumbers
"""Generate local configuration without printing or replacing credentials.

On the workshop instance the bootstrap writes the Valkey password to
~/workshop/.valkey.env and runs Valkey Bundle on 127.0.0.1:16379; the lab uses
that server (the one Valkey Admin's Workshop connection opens). On your own
machine there is no such file, so the lab generates a random password for its
own Compose server on 127.0.0.1:6381.
"""

import os
import secrets
from pathlib import Path

from dotenv import dotenv_values
from rich.console import Console

WORKSHOP_PORT = 16379
COMPOSE_PORT = 6381

def provisioned_password() -> str | None:
    """The workshop instance's Valkey password, if this runs on the instance."""
    explicit = os.environ.get("WORKSHOP_CREDENTIALS_FILE")
    path = Path(explicit).expanduser() if explicit else Path.home() / "workshop" / ".valkey.env"
    if not path.is_file():
        return None
    return dotenv_values(path).get("VALKEY_PASSWORD") or None

def main() -> None:
    selected = os.environ.get("VALKEY_ENV_FILE") or os.environ.get("WORKSHOP_ENV_FILE")
    path = Path(selected).expanduser() if selected else Path(__file__).with_name(".env")
    if path.exists():
        Console().print(f"Using existing configuration: {path.name}")
        return
    password = provisioned_password()
    port = WORKSHOP_PORT if password else COMPOSE_PORT
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w") as output:
        output.write("COMPOSE_PROJECT_NAME=valkey-data-structures-lab\n")
        output.write("VALKEY_MODE=standalone\nVALKEY_NODES=\n")
        output.write(f"VALKEY_HOST=127.0.0.1\nVALKEY_PORT={port}\n")
        output.write("VALKEY_ADMIN_PORT=8082\nVALKEY_USERNAME=default\n")
        output.write("VALKEY_DATABASE=0\nVALKEY_REQUEST_TIMEOUT_MS=5000\n")
        output.write("VALKEY_CONNECTION_TIMEOUT_MS=3000\n")
        output.write("VALKEY_CLIENT_NAME=valkey-data-structures-workshop\n")
        output.write("VALKEY_TLS=false\nVALKEY_TLS_CA_CERT=\n")
        output.write("VALKEY_TLS_CLIENT_CERT=\nVALKEY_TLS_CLIENT_KEY=\n")
        output.write("VALKEY_KEY_PREFIX=ds\n")
        output.write(f"VALKEY_PASSWORD={password or secrets.token_hex(24)}\n")
    if password:
        Console().print(f"Created {path.name} for the workshop's Valkey Bundle on 127.0.0.1:{port}.")
    else:
        Console().print(f"Created {path.name} with private permissions and a random password.")

if __name__ == "__main__":
    main()
```

</details>

Runs the program you just read. It writes `.env` once and leaves an existing one alone, so running it twice is safe. The reply says whether it created the file or found one; no Valkey command is sent.

```bash
uv run --locked python setup_env.py
```

<details class="vk-expand"><summary>Expected response</summary>

```text
Created .env for the workshop's Valkey Bundle on 127.0.0.1:16379.
```

</details>

3. Read the benchmark before you run it. `benchmark.py` performs the same work, 500 `INCR` commands on one counter, in two ways and compares the time:

| Part | What it does |
| --- | --- |
| `measure()` | Deletes the counter, then sends the 500 increments. With `batch_size=1` it calls `client.incr()` 500 times: one command, one round trip, one reply each. With `batch_size=50` it adds 50 `incr` calls to a GLIDE `Batch` and sends the whole batch with `client.exec()`: one round trip per 50 commands. It times every call and finally checks with `GET` that the counter is exactly 500. |
| `main()` | Connects with `ValkeyClientManager` (which reads `.env`), sends a `PING` so the connection is open before measuring, runs each mode 5 times on its own key (`ds:benchmark:sequential`, `ds:benchmark:pipeline`), prints the median time, operations per second and p50/p95 per call, and deletes both keys at the end. |
| `percentile()` | Picks the value below which a given share of the samples falls (nearest rank). |

The core of `measure()`: the only difference between the two modes is whether commands go out one by one or in a batch. `is_atomic=False` makes it a pipeline, not a transaction: other clients' commands can run between the 50 increments (lesson 25 covers the atomic kind).

```python
for offset in range(0, operations, batch_size):
    size = min(batch_size, operations - offset)
    if batch_size == 1:
        client.incr(counter)                      # one round trip per command
    else:
        pipeline = new_batch(client, is_atomic=False)
        for _ in range(size):
            pipeline.incr(counter)                # queued in the client, not sent yet
        client.exec(pipeline, raise_on_error=True)  # 50 commands, one round trip
```

<!-- source: workshops/valkey-data-structures/benchmark.py -->

<details class="vk-expand"><summary>Complete file: benchmark.py</summary>

```python showLineNumbers
"""Compare sequential and pipelined atomic increments on the same workload."""

import math
import statistics
import time

from rich.table import Table

from common import console, key, new_batch, timed
from valkey_client import ValkeyClientManager

def percentile(values: list[float], fraction: float) -> float:
    return sorted(values)[max(0, math.ceil(len(values) * fraction) - 1)]

def measure(client, counter: str, operations: int, batch_size: int, *, verification_ms=None):
    client.delete([counter])
    samples = []
    started = time.perf_counter()
    for offset in range(0, operations, batch_size):
        size = min(batch_size, operations - offset)
        sample_started = time.perf_counter()
        if batch_size == 1:
            client.incr(counter)
        else:
            pipeline = new_batch(client, is_atomic=False)
            for _ in range(size):
                pipeline.incr(counter)
            client.exec(pipeline, raise_on_error=True)
        samples.append((time.perf_counter() - sample_started) * 1000)
    elapsed = time.perf_counter() - started
    final_count, read_ms = timed(client.get, counter)
    assert int(final_count) == operations
    if verification_ms is not None:
        verification_ms.append(read_ms)
    return elapsed, samples

def main():
    operations = 500
    repeats = 5
    keys = [key("benchmark", "sequential"), key("benchmark", "pipeline")]
    table = Table(title="Same workload · sequential vs GLIDE batch")
    for column in ("Batch", "Increments", "Workload (ms)", "Ops/s", "p50 (ms)", "p95 (ms)", "Samples"):
        table.add_column(column, justify="right")
    with ValkeyClientManager() as client:
        # Establish the connection before taking measurements.
        _, ping_ms = timed(client.ping)
        console.print(f"Valkey PING latency: {ping_ms:.3f} ms")
        try:
            for counter, batch_size in zip(keys, [1, 50]):
                elapsed_runs = []
                samples = []
                verification_ms = []
                for _ in range(repeats):
                    elapsed, run_samples = measure(
                        client, counter, operations, batch_size, verification_ms=verification_ms
                    )
                    elapsed_runs.append(elapsed)
                    samples.extend(run_samples)
                elapsed = statistics.median(elapsed_runs)
                unit = "command" if batch_size == 1 else "batch of 50 commands"
                table.add_row(
                    str(batch_size), str(operations), f"{elapsed * 1000:.2f}",
                    f"{operations / elapsed:.0f}", f"{percentile(samples, .5):.3f}",
                    f"{percentile(samples, .95):.3f}", str(len(samples)),
                )
                console.print(f"Latency unit for batch_size={batch_size}: {unit}")
                console.print(
                    f"Verified 500 increments for batch_size={batch_size}; "
                    f"final GET median latency: {statistics.median(verification_ms):.3f} ms"
                )
        finally:
            _, cleanup_ms = timed(client.delete, keys)
            console.print(f"Benchmark key cleanup latency: {cleanup_ms:.3f} ms")
    console.print(table)
    console.print("Checkpoint: 500 increments per run; both paths agree.")

if __name__ == "__main__":
    main()
```

</details>

<!-- source: workshops/valkey-data-structures/common.py functions: timed, new_batch, key -->

<details class="vk-expand"><summary>Helpers from common.py: timed, new_batch and key</summary>

```python showLineNumbers
def timed(operation, *args, **kwargs):
    """Return (result, milliseconds); preserve the operation's exception behavior."""
    with LatencyTimer() as timer:
        result = operation(*args, **kwargs)
    return result, timer.elapsed_ms

def new_batch(client, *, is_atomic: bool):
    """Choose the native batch type required by this GLIDE client."""
    batch_type = ClusterBatch if isinstance(client, GlideClusterClient) else Batch
    return batch_type(is_atomic=is_atomic)

def key(*parts: str) -> str:
    prefix = os.environ.get("VALKEY_KEY_PREFIX", "ds")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,48}", prefix):
        raise ValueError("VALKEY_KEY_PREFIX must contain 1–48 letters, digits, _ or -")
    if parts and parts[0] == "queue":
        # LMOVE/BLMOVE require related queue keys to share a Cluster slot.
        return ":".join((prefix, "queue", "{reports}", *parts[1:]))
    return ":".join((prefix, *parts))
```

</details>

4. Run the benchmark. While it runs, the **Dashboard** of the Workshop connection in Valkey Admin shows the burst of commands.

Runs the same 500 `INCR`s on one counter two ways, five times each, and prints the median. The server executes the same 500 commands either way; one by one costs 500 round trips and batches of 50 cost 10, so the saving is waiting time, not server work. The final `GET` confirms the counter is exactly 500, so the faster path lost nothing. Your timings will differ from the expected response, the ratio should be similar.

```bash
uv run --locked python benchmark.py
```

<details class="vk-expand"><summary>Expected response</summary>

```text
Valkey PING latency: 3.305 ms
Latency unit for batch_size=1: command
Verified 500 increments for batch_size=1; final GET median latency: 0.073 ms
Latency unit for batch_size=50: batch of 50 commands
Verified 500 increments for batch_size=50; final GET median latency: 0.071 ms
Benchmark key cleanup latency: 0.085 ms
       Same workload · sequential vs GLIDE batch
┏━━━━━━━┳━━━━━━━━━━━━┳━━━━━━━━━━━━━━━┳━━━━━━━━┳━━━━━━━━━━┳━━━━━━━━━━┳━━━━━━━━━┓
┃ Batch ┃ Increments ┃ Workload (ms) ┃  Ops/s ┃ p50 (ms) ┃ p95 (ms) ┃ Samples ┃
┡━━━━━━━╇━━━━━━━━━━━━╇━━━━━━━━━━━━━━━╇━━━━━━━━╇━━━━━━━━━━╇━━━━━━━━━━╇━━━━━━━━━┩
│     1 │        500 │         32.36 │  15451 │    0.062 │    0.082 │    2500 │
│    50 │        500 │          2.41 │ 207642 │    0.240 │    0.256 │      50 │
└───────┴────────────┴───────────────┴────────┴──────────┴──────────┴─────────┘
Checkpoint: 500 increments per run; both paths agree.
```

</details>

5. Clean up. Open a console on the Workshop connection (Valkey Admin's Send Command, or the CLI command from lesson 1) and delete every key that starts with `ds:`. The script scans 1,000 keys at a time and unlinks each match. The reply is the number of keys deleted: 49 if you ran every lesson in the CLI, 48 in Valkey Admin (the binary value in lesson 6 is CLI only), fewer if you skipped lessons.

Deletes every key that starts with `ds:`. `SCAN` walks the keyspace one page of about 1,000 keys at a time, and `UNLINK` frees each key's memory in the background. The loop runs on the server as one command, so there is one round trip instead of one per key, and the server serves nothing else until it finishes. The reply is the number of keys deleted.

```bash
EVAL "local cursor, n = '0', 0 repeat local r = server.call('SCAN', cursor, 'MATCH', 'ds:*', 'COUNT', 1000) cursor = r[1] for _, k in ipairs(r[2]) do server.call('UNLINK', k) n = n + 1 end until cursor == '0' return n" 0
```

![What the cleanup does: SCAN pages through the keyspace and UNLINK frees each ds: key; the reply counts them](/static/diagrams/lessons/01-data-structures/batch-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 49
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/batch-commands/01.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/batch-commands/01.mp4)

[Watch the cleanup in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/batch-commands&step=3)

</details>

## Check

No `ds:` key is left:

```bash
SCAN 0 MATCH ds:* COUNT 1000
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) (empty array)
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/batch-commands/02.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/batch-commands/02.mp4)

</details>

## Why it works

Each command costs a network round trip plus a few microseconds on the server. Over loopback the round trip is about 60 microseconds; across availability zones it is closer to 1 millisecond, so the gain from batching grows. A non-atomic batch only saves round trips: other clients' commands can run between yours. When the commands must run together, use an atomic batch (`MULTI` / `EXEC`) or a script. Batching did the same 500 increments about 13 times faster here; your numbers differ, but the ratio is similar. The batched p50 is the time for a whole batch of 50, not for one command.

## Next

You have used every core data structure. Continue with [Caching](../../05-caching/), or pick another module from the workshop home page.
