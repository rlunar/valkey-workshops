---
title: 2. Benchmark your mix with valkey-benchmark
sidebar:
  order: 1920
---

## Outcome

You can make valkey-benchmark send your commands with your value sizes and key ranges, and say what its numbers mean for your application.

**Time:** 9 minutes

## Real-life use case

Lesson 1 gave the mix and the sizes. To know how much of that one server can take, replay it as fast as the server allows, without the application's own time.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/benchmark-your-mix" title="bench.sh runs valkey-benchmark in the valkey-bundle container with your commands, placeholders for keys and values, and a key range" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/benchmark-your-mix">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    bm["valkey-benchmark<br/>in the container"]
    valkey[("Valkey Bundle<br/>127.0.0.1:16379")]
    keys[["perf:bm:*<br/>10,000 keys, 861 bytes"]]
    bm -->|"20 clients"| valkey
    valkey -->|"__rand_int__"| keys
```

</details>

## Do it

1. `valkey-benchmark` takes the password only from `-a` or a URI. `bench.sh` runs it inside the `valkey-bundle` container, which has the password in its environment, so you never type it:

```bash
exec docker exec valkey-bundle sh -c 'exec valkey-benchmark -a "$VALKEY_PASSWORD" "$@"' valkey-benchmark "${args[@]}"
```

Give it a command every time: without one, valkey-benchmark runs its default tests, which write `key:*` and `mylist` outside this module's prefix.

<!-- source: workshops/performance-testing/bench.sh -->

<details class="vk-expand"><summary>Complete file: bench.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Run valkey-benchmark against the Valkey Bundle, from inside its container.
#
#   ./bench.sh [valkey-benchmark options] COMMAND [ARGS...]
#
# valkey-benchmark reads the password only from -a or -u, so this script runs it in the
# valkey-bundle container and passes "$VALKEY_PASSWORD" from the container's environment:
# the password is never on your command line or in your shell history.
#
# --dataset FILE: a file on the instance is copied into the container first, because
# valkey-benchmark runs there.
#
# Always give a COMMAND: without one valkey-benchmark runs its default tests, which write
# keys such as key:__rand_int__ and mylist outside this module's perf: prefix.
set -euo pipefail

if [ $# -eq 0 ]; then
  echo "usage: $0 [valkey-benchmark options] COMMAND [ARGS...]" >&2
  exit 2
fi

args=()
while [ $# -gt 0 ]; do
  if [ "$1" = "--dataset" ] && [ $# -gt 1 ] && [ -f "$2" ]; then
    inside="/tmp/perf-$(basename "$2")"
    docker cp "$2" "valkey-bundle:$inside" > /dev/null
    args+=(--dataset "$inside")
    shift 2
  else
    args+=("$1")
    shift
  fi
done

exec docker exec valkey-bundle sh -c 'exec valkey-benchmark -a "$VALKEY_PASSWORD" "$@"' valkey-benchmark "${args[@]}"
```

</details>

The options this lesson uses:

| Option | Meaning |
| --- | --- |
| `-r 10000` | `__rand_int__` becomes a random 12-digit number from 0 to 9,999 |
| `--sequential` | ... in order instead, to fill every key once |
| `-d 861` | `__data__` becomes 861 bytes, the size `STRLEN` measured |
| `-n`, `--duration` | how many commands, or how many seconds |
| `-c 20` | parallel connections (default 50) |
| `-q` | one line per test: requests per second and p50 |

2. Fill 10,000 product pages of 861 bytes:

3. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -n 10000 --sequential -d 861 -q SET 'perf:bm:product:__rand_int__' __data__
```

<details class="vk-expand"><summary>Expected output</summary>

```text
SET perf:bm:product:__rand_int__ __data__: 153846.16 requests per second, p50=0.183 msec
```

</details>

</div>

</div>

4. Open a console on the Workshop connection. Check a value, and reset the counters:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/benchmark-your-mix.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/18-performance-testing/benchmark-your-mix.mp4). Recorded with rrweb on the workshop instance.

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
STRLEN perf:bm:product:000000000042
```

![What STRLEN does: Every page has the measured size](/static/diagrams/lessons/18-performance-testing/benchmark-your-mix-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 861
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/benchmark-your-mix/01.mp4" aria-label="Valkey Admin sending STRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch STRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/benchmark-your-mix/01.mp4)

