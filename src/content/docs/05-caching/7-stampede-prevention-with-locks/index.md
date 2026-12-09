---
title: 7. Stampede prevention with locks
sidebar:
  order: 670
---

## Outcome

You can let only one of many concurrent requests rebuild an expired cache entry, with a lock that is safe to release.

**Time:** 8 minutes

## Real-life use case

When a popular key expires, hundreds of requests miss at the same moment and all call the slow source: a cache stampede. A lock in Valkey lets one request rebuild the entry while the others wait briefly and then read it.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks" title="SET lock NX PX gives the lock to one caller; the others retry with backoff and read the cache once the owner has written it" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET baseline:attendee:lock:weather:us:90001 worker-1 NX PX 30000<br/>→ OK"]
    s2["SET baseline:attendee:lock:weather:us:90001 worker-2 NX PX 30000<br/>→ (nil)"]
    s3["GET baseline:attendee:lock:weather:us:90001<br/>→ 'worker-1'"]
    s4["EVAL 'if server.call('GET', KEYS[1]) == ARGV[1] then return server.call('DEL', KEYS[1]) else return 0 end' 1 baseline:attendee:lock:weather:us:90001 worker-1<br/>→ (integer) 1"]
    s5["uv run python samples/demo_stampede_prevention.py -r 200 -t 8 -c 1 -f"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks-sequence" title="worker-1 takes the lock and rebuilds; worker-2 waits and then reads the new value" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant w1 as worker-1
    participant valkey as valkey-cache
    participant w2 as worker-2
    w1->>valkey: SET …:lock:weather:us:90001 worker-1 NX PX 30000
    valkey-->>w1: OK
    w2->>valkey: SET …:lock:weather:us:90001 worker-2 NX PX 30000
    valkey-->>w2: (nil)
    w2->>w2: wait 0.1 s, 0.2 s, 0.4 s …
    w1->>valkey: SET …:weather:us:90001 <answer> EX 3600
    valkey-->>w1: OK
    w1->>valkey: EVAL release: DEL only if GET = worker-1
    valkey-->>w1: (integer) 1
    w2->>valkey: GET …:weather:us:90001
    valkey-->>w2: <answer>
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection (lesson 1 adds it) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/stampede-prevention-with-locks.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/stampede-prevention-with-locks.mp4). Recorded with rrweb on the workshop instance.

</details>

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

```bash
docker exec -it valkey-cache sh -c 'VALKEYCLI_AUTH="$VALKEY_PASSWORD" exec valkey-cli'
```

<details class="vk-expand"><summary>Expected response</summary>

```text
127.0.0.1:6379>
```

</details>

This is the cache server, `valkey-cache` on `127.0.0.1:6379`, not the Valkey Bundle of other modules. Paste one command at a time at the prompt. Keep this terminal open and run `uv` commands in a second one (**Terminal** → **New Terminal** in code-server).

</div>

</div>

2. Take the lock as worker-1. `NX` sets the key only if it does not exist; `PX 30000` frees it after 30 seconds even if worker-1 crashes:

```bash
SET baseline:attendee:lock:weather:us:90001 worker-1 NX PX 30000
```

![What SET does: worker-1 holds the lock](/static/diagrams/lessons/05-caching/stampede-prevention-with-locks/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/stampede-prevention-with-locks/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/stampede-prevention-with-locks/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks&step=1)

</details>

```bash
SET baseline:attendee:lock:weather:us:90001 worker-2 NX PX 30000
```

![What SET does: worker-2 is refused: the key exists](/static/diagrams/lessons/05-caching/stampede-prevention-with-locks/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(nil)
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/stampede-prevention-with-locks/02.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/stampede-prevention-with-locks/02.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks&step=2)

</details>

Send the next two commands within 30 seconds of the first, while the lock exists.

```bash
GET baseline:attendee:lock:weather:us:90001
```

![What GET does: The value says who owns the lock](/static/diagrams/lessons/05-caching/stampede-prevention-with-locks/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"worker-1"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/stampede-prevention-with-locks/03.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/stampede-prevention-with-locks/03.mp4)

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks&step=3)

</details>

3. Release it safely. A plain `DEL` could delete a lock that expired and was taken by someone else; the script deletes it only if it still holds your token, in one atomic step:

