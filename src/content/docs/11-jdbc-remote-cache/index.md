---
title: AWS JDBC Wrapper remote cache
sidebar:
  order: 1200
---

![Module 11: AWS JDBC Wrapper remote cache. Cache SQL results without changing queries](/static/img/heroes/11-jdbc-remote-cache.svg)

A Java service with hundreds of queries cannot get a cache-aside call at every call site overnight. The [AWS Advanced JDBC Wrapper](https://github.com/aws/aws-advanced-jdbc-wrapper)'s remote query cache plugin caches a SELECT's result set in Valkey when the SQL carries a `/* CACHE_PARAM(ttl=…) */` hint, with no other change in the code. In 5 short lessons (about 0.5 hours) you set it up, run a basic example and a demo app, and inspect and invalidate what it caches.

**Level:** 300 · **Before you start:** [Getting started](../00-getting-started/), lessons 4 and 6, and [Caching](../05-caching/), lesson 1 (the `baseline-cache` project and the Cache connection) · **Servers:** `valkey-cache` (`127.0.0.1:6379`), MariaDB (`127.0.0.1:3306`) · **Java:** Amazon Corretto 25, Maven, Gradle (wrapper)

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/architecture" title="A Java service sends SQL through the JDBC Wrapper; hinted queries are answered from valkey-cache on a hit and from MariaDB on a miss" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. How the plugin caches query results](1-how-the-plugin-caches/) | Explain how the AWS Advanced JDBC Wrapper's remote query cache plugin caches a SELECT in Valkey, and which queries it caches | 6 min |
| [2. Set up Java and the wrapper](2-setup/) | Check the Java and Maven versions, see which JDBC Wrapper and Valkey GLIDE versions the sample uses, and compile it | 7 min |
| [3. A basic example](3-basic-example/) | Cache a SELECT through the JDBC Wrapper with one SQL hint, see the miss and the hit, and find the cached result set in Valkey | 8 min |
| [4. The demo app](4-demo-app/) | Run a Spring Boot app that runs the same query directly and through the plugin, and compare the latencies in a browser or with its API | 8 min |
| [5. Inspect and invalidate cached results](5-inspect-and-invalidate/) | Find the plugin's entries in Valkey, see that a new TTL hint does not change a cached entry, and invalidate entries by deleting them | 7 min |

The programs are in `/home/ubuntu/workshop/cache_me_if_you_can`. The plugin's keys are binary hashes without a `:`; lesson 5 deletes them.