</details>

```bash
CONFIG RESETSTAT
```

![What CONFIG RESETSTAT does: Counters at zero, to check the mix the benchmark sends](/static/diagrams/lessons/18-performance-testing/benchmark-your-mix-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/benchmark-your-mix/02.mp4" aria-label="Valkey Admin sending CONFIG RESETSTAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG RESETSTAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/benchmark-your-mix/02.mp4)

</details>

5. Replay one request of the shop: the five commands every request sends, separated by `';'`:

6. Run it for 10 seconds with 20 clients, like the workload:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -c 20 --duration 10 GET 'perf:bm:product:__rand_int__' ';' HGETALL 'perf:bm:session:__rand_int__' ';' HSET 'perf:bm:session:__rand_int__' user shopper last_seen 1764547200 ';' EXPIRE 'perf:bm:session:__rand_int__' 1800 ';' ZINCRBY perf:bm:top 1 '__rand_int__'
```

![What the program returns: The mix, as fast as the server allows](/static/diagrams/lessons/18-performance-testing/benchmark-your-mix-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
Summary:
  throughput summary: 464383.00 requests per second
  latency summary (msec):
          avg       min       p50       p95       p99     p99.9       max
        0.194     0.056     0.191     0.255     0.279     0.783     0.927
```

</details>

Your numbers differ. The throughput counts commands, not requests.

</div>

</div>

```bash
INFO commandstats
```

![What INFO does: The benchmark sent the same proportions as the workload](/static/diagrams/lessons/18-performance-testing/benchmark-your-mix-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
cmdstat_get:calls=928785,usec=284803,usec_per_call=0.31,rejected_calls=0,failed_calls=0
cmdstat_zincrby:calls=928785,usec=1136983,usec_per_call=1.22,rejected_calls=0,failed_calls=0
cmdstat_expire:calls=928785,usec=485121,usec_per_call=0.52,rejected_calls=0,failed_calls=0
cmdstat_hgetall:calls=928785,usec=289104,usec_per_call=0.31,rejected_calls=0,failed_calls=0
cmdstat_hset:calls=928785,usec=521070,usec_per_call=0.56,rejected_calls=0,failed_calls=0
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/benchmark-your-mix/03.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/benchmark-your-mix/03.mp4)

</details>

:::note[A sequence is a pipeline]
valkey-benchmark writes the five commands of a sequence at once and then reads the five replies: a pipeline of five. Hundreds of thousands of commands per second is what the server can do with that batching. The workload sent each command after the previous reply, from Python, and reached about 50,000 commands per second: the difference is the client, not Valkey.
:::

7. Time one command on its own, at the measured size, then at 100 KB:

8. Run both:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -c 20 -n 200000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: GET of an 861-byte page](/static/diagrams/lessons/18-performance-testing/benchmark-your-mix-commands/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 155400.16 requests per second, p50=0.071 msec
```

</details>

```bash
./bench.sh -r 1000 -c 20 -n 20000 -d 102400 -q SET 'perf:bm:big:__rand_int__' __data__
```

![What the program returns: SET of 100 KB values](/static/diagrams/lessons/18-performance-testing/benchmark-your-mix-commands/step-06.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
SET perf:bm:big:__rand_int__ __data__: 18365.47 requests per second, p50=1.047 msec
```

</details>

Large values cost bandwidth and copying: fewer requests per second and a higher p50. Benchmark the sizes you store, not the default 3 bytes.

</div>

</div>

## Check

A benchmark page takes about the memory of a real one, so the memory numbers are comparable too:

```bash
MEMORY USAGE perf:bm:product:000000000042
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 944
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/benchmark-your-mix/04.mp4" aria-label="Valkey Admin sending MEMORY USAGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch MEMORY USAGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/benchmark-your-mix/04.mp4)

</details>

## Why it works

valkey-benchmark opens `-c` connections and keeps each one busy: send, wait for the reply, send again. The placeholders give each command a different key and a value of a chosen size, so the benchmark touches as many keys as the application and moves as many bytes. What it cannot copy is the application's own time between commands, and the skew: `__rand_int__` is uniform, while the shop's traffic goes mostly to a few products.

## Next

[3. Clients, pipelining and threads](../3-clients-pipelining-and-threads/)
