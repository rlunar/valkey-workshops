---
title: 3. Prove the hit rate
sidebar:
  order: 630
---

## Outcome

You can measure a cache's hit rate from Valkey's own counters, and see one deleted key turn into one miss.

**Time:** 6 minutes

## Real-life use case

"The cache is working" is a number: hits divided by reads. Valkey counts every key lookup that found a key and every one that did not, so the hit rate can be read from the server without changing the application.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/prove-the-hit-rate" title="INFO stats counts keyspace_hits and keyspace_misses; hit rate = hits / (hits + misses)" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/prove-the-hit-rate">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["CONFIG RESETSTAT<br/>→ OK"]
    s2["uv run python samples/demo_cache_aside.py"]
    s3["INFO stats<br/>→ # Stats"]
    s4["UNLINK baseline:attendee:query:b8c411d453aaf3704182d6251d35aea793131b99252afe1d91df703c00469131<br/>→ (integer) 1"]
    s5["uv run python samples/demo_cache_aside.py"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
```

</details>

## Do it

1. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection (lesson 1 adds it) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/prove-the-hit-rate.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/prove-the-hit-rate.mp4). Recorded with rrweb on the workshop instance.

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

2. Reset the counters, so that they count only what follows:

```bash
CONFIG RESETSTAT
```

![What CONFIG RESETSTAT does: keyspace_hits and keyspace_misses start again from 0](/static/diagrams/lessons/05-caching/prove-the-hit-rate/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/prove-the-hit-rate/01.mp4" aria-label="Valkey Admin sending CONFIG RESETSTAT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch CONFIG RESETSTAT in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/prove-the-hit-rate/01.mp4)

[Watch CONFIG RESETSTAT in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/prove-the-hit-rate&step=1)

</details>

Valkey Admin treats `CONFIG RESETSTAT` as a dangerous command: type `CONFIG RESETSTAT` in its confirmation dialog and choose **Run anyway**.

3. Run the demo again, without `--flush`. Every answer is still cached from lesson 2:

<!-- source: workshops/baseline-cache/daos/cache_aside.py -->

<details class="vk-expand"><summary>daos/cache_aside.py, used by samples/demo_cache_aside.py (explained in lesson 2)</summary>

```python showLineNumbers
"""
Cache-Aside / Lazy Loading Pattern Implementation

Supports multiple database engines (MySQL, MariaDB, PostgreSQL) and
cache engines (Redis, Valkey, Memcached) via environment variables.
"""

import os
from rich.console import Console
print = Console(soft_wrap=True).print
import sys
from pathlib import Path

# Add parent directory to path when running as script
if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).parent.parent))

import hashlib
import json
from typing import Optional, Tuple
from dotenv import load_dotenv
from sqlalchemy import text
from core import get_db_engine, get_cache_client

# Load environment variables
load_dotenv(os.environ.get("WORKSHOP_ENV_FILE", ".env"))

class CacheAside:
    """Cache-aside pattern implementation with pluggable backends."""
    
    def __init__(self, db_engine=None, cache=None):
        """Initialize database and cache connections from environment variables."""
        self.db_engine = db_engine or get_db_engine()
        self.cache = cache or get_cache_client()
        self.default_ttl = int(os.getenv("CACHE_TTL", "3600"))  # 1 hour default
    
    def _generate_cache_key(self, query: str) -> str:
        """Generate cache key from SQL query using SHA256 hash."""
        query_hash = hashlib.sha256(query.encode()).hexdigest()
        return f"query:{query_hash}"
    
    def execute_query(
        self, 
        query: str, 
        ttl: Optional[int] = None,
        force_refresh: bool = False
    ) -> Tuple[list, str, float]:
        """
        Execute SQL query with cache-aside pattern.
        
        Args:
            query: SQL query string
            ttl: Cache TTL in seconds (uses default if None)
            force_refresh: If True, bypass cache and refresh from DB
        
        Returns:
            Tuple of (results, source, latency_ms)
            - results: List of dictionaries with query results
            - source: "CACHE_HIT" or "CACHE_MISS"
            - latency_ms: Query execution time in milliseconds
        """
        import time
        
        if ttl is None:
            ttl = self.default_ttl
        
        cache_key = self._generate_cache_key(query)
        
        # 1. Try cache first (unless force refresh)
        if not force_refresh:
            start = time.time()
            cached_data = self.cache.get(cache_key)
            latency = (time.time() - start) * 1000
            
            if cached_data:
                results = json.loads(cached_data)
                return results, "CACHE_HIT", latency
        
        # 2. Cache miss - query database
        start = time.time()
        with self.db_engine.connect() as conn:
            result = conn.execute(text(query))
            # Convert rows to list of dicts
            results = [dict(row._mapping) for row in result]
        latency = (time.time() - start) * 1000
        
        # 3. Store in cache
        if results:
            self.cache.set(cache_key, json.dumps(results, default=str), ttl)
        
        return results, "CACHE_MISS", latency
    
    def invalidate_query(self, query: str) -> bool:
        """
        Invalidate cached query result.
        
        Args:
            query: SQL query string to invalidate
        
        Returns:
            True if cache entry was deleted, False otherwise
        """
        cache_key = self._generate_cache_key(query)
        return self.cache.delete(cache_key)
    
    def close(self):
        """Close database and cache connections."""
        self.db_engine.dispose()
        self.cache.close()

