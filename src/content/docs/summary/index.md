---
title: Summary
sidebar:
  order: 9999
---

## Valkey workshops summary

Congratulations on exploring the Valkey Workshops! These hands-on labs teach you how to build reliable, high-performance, cost-optimized, and low-latency applications using Valkey.

---

## Available workshops

### Building high-performance architectures with Valkey data structures

**Level**: 200: Intermediate | **Duration**: 120 minutes | **Format**: Hands-on

Build five backend patterns across 16 lessons: String caching, Hash sessions, Sorted Set leaderboards, Pub/Sub eventing, and reliable List queues. Animated D3 walkthroughs explain application flows and logical structures. Benchmark real workloads and demonstrate expiry, offline subscribers, worker crashes, redelivery, and idempotency.

The [two-hour workshop](../01-data-structures/) includes its own local setup and runnable Python reference files.

### Cache me if you can, Valkey edition

**Level**: 400 – Expert | **Duration**: 120 minutes | **Format**: Hands-on, Interactive

This comprehensive workshop explores practical caching with Valkey through real-world use cases including database query optimization, API caching, semantic caching, session management, and real-time leaderboards.

#### What you learned

**Module 1: Why Caching is Important**
- Visualized caching benefits through the Airport App
- Understood database schema and query performance
- Analyzed latency and identified optimization opportunities

**Module 2: Common Caching Patterns**
- ✅ **Cache-Aside (Lazy Loading)** - Load data on demand, 6-530x faster
- ✅ **Write-Through** - Synchronous cache/DB updates for strong consistency
- ✅ **Write-Behind** - Asynchronous updates for maximum write performance (30-120x faster)

**Module 3: Anything That Can Be Queried Can Be Cached**
- ✅ **Weather API Caching** - 212x faster, 99% cost reduction for external APIs
- ✅ **GenAI Semantic Caching** - 45-400x faster, 55-80% token reduction using vector similarity

**Module 4: Advanced Caching Concepts**
- ✅ **Performance Testing** - Multi-threaded testing, 4,791 QPS with 75% cache hit rate
- ✅ **Use Case Identification** - Determine what to cache and when
- ✅ **Key Naming Strategies** - Hierarchical naming with `namespace:entity:identifier`
- ✅ **Eviction Policies** - LRU vs LFU for optimal memory management
- ✅ **Stampede Prevention** - Distributed locks with 99% API call reduction

**Module 5: Other Valkey Use Cases (Optional)**
- ✅ **Leaderboards** - Sorted Sets for real-time rankings, 930-5,217x faster than RDBMS
- ✅ **Session Store** - Ephemeral session management with Flask integration

**Module 6: JDBC Query Cache**
- ✅ **Automatic SQL Query Caching** - Cache query results via SQL hints with zero application code changes
- ✅ **Remote Query Cache Plugin** - AWS Advanced JDBC Wrapper intercepts queries and manages caching transparently
- ✅ **Visual Performance Comparison** - Interactive demo app comparing direct MariaDB vs cached query latency

---

## Performance improvements achieved

### Database query caching

| Query Complexity | Without Cache | With Cache | Improvement |
|-----------------|---------------|------------|-------------|
| Simple (2 tables) | 1.6-9.5ms | 0.2-0.5ms | 6-22x faster |
| Medium (4 tables + GROUP BY) | 3-4.4ms | 0.3-0.5ms | 8-10x faster |
| Advanced (7+ tables) | 122-126ms | 0.8-1.4ms | **87-143x faster** |

### External API caching

| Scenario | Without Cache | With Cache | Improvement |
|----------|---------------|------------|-------------|
| Weather API (10 cities) | 4.876s | 22.9ms | **212x faster** |
| API Cost Reduction | 12,000 calls/hour | ~4 calls/hour | **99.97% savings** |

### GenAI semantic caching

