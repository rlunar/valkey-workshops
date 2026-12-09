---
title: Sessions
sidebar:
  order: 700
---

![Module 06: Sessions. Shared session state that expires on time](/static/img/heroes/06-sessions.svg)

A signed-in user keeps a laptop, a phone and a tablet open at once, and the app runs on several web servers behind a load balancer. In 5 short lessons (about 0.5 hours) you keep every session in Valkey: a hash per session that expires after inactivity, short-lived tokens with their own TTL, a set per user to sign out everywhere, and a Flask app whose sessions live in Valkey.

**Level:** 200 · **Before you start:** [Getting started](../00-getting-started/), lesson 4 (Valkey Admin), and for lesson 5 [Caching](../05-caching/), lesson 1 (the `baseline-cache` project) · **Server:** `valkey-cache` (Valkey 9.2, `127.0.0.1:6379`)

## Architecture

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/06-sessions/architecture" title="Laptop and phone reach different web servers, which share session hashes and a per-user set in valkey-cache" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/06-sessions/architecture">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
@@MERMAID:architecture@@
```

</details>

## Lessons

| Lesson | You can | Time |
| --- | --- | --- |
| [1. Sessions as hashes with a TTL](1-sessions-as-hashes/) | Store a signed-in user's session as a Valkey hash that expires on its own, and change one field without rewriting the rest | 7 min |
| [2. Sliding expiration](2-sliding-expiration/) | Keep a session alive while the user is active, never revive a session that already ended, and refresh a string session in one command | 7 min |
| [3. Per-field expiration for short-lived tokens](3-per-field-expiration/) | Keep a short-lived token or one-time code inside the session hash, with its own TTL, and use it exactly once | 8 min |
| [4. Sign out everywhere](4-sign-out-everywhere/) | List a user's sessions on every device, sign out one device, and sign out all of them in one atomic step | 8 min |
| [5. A Flask session backend](5-flask-session-backend/) | Run a Flask app whose sessions live in Valkey, sign in and out, and inspect what the framework stores | 8 min |

Every key the lessons write starts with `web:`; lesson 4 deletes them. The Flask app in lesson 5 deletes its own session when you sign out.