# Example usage
if __name__ == "__main__":
    # Initialize cache-aside handler
    cache = CacheAside()
    
    # Example query
    query = """
        SELECT 
            airline_id,
            iata,
            airlinename,
            base_airport
        FROM airline
        WHERE airline_id = 1
    """
    
    print("=" * 60)
    print("Cache-Aside Pattern Demo")
    print("=" * 60)
    
    # First execution (cache miss)
    print("\n1. First execution (should be CACHE_MISS ❌):")
    results, source, latency = cache.execute_query(query)
    print(f"   Source: {source}")
    print(f"   Latency: {latency:.3f} ms")
    print(f"   Results: {results}")
    
    # Second execution (cache hit)
    print("\n2. Second execution (should be CACHE_HIT ✅):")
    results, source, latency = cache.execute_query(query)
    print(f"   Source: {source}")
    print(f"   Latency: {latency:.3f} ms")
    print(f"   Results: {results}")
    
    # Force refresh
    print("\n3. Force refresh (bypasses cache ⏭️):")
    results, source, latency = cache.execute_query(query, force_refresh=True)
    print(f"   Source: {source}")
    print(f"   Latency: {latency:.3f} ms")
    
    # Invalidate cache
    print("\n4. Invalidating cache...")
    invalidated = cache.invalidate_query(query)
    print(f"   Cache invalidated: {invalidated}")
    
    # Query after invalidation
    print("\n5. Query after invalidation (should be CACHE_MISS ❌):")
    results, source, latency = cache.execute_query(query)
    print(f"   Source: {source}")
    print(f"   Latency: {latency:.3f} ms")
    
    # Cleanup
    cache.close()
    print("\n" + "=" * 60)
```

</details>

```bash
uv run python samples/demo_cache_aside.py
```

![What the program returns: Cached answers hit; empty results still miss](/static/diagrams/lessons/05-caching/prove-the-hit-rate/step-02.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
…
🔍 Query 12: Get passenger with details by ID
…
   Source: CACHE_HIT    | Latency:   10.23 ms
…
   Source: CACHE_HIT    | Latency:    0.16 ms
…
🔍 Query 14: Get airport with geographic details by IATA
…
   Source: CACHE_HIT    | Latency:    0.12 ms
…
   Source: CACHE_HIT    | Latency:    0.17 ms
…
🔍 Query 6b: All distinct flights from JFK
…
   Source: CACHE_HIT    | Latency:    0.24 ms
…
   Source: CACHE_HIT    | Latency:    0.13 ms
…
🔍 Query 10: Find passengers by country
…
   Source: CACHE_HIT    | Latency:    0.13 ms
…
   Source: CACHE_HIT    | Latency:    0.11 ms
…
🔍 Query 3: Upcoming flights for passenger with full details
…
   Source: CACHE_MISS   | Latency:    5.08 ms
…
   Source: CACHE_MISS   | Latency:    0.62 ms
…
🔍 Query 4: Flight manifest for flight 115
…
   Source: CACHE_HIT    | Latency:    0.17 ms
…
   Source: CACHE_HIT    | Latency:    0.13 ms
…
🔍 Query 10: Recent bookings with full geographic details
…
   Source: CACHE_MISS   | Latency:    0.64 ms
…
   Source: CACHE_MISS   | Latency:    0.49 ms
…
   Source: CACHE_HIT    | Latency:    0.25 ms
…
   Source: CACHE_HIT    | Latency:    0.12 ms
…
   Source: CACHE_MISS   | Latency:    0.72 ms
…
```