| Metric | Cache Miss (LLM) | Cache Hit | Improvement |
|--------|------------------|-----------|-------------|
| Latency | 2-20 seconds | 10-100ms | **45-400x faster** |
| Token Usage | ~5,000 tokens | 0 tokens | **100% reduction** |
| Cache Hit Rate | N/A | 55-80% | 55-80% fewer LLM calls |

### Leaderboard performance

| Query Type | RDBMS | Valkey Sorted Sets | Improvement |
|-----------|-------|-------------------|-------------|
| Top 10 by Flights | 634.64ms | 0.68ms | **930x faster** |
| Top 10 by Passengers | 1,983ms | 0.38ms | **5,217x faster** |
| Airport Rank Query | 678.50ms | 0.56ms | **1,203x faster** |

---

## Key concepts mastered

### Caching patterns

**Cache-Aside (Lazy Loading)**
- Application manages cache explicitly
- Data loaded on-demand
- Best for: Read-heavy workloads, infrequently changing data
- Trade-off: Initial request latency (cache miss)

**Write-Through**
- Synchronous writes to cache and database
- Strong consistency guaranteed
- Best for: Data requiring immediate consistency
- Trade-off: Slower writes (~50-200ms)

**Write-Behind (Write-Back)**
- Asynchronous database updates via queue
- Maximum write performance (~1.7ms)
- Best for: High write throughput, eventual consistency acceptable
- Trade-off: Temporary inconsistency window

### Advanced techniques

**Semantic Caching with Vector Embeddings**
- Uses 384-dimensional vectors to capture query meaning
- Matches similar queries (e.g., "JFK" ≈ "John F Kennedy")
- Similarity threshold: 0.70 (configurable)
- Three-layer architecture: exact match, semantic mapping, vector search

**Stampede Prevention**
- Distributed locks prevent cache stampedes
- Only one thread fetches data, others wait
- Exponential backoff for retry logic
- Result: 99% API call reduction, 48x faster response

