---
title: 3. Clients, pipelining and threads
sidebar:
  order: 1930
---

## Outcome

You can tell what limits throughput: the round trip of one client, the server's main thread, or its I/O threads, by changing one setting at a time.

**Time:** 10 minutes

## Real-life use case

A service gets 60,000 requests per second from one client and adds servers to grow. It would get more by sending from more connections, or by pipelining, before buying anything.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/clients-pipelining-and-threads" title="One client waits a round trip per command; more clients or a pipeline keep the server busy; I/O threads take the network work off the main thread" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/clients-pipelining-and-threads">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    one(["1 client<br/>a round trip each"])
    many(["50 clients<br/>commands overlap"])
    pipe(["-P 16<br/>16 per round trip"])
    valkey[("Valkey Bundle<br/>main thread")]
    io["io-threads 4<br/>read and write sockets"]
    one -->|"wait"| valkey
    many -->|"overlap"| valkey
    pipe -->|"batch"| valkey
    valkey -->|"offload"| io
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/clients-pipelining-and-threads-sequence" title="Pipelining sends the next commands without waiting" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/18-performance-testing/clients-pipelining-and-threads-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant client as Client
    participant valkey as Valkey (one main thread)
    Note over client,valkey: Without a pipeline: 3 round trips
    client->>valkey: GET a
    valkey-->>client: value
    client->>valkey: GET b
    valkey-->>client: value
    client->>valkey: GET c
    valkey-->>client: value
    Note over client,valkey: With -P 3: 1 round trip
    client->>valkey: GET a, GET b, GET c
    valkey-->>client: 3 values
```

</details>

## Do it

1. The same `GET` of an 861-byte page each time, from lesson 2's keys. First one client, then 10, 50 and 200:

2. Run the four:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -c 1 -n 50000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: 1 client](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 62189.05 requests per second, p50=0.015 msec
```

</details>

```bash
./bench.sh -r 10000 -c 10 -n 100000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: 10 clients](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 150602.42 requests per second, p50=0.039 msec
```

</details>

```bash
./bench.sh -r 10000 -c 50 -n 100000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: 50 clients](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-03.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 155521.00 requests per second, p50=0.167 msec
```

</details>

```bash
./bench.sh -r 10000 -c 200 -n 100000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: 200 clients](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-04.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 150375.94 requests per second, p50=0.671 msec
```

</details>

Your numbers differ; compare them with each other. One client waits a round trip for every reply. Ten fill the server's main thread; after that, more clients only queue: the throughput stays and the p50 grows.

</div>

</div>

3. Now a pipeline of 16 commands per round trip, with 50 clients:

4. Run it:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -c 50 -P 16 -n 1000000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: 50 clients, 16 commands per round trip](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 940733.81 requests per second, p50=0.783 msec
```

</details>

Several times more commands per second from the same server: the main thread spends its time on commands instead of on one read and one write per command. GLIDE pipelines on its own whenever many requests are in flight on its connection, and its `Batch` sends a pipeline on purpose.

</div>

</div>

5. Last, the server's I/O threads. Valkey runs every command on one main thread; with `io-threads` above 1, other threads read the requests and write the replies. The benchmark needs threads of its own too (`--threads 4`) to send that much:

6. Open a console on the Workshop connection and read the setting:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads.mp4). Recorded with rrweb on the workshop instance.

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
CONFIG GET io-threads
```

![What CONFIG GET does: One thread: the main thread does everything](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "io-threads"
2) "1"
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/01.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/01.mp4)

</details>

7. Measure with 200 clients and 4 benchmark threads:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -c 200 --threads 4 -n 500000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: io-threads 1](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-07.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 142775.55 requests per second, p50=1.255 msec
```

</details>

</div>

</div>

```bash
CONFIG SET io-threads 4
```

![What CONFIG SET does: Three more threads for the sockets, without a restart](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/02.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/02.mp4)

</details>

8. Measure again:

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

valkey-benchmark runs in the terminal; Valkey Admin cannot start it. Use the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
./bench.sh -r 10000 -c 200 --threads 4 -n 500000 -q GET 'perf:bm:product:__rand_int__'
```

![What the program returns: io-threads 4](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-09.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
GET perf:bm:product:__rand_int__: 285388.12 requests per second, p50=0.263 msec
```

</details>

About twice as many, from the same main thread. On this 8-vCPU instance the benchmark shares the CPUs with the server.

</div>

</div>

```bash
CONFIG SET io-threads 1
```

![What CONFIG SET does: Back to one thread, for the next lessons](/static/diagrams/lessons/18-performance-testing/clients-pipelining-and-threads-commands/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/03.mp4" aria-label="Valkey Admin sending CONFIG SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/03.mp4)

</details>

## Check

The setting is back to one thread:

```bash
CONFIG GET io-threads
```

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "io-threads"
2) "1"
```

<video class="vk-video" src="/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/04.mp4" aria-label="Valkey Admin sending CONFIG GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/18-performance-testing/clients-pipelining-and-threads/04.mp4)

</details>

## Why it works

A client that waits for each reply can send at most one command per round trip: about 62,000 per second here, 1 ÷ 0.016 ms, whatever the server's speed. Parallel connections overlap their round trips until the main thread is busy all the time; from then on, latency grows and throughput does not. Pipelining removes round trips, and I/O threads remove the socket work from the main thread. `io-threads` changes at run time, as here; give it cores the server does not need for anything else, and measure again.

## Next

[4. Latency percentiles, not averages](../4-latency-percentiles/)