</details>

```bash
INFO stats
```

![What INFO does: 15 hits and 8 misses: the empty results miss on every run](/static/diagrams/lessons/05-caching/prove-the-hit-rate/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
…
keyspace_hits:15
keyspace_misses:8
…
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/prove-the-hit-rate/02.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/prove-the-hit-rate/02.mp4)

[Watch INFO in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/prove-the-hit-rate&step=3)

</details>

Even with every non-empty answer cached, the hit rate is 15 / 23, about 65%: the queries with an empty result are never cached. Caching the empty answer too, with a short TTL, is called negative caching; it protects the database from requests for data that does not exist.

4. Delete one cached answer, as an expiry or an eviction would:

```bash
UNLINK baseline:attendee:query:b8c411d453aaf3704182d6251d35aea793131b99252afe1d91df703c00469131
```

![What UNLINK does: Query 12's answer is gone](/static/diagrams/lessons/05-caching/prove-the-hit-rate/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/prove-the-hit-rate/03.mp4" aria-label="Valkey Admin sending UNLINK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch UNLINK in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/prove-the-hit-rate/03.mp4)

[Watch UNLINK in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/prove-the-hit-rate&step=4)

</details>

```bash
uv run python samples/demo_cache_aside.py
```

![What the program returns: Query 12 misses once: its answer was deleted](/static/diagrams/lessons/05-caching/prove-the-hit-rate/step-05.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
…
🔍 Query 12: Get passenger with details by ID
…
   Source: CACHE_MISS   | Latency:    4.67 ms
…
   Source: CACHE_HIT    | Latency:    0.13 ms
…
🔍 Query 14: Get airport with geographic details by IATA
…
   Source: CACHE_HIT    | Latency:    0.12 ms
…
   Source: CACHE_HIT    | Latency:    0.10 ms
…
🔍 Query 6b: All distinct flights from JFK
…
   Source: CACHE_HIT    | Latency:    0.23 ms
…
   Source: CACHE_HIT    | Latency:    0.12 ms
…
🔍 Query 10: Find passengers by country
…
   Source: CACHE_HIT    | Latency:    0.12 ms
…
   Source: CACHE_HIT    | Latency:    0.10 ms
…
🔍 Query 3: Upcoming flights for passenger with full details
…
   Source: CACHE_MISS   | Latency:    1.00 ms
…
   Source: CACHE_MISS   | Latency:    0.53 ms
…
🔍 Query 4: Flight manifest for flight 115
…
   Source: CACHE_HIT    | Latency:    0.14 ms
…
   Source: CACHE_HIT    | Latency:    0.12 ms
…
🔍 Query 10: Recent bookings with full geographic details
…
   Source: CACHE_MISS   | Latency:    0.54 ms
…
   Source: CACHE_MISS   | Latency:    0.44 ms
…
   Source: CACHE_HIT    | Latency:    0.22 ms
…
   Source: CACHE_HIT    | Latency:    0.11 ms
…
   Source: CACHE_MISS   | Latency:    0.65 ms
…
```

</details>

## Check

Since the reset, two runs: 14 more hits and 9 more misses, one more miss than the first run because of the deleted answer:

```bash
INFO stats
```

<details class="vk-expand"><summary>Expected response</summary>

```text
…
keyspace_hits:29
keyspace_misses:17
…
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/prove-the-hit-rate/04.mp4" aria-label="Valkey Admin sending INFO and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch INFO in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/prove-the-hit-rate/04.mp4)

</details>

## Why it works

`keyspace_hits` and `keyspace_misses` count every read command that looked up a key, on the whole server, since the last `CONFIG RESETSTAT` or restart. That is why this module uses its own cache server: on a shared server the counters mix every application. A real application usually also counts hits and misses itself, per cache, as the demo does.

## Next

[4. Write-through](../4-write-through/)