**Eviction Policies**
- **LRU (Least Recently Used)**: Best for trending/time-sensitive data
- **LFU (Least Frequently Used)**: Best for stable access patterns
- Configure with `maxmemory-policy` and tune with [`maxmemory-samples`](https://valkey.io/topics/lru-cache/) or `lfu-decay-time`

**Key Naming Strategies**
- Hierarchical format: `namespace:entity:identifier:attribute`
- Examples: `weather:us:10001`, `flight:AA123:status`, `bookings:passenger:12345`
- Use SCAN (not KEYS) for production-safe pattern matching

### Valkey data structures

**Sorted Sets (ZSET)** - Leaderboards and Rankings
- O(log N) insertion and range queries
- Automatic sorting by score
- Perfect for: Real-time leaderboards, top N queries

**Hashes** - Session Storage
- Store multiple fields per key
- Efficient for: User sessions, object storage

**Lists** - Queues
- FIFO/LIFO operations
- Perfect for: Task queues, write-behind patterns

**Vector Similarity Search (VSS)**
- HNSW index for approximate nearest neighbor search
- Cosine similarity for semantic matching
- Perfect for: Semantic caching, recommendation systems

---

## Production-ready best practices

### TTL strategy

| Data Type | Recommended TTL | Rationale |
|-----------|----------------|-----------|
| Static reference data | 12-24 hours | Airports, airlines, countries |
| Semi-static data | 5-30 minutes | Flight schedules, weather |
| Dynamic data | 30-60 seconds | Inventory, live scores |
| Real-time data | 5-30 seconds | Flight status, leaderboards |

### Key design principles

1. **Hierarchical Naming**: `namespace:entity:identifier`
2. **Consistent Delimiters**: Use colons (`:`) as standard
3. **Environment Prefixes**: `prod:`, `dev:`, `staging:`
4. **Version Management**: `v1:`, `v2:` for schema evolution
5. **Temporal Keys**: Include timestamps for time-based data

### Monitoring metrics

**Target Values:**
- Cache hit rate: >80% (ideally >90%)
- Response time: <2ms for cache hits
- Eviction rate: <5% of total operations
- Memory usage: <80% of maxmemory
- Stampede prevention: >95% API call reduction

**Commands:**

```bash showLineNumbers
# Cache statistics
127.0.0.1:6379> INFO stats

# Memory usage
127.0.0.1:6379> INFO memory

# Slow operations
127.0.0.1:6379> SLOWLOG GET 10

# Key distribution
127.0.0.1:6379> SCAN 0 MATCH pattern:* COUNT 100
```

### When to use each pattern

**Use Cache-Aside When:**
- Read-heavy workloads (70%+ reads)
- Data doesn't change frequently
- Cache failures shouldn't break the app
- Fine-grained control over caching logic

**Use Write-Through When:**
- Strong consistency required
- Data must be immediately fresh
- Write-heavy with frequent reads
- Audit trails needed

**Use Write-Behind When:**
- Maximum write performance critical
- Eventual consistency acceptable
- High write throughput required
- Can tolerate temporary inconsistency

**Use Semantic Caching When:**
- LLM/GenAI applications
- Natural language queries
- High token costs
- Similar queries with different wording

**Use Sorted Sets When:**
- Real-time leaderboards
- Top N queries
- Score-based rankings
- Need O(log N) performance

---

## Cost savings analysis

### API caching example

**Scenario**: Weather app with 1,000 users checking every 5 minutes

**Without Cache:**
- 1,000 users × 12 checks/hour = 12,000 API calls/hour
- Cost: 12,000 × $0.001 = $12/hour = $288/day

**With Cache (15-minute TTL):**
- ~4 API calls/hour per location
- Cost: 4 × $0.001 = $0.004/hour = $0.096/day
- **Savings: 99.97% reduction = $287.90/day**

### LLM token reduction example

**Scenario**: NLP to SQL application with 10,000 queries/day

**Without Semantic Cache:**
- 10,000 queries × 5,000 tokens = 50M tokens/day
- Cost: 50M × $0.002/1K = $100/day

**With Semantic Cache (60% hit rate):**
- 4,000 LLM calls × 5,000 tokens = 20M tokens/day
- Cost: 20M × $0.002/1K = $40/day
- **Savings: 60% reduction = $60/day**

### Database load reduction

**Scenario**: E-commerce with 1,000 concurrent users

**Without Cache:**
- 1,000 users × 10 queries/min = 10,000 queries/min
- Database CPU: 95% (saturated)
- Error rate: 2% (timeouts)

**With Cache (80% hit rate):**
- 2,000 queries/min hit database
- Database CPU: 20%
- Error rate: 0%
- **Result: 80% database load reduction**

---

## Architecture patterns

### Complementary architecture

Valkey complements RDBMS, doesn't replace it:

```text
┌─────────────────────────────────────────────┐
│ Application Layer                           │
└─────────────────┬───────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
        ▼                   ▼
┌───────────────┐   ┌──────────────────┐
│ Valkey Cache  │   │ RDBMS (MySQL)    │
│               │   │                  │
│ • Fast reads  │   │ • Source of truth│
│ • Leaderboards│   │ • Complex queries│
│ • Sessions    │   │ • Transactions   │
│ • Queues      │   │ • Historical data│
└───────────────┘   └──────────────────┘
```

**RDBMS Role:**
- Source of truth for all data
- Complex queries and analytics
- ACID transactions
- Historical data and trends

**Valkey Role:**
- High-performance caching
- Real-time leaderboards
- Session management
- Message queues and pub/sub
- Offload RDBMS from read-heavy operations

---

## Next steps

### 1. Apply to your applications

Start with high-impact use cases:
- Identify slow database queries (>100ms)
- Find expensive external API calls
- Look for repeated computations
- Analyze read/write ratios

### 2. Set up monitoring

Track key metrics:
- Cache hit rate (target: >80%)
- Response times (target: <2ms for hits)
- Memory usage (target: <80% of maxmemory)
- Eviction rate (target: <5%)

### 3. Plan for production

Consider:
- **High Availability**: Valkey Sentinel for automatic failover
- **Scalability**: Valkey Cluster for horizontal scaling
- **Persistence**: RDB snapshots or AOF for durability
- **Security**: Authentication, TLS encryption, network isolation

### 4. Explore advanced features

- **Valkey Modules**: Extend functionality with custom modules
- **Lua Scripting**: Atomic operations with server-side scripts
- **Streams**: Event sourcing and time-series data
- **Pub/Sub**: Real-time messaging and notifications

---

## Resources

### Documentation
- [Valkey Official Documentation](https://valkey.io/docs/)
- [Valkey Commands Reference](https://valkey.io/commands/)

### Community
- [Valkey GitHub](https://github.com/valkey-io/valkey)
- [Valkey Community](https://valkey.io/community/)
- [Valkey Bundle demo](https://github.com/valkey-io/valkey-bundle-demo): a separate e-commerce app that uses Valkey Bundle vector search (further reading)

### Tools
- `valkey-cli` - Command-line interface
- `valkey-benchmark` - Performance testing tool
- `valkey-server` - Valkey server

---

## Troubleshooting quick reference

### Health checks

```bash showLineNumbers
# Valkey connectivity
valkey-cli ping
# Expected: PONG

# Database connectivity
mysqladmin -u user -p ping
# Expected: mysqld is alive

# Check Valkey info
valkey-cli INFO server
```

### Performance monitoring

```bash showLineNumbers
# Cache hit/miss ratios
127.0.0.1:6379> INFO stats
# Look for: keyspace_hits, keyspace_misses

# Memory usage
127.0.0.1:6379> INFO memory
# Look for: used_memory_human, maxmemory_human

# Slow operations (>10ms)
127.0.0.1:6379> SLOWLOG GET 10

# Current connections
127.0.0.1:6379> CLIENT LIST
```

### Maintenance operations

```bash showLineNumbers
# Clear all cache data (use with caution!)
127.0.0.1:6379> FLUSHALL ASYNC

# Clear specific database
127.0.0.1:6379> FLUSHDB ASYNC

# Memory optimization advice
127.0.0.1:6379> MEMORY DOCTOR

# Get memory usage for specific key
127.0.0.1:6379> MEMORY USAGE key_name

# Scan keys by pattern (production-safe)
127.0.0.1:6379> SCAN 0 MATCH pattern:* COUNT 100
```

### Common issues

**High Memory Usage:**
- Check eviction policy: `CONFIG GET maxmemory-policy`
- Review TTL settings: `TTL key_name`
- Analyze key distribution: `SCAN 0 COUNT 1000`

**Low Cache Hit Rate:**
- Review TTL configuration (may be too short)
- Check if data is being invalidated too frequently
- Verify cache warming strategy

**Slow Performance:**
- Check for slow commands: `SLOWLOG GET 10`
- Review O(N) operations (KEYS, SMEMBERS on large sets)
- Monitor memory fragmentation: `INFO memory`

---

## Key takeaways

🎯 **Caching is not one-size-fits-all** - Choose patterns based on your use case (read-heavy vs write-heavy, consistency requirements, latency tolerance)

⚡ **Performance matters** - Proper caching reduces latency by 6-5,217x depending on complexity

💰 **Cost optimization** - Caching reduces database load (80%+), API costs (99%+), and LLM tokens (55-80%)

🔧 **Production considerations** - Stampede prevention, eviction policies, key naming, and monitoring are critical

🚀 **Versatility** - Valkey is more than a cache: leaderboards, sessions, queues, pub/sub, semantic search

📊 **Measure everything** - Monitor cache hit rates, latency, memory usage, and eviction rates

🏗️ **Complementary architecture** - Valkey complements RDBMS, doesn't replace it

---

**🎉 Congratulations!** You've completed the Valkey Workshops and learned comprehensive caching strategies, from basic patterns to advanced optimization techniques. You're now equipped to build high-performance, cost-optimized applications with Valkey!