```bash
EVAL "if server.call('GET', KEYS[1]) == ARGV[1] then return server.call('DEL', KEYS[1]) else return 0 end" 1 baseline:attendee:lock:weather:us:90001 worker-1
```

![What EVAL does: The owner's token matches, so the lock is deleted](/static/diagrams/lessons/05-caching/stampede-prevention-with-locks/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/stampede-prevention-with-locks/04.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/stampede-prevention-with-locks/04.mp4)

[Watch EVAL in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/stampede-prevention-with-locks&step=4)

</details>

4. Run the stampede demo: 200 concurrent requests for Los Angeles, 8 threads, an empty cache. `fetch_weather_with_stampede_protection()` reads the cache, takes the lock on a miss, checks the cache again, calls the (simulated, 250-750 ms) weather API, writes the answer, and releases the lock; requests that do not get the lock retry with exponential backoff.

<!-- source: workshops/baseline-cache/samples/demo_stampede_prevention.py functions: fetch_weather_with_stampede_protection -->

<details class="vk-expand"><summary>samples/demo_stampede_prevention.py · fetch_weather_with_stampede_protection()</summary>

```python showLineNumbers
def fetch_weather_with_stampede_protection(
    city: Dict[str, str],
    cache: WeatherAPICache,
    thread_id: int,
    metrics: StampedeMetrics,
    lock_ttl_seconds: float = 60.0,
    max_retries: int = 5,
    base_delay: float = 0.1
) -> Optional[Dict[str, Any]]:
    """
    Fetch weather data with stampede protection using distributed locking.
    
    Args:
        city: City information (name, country, zip)
        cache: Weather API cache instance
        thread_id: Thread identifier
        metrics: Shared metrics object
        lock_ttl_seconds: Lock TTL in seconds
        max_retries: Maximum number of retries for lock acquisition
        base_delay: Base delay for exponential backoff (seconds)
    
    Returns:
        Weather data or None on error
    """
    cache_key = f"weather:{city['country'].lower()}:{city['zip']}"
    request_metric = RequestMetrics(
        thread_id=thread_id,
        city_name=city['name'],
        cache_key=cache_key,
        start_time=time.time()
    )
    
    try:
        # Try to get from cache first
        cached_data = cache.get(cache_key)
        
        if cached_data:
            # Cache hit - no lock needed
            request_metric.status = "cache_hit"
            request_metric.end_time = time.time()
            metrics.cache_hits += 1
            metrics.request_details.append(request_metric)
            
            if VERBOSE:
                console.print(
                    f"[green]Thread {thread_id:2d}:[/green] "
                    f"Cache HIT for {city['name']} - {format_time(request_metric.duration)}"
                )
            
            return cached_data
        
        # Cache miss - try to acquire lock with configurable TTL
        lock_token = cache.acquire_lock(cache_key, timeout=lock_ttl_seconds)
        
        if lock_token:
            # We got the lock - we're responsible for fetching
            request_metric.lock_acquired = True
            metrics.lock_acquisitions += 1
            
            try:
                # Double-check cache after acquiring lock
                cached_data = cache.get(cache_key)
                if cached_data:
                    request_metric.status = "cache_hit"
                    request_metric.end_time = time.time()
                    metrics.cache_hits += 1
                    
                    if VERBOSE:
                        console.print(
                            f"[green]Thread {thread_id:2d}:[/green] "
                            f"Cache HIT (after lock) for {city['name']}"
                        )
                    
                    return cached_data
                
                # Fetch from API
                if VERBOSE:
                    console.print(
                        f"[yellow]Thread {thread_id:2d}:[/yellow] "
                        f"Fetching from API for {city['name']}..."
                    )
                
                weather_data = WeatherService.get_weather(city['country'], city['zip'])
                cache.set(cache_key, weather_data)
                
                request_metric.status = "cache_miss_api"
                request_metric.api_called = True
                request_metric.end_time = time.time()
                metrics.cache_misses += 1
                metrics.api_calls += 1
                
                if VERBOSE:
                    console.print(
                        f"[cyan]Thread {thread_id:2d}:[/cyan] "
                        f"API call completed for {city['name']} - {format_time(request_metric.duration)}"
                    )
                
                return weather_data
                
            finally:
                # Always release the lock
                cache.release_lock(cache_key, lock_token)
        
        else:
            # Could not acquire lock - another thread is fetching
            # Use exponential backoff to retry
            request_metric.status = "lock_wait"
            metrics.lock_waits += 1
            
            if VERBOSE:
                console.print(
                    f"[yellow]Thread {thread_id:2d}:[/yellow] "
                    f"Lock held by another thread for {city['name']}, waiting..."
                )
            
            wait_start = time.time()
            
            for retry in range(max_retries):
                # Exponential backoff: base_delay * 2^retry + random jitter
                delay = base_delay * (2 ** retry) + random.uniform(0, 0.1)
                time.sleep(delay)
                
                request_metric.retries += 1
                
                # Try to get from cache
                cached_data = cache.get(cache_key)
                if cached_data:
                    request_metric.wait_time = time.time() - wait_start
                    request_metric.status = "cache_hit"
                    request_metric.end_time = time.time()
                    metrics.cache_hits += 1
                    metrics.total_wait_time += request_metric.wait_time
                    
                    if VERBOSE:
                        console.print(
                            f"[green]Thread {thread_id:2d}:[/green] "
                            f"Cache HIT after {request_metric.retries} retries "
                            f"({format_time(request_metric.wait_time)} wait) for {city['name']}"
                        )
                    
                    return cached_data
            
            # Timeout - fail fast
            request_metric.status = "timeout"
            request_metric.end_time = time.time()
            metrics.timeouts += 1
            
            if VERBOSE:
                console.print(
                    f"[red]Thread {thread_id:2d}:[/red] "
                    f"Timeout after {max_retries} retries for {city['name']}"
                )
            
            return None
    
    except Exception as e:
        request_metric.status = "error"
        request_metric.end_time = time.time()
        metrics.errors += 1
        
        if VERBOSE:
            console.print(f"[red]Thread {thread_id:2d}:[/red] Error: {e}")
        
        return None
    
    finally:
        metrics.request_details.append(request_metric)
```

</details>

```bash
uv run python samples/demo_stampede_prevention.py -r 200 -t 8 -c 1 -f
```

![What the program returns: 200 requests, one API call](/static/diagrams/lessons/05-caching/stampede-prevention-with-locks/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
│ Total Requests      │          200 │ Concurrent threads                     │
│ Cache Hits          │          199 │ 99.5% hit rate                         │
│ API Calls           │            1 │ 🎯 Should be 1 for stampede prevention │
│ Lock Acquisitions   │            1 │ Threads that got the lock              │
│ Lock Waits          │            7 │ Avg wait: 829.7ms                      │
│ Stampede Prevention │    ✓ SUCCESS │ Only 1 API call for all requests       │
│ Total Requests              │          200 │ 200 per city                    │
│ Cache Hits                  │          199 │ 99.5% hit rate                  │
│ Lock Waits                  │            7 │ Threads that waited for lock    │
│ Stampede Prevention Success │          1/1 │ Tests with only 1 API call      │
```

</details>

Your counts of waits and your latencies differ; the API calls stay at 1. Only the 8 threads' first requests found an empty cache: one took the lock, 7 waited and then read the answer, and the other 192 requests hit.

Size the lock's expiry above the slowest rebuild: a lock that expires while its owner is still calling the API lets a second worker take it and call the API too. Keep it short enough that a crashed owner does not make readers wait long. The demo warns when `--lock-ttl` is below 100 ms.

## Check

Every lock was released:

```bash
EXISTS baseline:attendee:lock:weather:us:90001
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 0
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/stampede-prevention-with-locks/05.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/stampede-prevention-with-locks/05.mp4)

</details>

## Why it works

`SET NX` is atomic, so exactly one caller gets the lock. The expiry makes the lock safe against a crashed owner, and the token makes the release safe against an owner that was too slow: without it, worker-1 could delete worker-3's lock. The double check after taking the lock matters too: another worker may have rebuilt the entry while this one waited. Locks add latency for the waiting requests; lesson 8 avoids the miss altogether.

## Next

[8. Early refresh with XFetch](../8-early-refresh-with-xfetch/)
