---
title: 2. Cache-aside
sidebar:
  order: 620
---

## Outcome

You can cache SQL results with cache-aside: read Valkey first, fall back to the database on a miss, and store the answer with a TTL.

**Time:** 8 minutes

## Real-life use case

Most application caches are cache-aside, also called lazy loading: the application, not the database, decides what to cache, and only data that someone reads gets cached. The flight-status pages of the airline app work this way.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside" title="Cache-aside: GET from Valkey; on a miss, run the SQL and SET the answer with a TTL; the next GET is a hit" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["uv run python samples/demo_cache_aside.py --flush"]
    s2["SCAN 0 MATCH baseline:attendee:query:* COUNT 1000<br/>→ 2 items"]
    s3["TTL baseline:attendee:query:d03c6a441d8d670ae6dc67af616a65d58bd53954ed056d8095e154c055163747<br/>→ (integer) 3597"]
    s4["GET baseline:attendee:query:d03c6a441d8d670ae6dc67af616a65d58bd53954ed056d8095e154c055163747<br/>→ '[{'book_ref': 'WBK39Y', 'book_date…"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
```

</details>

**In time order**

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside-sequence" title="The first read misses and fills the cache; the second read is answered by Valkey alone" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside-sequence">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid sequence diagram</summary>

```mermaid
sequenceDiagram
    participant app as App
    participant valkey as valkey-cache
    participant db as PostgreSQL
    Note over app,db: first read: a miss
    app->>valkey: GET …:query:d03c…
    valkey-->>app: (nil)
    Note left of app: about 20 ms
    app->>db: SELECT … WHERE b.book_ref = 'WBK39Y'
    db-->>app: 2 rows
    app->>valkey: SET …:query:d03c… <json> EX 3600
    valkey-->>app: OK
    Note over app,db: second read: a hit
    Note left of app: under 1 ms
    app->>valkey: GET …:query:d03c…
    valkey-->>app: <json>
```

</details>

## Do it

1. Read how the program caches. `CacheAside.execute_query()` in `daos/cache_aside.py` is the whole pattern:

| Step | Code | Valkey command |
| --- | --- | --- |
| key | `_generate_cache_key(query)`: `query:` + the SHA-256 of the SQL text | |
| 1. read | `self.cache.get(cache_key)` | `GET baseline:attendee:query:<sha256>` |
| 2. miss | `conn.execute(text(query))` on PostgreSQL | |
| 3. fill | `self.cache.set(cache_key, json.dumps(results), ttl)` | `SET … EX 3600` |

The core lines:

```python
cached_data = self.cache.get(cache_key)              # 1. try the cache
if cached_data:
    return json.loads(cached_data), "CACHE_HIT", latency
with self.db_engine.connect() as conn:                # 2. miss: ask the database
    results = [dict(row._mapping) for row in conn.execute(text(query))]
self.cache.set(cache_key, json.dumps(results, default=str), ttl)   # 3. keep the answer
```

`samples/demo_cache_aside.py` runs six queries of growing complexity through it, each twice.

<!-- source: workshops/baseline-cache/daos/cache_aside.py -->

<details class="vk-expand"><summary>Complete implementation · daos/cache_aside.py, used by samples/demo_cache_aside.py</summary>

```python showLineNumbers
"""
Cache-Aside / Lazy Loading Pattern Implementation

Reads the PostgreSQL airline database (DB_* settings) and caches the
results in Valkey (VALKEY_* settings).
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
        SELECT airport_code, airport_name, city, country, timezone
        FROM airports
        WHERE airport_code = 'JFK'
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
uv run python samples/demo_cache_aside.py --flush
```

![What the program returns: Each query misses once, then hits](/static/diagrams/lessons/05-caching/cache-aside/step-01.svg)

<details class="vk-expand"><summary>Expected output</summary>

```text
…
🧹 Flushing cache...
…
✓ Cache flushed successfully
…
🔍 Query 1: A booking and its tickets by reference
…
   Source: CACHE_MISS   | Latency:   18.84 ms
…
   Source: CACHE_HIT    | Latency:    0.27 ms
…
🔍 Query 2: An airport by its code
…
   Source: CACHE_MISS   | Latency:    1.76 ms
…
   Source: CACHE_HIT    | Latency:    0.15 ms
…
🔍 Query 3: Destinations from JFK by number of flights
…
   Source: CACHE_MISS   | Latency:   13.83 ms
…
   Source: CACHE_HIT    | Latency:    0.29 ms
…
🔍 Query 4: Fare classes on route PG0231
…
   Source: CACHE_MISS   | Latency:   97.83 ms
…
   Source: CACHE_HIT    | Latency:    0.23 ms
…
🔍 Query 5: Upcoming flights of a passenger who has none
…
   Source: CACHE_MISS   | Latency: 1280.10 ms
…
   Source: CACHE_MISS   | Latency: 1274.07 ms
…
🔍 Query 6: Passenger manifest of flight 115
…
   Source: CACHE_MISS   | Latency:    5.31 ms
…
   Source: CACHE_HIT    | Latency:    0.21 ms
…
🔍 Query 7: Passengers departing on the current day
…
   Source: CACHE_MISS   | Latency:  356.82 ms
…
   Source: CACHE_HIT    | Latency:    0.25 ms
…
🔍 Testing cache invalidation
…
   Source: CACHE_MISS   | Latency:    1.18 ms
…
   Source: CACHE_HIT    | Latency:    0.20 ms
…
   Source: CACHE_MISS   | Latency:    0.85 ms
…
```

</details>

Your latencies differ. A miss pays the SQL, from about a millisecond for a lookup by key to more than a second for a scan of the 21 million tickets; a hit pays one `GET`, a fraction of a millisecond. `--flush` deletes only the keys under `CACHE_KEY_PREFIX` first. Query 5 misses every time: the passenger has no flight after `bookings.now()`, the result is empty, and `execute_query()` stores only non-empty results (`if results:`). Every request for it scans the tickets again. Lesson 3 measures what that costs.

2. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Cache** connection (lesson 1 adds it) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/05-caching/cache-aside.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/05-caching/cache-aside.mp4). Recorded with rrweb on the workshop instance.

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

3. Find the cached answers. Each key is the hash of one SQL text:

```bash
SCAN 0 MATCH baseline:attendee:query:* COUNT 1000
```

![What SCAN does: One key per distinct SQL text](/static/diagrams/lessons/05-caching/cache-aside/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "0"
2) 1) "baseline:attendee:query:d03c6a441d8d670ae6dc67af616a65d58bd53954ed056d8095e154c055163747"
   2) "baseline:attendee:query:4620d7a3eccf8d809af937f552318d13a6f6e75bb4c69e48c75876aa195dc70b"
   3) "baseline:attendee:query:71d9f5e76bcf8afa83c4de3d0ac847b9008819345f62e342524a9664d1e2c104"
   4) "baseline:attendee:query:e6dce1b3cc7bbcd6df8e3287839e400cf4a389391d384771382c23959b09187c"
   5) "baseline:attendee:query:6f19cfcb4a5a0ca8235e5dcfab990c1b0114c7cccbbd743c9ee50085a8e40611"
   6) "baseline:attendee:query:9105a52ffc5d80bbaf7c0a6fd5cfb90039ce1bfeb88f75befd7205f7a7921809"
   7) "baseline:attendee:query:f32ddf7245b997d56f1912b9bfc1735867474fb98de70f16941f0e24b255ffcc"
   8) "baseline:attendee:query:8a52c8162f85633ce90ce32d483202e0b1c161c720a408c65c2d7f9454b32e10"
   9) "baseline:attendee:query:dda1def633c1c570848593a1a8df561231e10507770aca47e7443ac504261132"
   10) "baseline:attendee:query:363f036e5a9c7de4f5d3828626c2692b5988150b07e29825509e84f22cf13a6d"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/cache-aside/01.mp4" aria-label="Valkey Admin sending SCAN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SCAN in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/cache-aside/01.mp4)

[Watch SCAN in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside&step=2)

</details>

4. Read one: query 1, booking `WBK39Y` and its two tickets.

```bash
TTL baseline:attendee:query:d03c6a441d8d670ae6dc67af616a65d58bd53954ed056d8095e154c055163747
```

![What TTL does: Each entry expires 3600 seconds after it was written](/static/diagrams/lessons/05-caching/cache-aside/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 3597
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/cache-aside/02.mp4" aria-label="Valkey Admin sending TTL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch TTL in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/cache-aside/02.mp4)

[Watch TTL in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside&step=3)

</details>

Your value is a little lower: the TTL counts down.

```bash
GET baseline:attendee:query:d03c6a441d8d670ae6dc67af616a65d58bd53954ed056d8095e154c055163747
```

![What GET does: The value is the result rows as JSON](/static/diagrams/lessons/05-caching/cache-aside/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"[{\"book_ref\": \"WBK39Y\", \"book_date\": \"2026-11-03 23:02:28.700786+00:00\", \"total_amount\": \"6000.00\", \"ticket_no\": \"0005452621879\", \"passenger_name\": \"Barry Wolf\", \"outbound\": true}, {\"book_ref\": \"WBK39Y\", \"book_date\": \"2026-11-03 23:02:28.700786+00:00\", \"total_amount\": \"6000.00\", \"ticket_no\": \"0005452621882\", \"passenger_name\": \"Barry Wolf\", \"outbound\": false}]"
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/cache-aside/03.mp4" aria-label="Valkey Admin sending GET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GET in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/cache-aside/03.mp4)

[Watch GET in the diagram](/static/diagrams/kit/index.html?scene=lessons/05-caching/cache-aside&step=4)

</details>

## Check

The entry stays until its TTL ends or someone deletes it:

```bash
EXISTS baseline:attendee:query:d03c6a441d8d670ae6dc67af616a65d58bd53954ed056d8095e154c055163747
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 1
```

<video class="vk-video" src="/static/recordings/lessons/05-caching/cache-aside/04.mp4" aria-label="Valkey Admin sending EXISTS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EXISTS in Valkey Admin as a video (MP4)](/static/recordings/lessons/05-caching/cache-aside/04.mp4)

</details>

## Why it works

Cache-aside caches only what is read, survives a cache outage (every read falls back to the database), and needs no change in the database. Its costs are the first read of each key, which is always a miss, and staleness: if the database row changes, the cached copy stays wrong until its TTL ends or the application deletes it (lesson 10). Hashing the SQL text gives each distinct query its own key; the same query with a different spacing is a different key.

## Next

[3. Prove the hit rate](../3-prove-the-hit-rate/)
