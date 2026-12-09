---
title: 4. Latency percentiles, not averages
sidebar:
  order: 1940
---

## Outcome

You can measure latency at a fixed request rate, read p50, p99 and the maximum, and find the command that makes the tail slow.

**Time:** 10 minutes

## Real-life use case

A page that calls Valkey 20 times is as slow as the slowest of the 20. A good average hides the 1% of requests that wait milliseconds behind someone's slow command, and those are the users who complain.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/latency-percentiles" title="At a fixed 20,000 GETs per second, p99 stays below 0.1 ms until one client runs KEYS; then every GET queued behind it waits about 8 ms" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/latency-percentiles">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    get(["GET at 20,000/s<br/>10 clients"])
    keys(["KEYS perf:bm:k:*<br/>1 client"])
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    log[["COMMANDLOG slow<br/>8 ms each"]]
    get -->|"fast"| valkey
    keys -->|"100,000 keys"| valkey
    valkey -->|"logged"| log
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/latency-percentiles-sequence" title="The GET is fast; its wait is not" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/latency-percentiles-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant client as Client
    participant valkey as Valkey (one main thread)
    participant client2 as Other client
    client->>valkey: GET
    valkey-->>client: value
    Note left of client: t = 0
    client2->>valkey: KEYS perf:bm:k:*
    client->>valkey: GET (queued)
    Note left of client: ≈ 8 ms
    valkey->>client2: 100,000 keys
    valkey->>client: value
```

</details>

## Do it

1. Fill 100,000 small keys, 16 commands per round trip:

2. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 100000 -n 100000 --sequential -P 16 -q SET 'perf:bm:k:__rand_int__' x
```

<details class="vk-expand"><summary>Expected output</summary>

```text
SET perf:bm:k:__rand_int__ x: 909090.94 requests per second, p50=0.751 msec
```

</details>

</div>

</div>

3. Measure `GET` at a fixed 20,000 requests per second for 10 seconds. `--rps` sends at a steady rate, like real traffic; without it, each client sends its next command only after the reply, so a slow moment also slows the load, and the benchmark under-reports the delay real users would see. `--precision 3` prints microseconds:

4. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 100000 -c 10 --rps 20000 --duration 10 --precision 3 GET 'perf:bm:k:__rand_int__'
```

![What the program returns: GET alone, at 20,000 per second](/static/diagrams/lessons/18-performance-testing/latency-percentiles-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Summary:
  throughput summary: 19941.77 requests per second
  latency summary (msec):
          avg       min       p50       p95       p99     p99.9       max
        0.042     0.008     0.039     0.063     0.071     0.615     1.135
```

</details>

Read the row left to right: half the GETs took under p50, 99 in 100 under p99, and one took `max`. Your numbers differ.

</div>

</div>

5. Open a console on the Workshop connection and empty the slow log (lesson 1 set its limit to 1 ms):

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/latency-percentiles.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/18-performance-testing/latency-percentiles.mp4). Recorded with rrweb on the workshop instance.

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
COMMANDLOG RESET slow
```

![What COMMANDLOG does: The slow log is empty](/static/diagrams/lessons/18-performance-testing/latency-percentiles-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/latency-percentiles/01.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/latency-percentiles/01.mp4)

</details>

6. Now add one bad client. Open a **second terminal**, go to the project, and start a client that runs `KEYS` for 15 seconds. `KEYS` walks every key of the database in one command:

```bash
./bench.sh -c 1 --duration 15 -q KEYS 'perf:bm:k:*'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
KEYS perf:bm:k:*: 52.49 requests per second, p50=8.511 msec
```

</details>

Each call takes about 8 ms, and the client sends the next one as soon as the reply arrives.

7. While it runs, measure `GET` again in the first terminal:

8. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 100000 -c 10 --rps 20000 --duration 10 --precision 3 GET 'perf:bm:k:__rand_int__'
```

![What the program returns: GET with a KEYS client: p99 about a hundred times higher](/static/diagrams/lessons/18-performance-testing/latency-percentiles-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Summary:
  throughput summary: 19945.25 requests per second
  latency summary (msec):
          avg       min       p50       p95       p99     p99.9       max
        0.264     0.008     0.063     0.103     7.679     8.535    30.367
```

</details>

The p50 barely moves and the average looks fine, but p99 jumps to about the duration of one `KEYS`: every GET that arrived during a `KEYS` waited for it. The maximum is higher still: the requests that queued during one `KEYS` are answered one after the other, and the last ones wait longest.

</div>

</div>

9. Find the culprit:

```bash
COMMANDLOG LEN slow
```

![What COMMANDLOG does: Over a hundred slow commands](/static/diagrams/lessons/18-performance-testing/latency-percentiles-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 128
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/latency-percentiles/02.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/latency-percentiles/02.mp4)

</details>

The log keeps the last 128 (`commandlog-slow-execution-max-len`).

```bash
COMMANDLOG GET 1 slow
```

![What COMMANDLOG does: The slowest kind: KEYS, about 8 ms, and the client that sent it](/static/diagrams/lessons/18-performance-testing/latency-percentiles-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) 1) (integer) 1618
   2) (integer) 1796086328
   3) (integer) 8491
   4) 1) "KEYS"
      2) "perf:bm:k:*"
   5) "127.0.0.1:44148"
   6) ""
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/latency-percentiles/03.mp4" aria-label="Valkey Admin sending COMMANDLOG and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch COMMANDLOG in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/latency-percentiles/03.mp4)

</details>

```bash
INFO latencystats
```

![What INFO does: The server's view: GET still takes about a microsecond](/static/diagrams/lessons/18-performance-testing/latency-percentiles-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
latency_percentiles_usec_get:p50=0.001,p99=1.003,p99.9=2.007
latency_percentiles_usec_keys:p50=8454.143,p99=8585.215,p99.9=8781.823
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/latency-percentiles/04.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/latency-percentiles/04.mp4)

</details>

The server measured GET at about 1 µs, even at p99.9: it counts the time a command runs, not the time it waited in line. Only a client-side measurement shows the wait.

The fix is in the application: `SCAN 0 MATCH perf:bm:k:* COUNT 1000` returns the same keys in many small steps, so other clients run between them; better, keep the keys you need to list in a set of their own.

## Check

With the `KEYS` client finished, p99 is back below a tenth of a millisecond:

```bash
./bench.sh -r 100000 -c 10 --rps 20000 --duration 5 --precision 3 GET 'perf:bm:k:__rand_int__'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Summary:
  throughput summary: 20001.60 requests per second
  latency summary (msec):
          avg       min       p50       p95       p99     p99.9       max
        0.042     0.008     0.039     0.063     0.071     0.615     0.647
```

</details>

## Why it works

Valkey runs one command at a time on its main thread, so a command's latency is its own run time plus the time it waited behind others. Averages divide a few long waits among many fast commands; percentiles keep them. Measure at the rate you expect (`--rps`), report p50, p99 and the maximum, and set the command log's limits so the commands behind your tail are logged with their arguments.

## Next

[5. Replay search queries from a file](../5-replay-search-queries/)
