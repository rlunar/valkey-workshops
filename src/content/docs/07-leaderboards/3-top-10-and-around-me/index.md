---
title: 3. Top 10 and the players around you
sidebar:
  order: 830
---

## Outcome

You can read the top of the board, a player's rank, and the players just above and below them.

**Time:** 9 minutes

## Real-life use case

A player wants two lists: the leaders, and the people they can actually catch. Both are ranges of the same sorted set, read by rank in O(log N), however many players there are.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/top-10-and-around-me" title="ZRANGE 0 9 REV reads the top 10; ZREVRANK gives your rank; ZRANGE around that rank gives your neighbours" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/07-leaderboards/top-10-and-around-me">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    board[("game:{h1}:board<br/>1,001 members")]
    top[["Top 10<br/>ZRANGE 0 9 REV"]]
    rank[["Your rank<br/>ZREVRANK"]]
    near[["Around you<br/>rank ± 2"]]
    board -->|"range"| top
    board -->|"rank"| rank
    rank -->|"range"| near
```

</details>

## Do it

1. The game server reads these once a second for every player connected. `Board.top` and `Board.around`:

```python
reply = await self.client.custom_command(["ZRANGE", key, "0", str(count - 1), "REV", "WITHSCORES"])
rank = await self.client.custom_command(["ZREVRANK", key, member])     # 0 = first
start = max(0, int(rank) - span)
reply = await self.client.custom_command(["ZRANGE", key, str(start), str(int(rank) + span), "REV", "WITHSCORES"])
```

2. Open a console on the Cache connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection (the Valkey Bundle on port 16379, from [Getting started](../../00-getting-started/)) and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me.mp4). Recorded with rrweb on the workshop instance.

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
ZRANGE game:{h1}:board 0 9 REV
```

![What ZRANGE does: The top 10, highest first](/static/diagrams/lessons/07-leaderboards/top-10-and-around-me-commands/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "bot:0780"
 2) "bot:0177"
 3) "bot:0242"
 4) "bot:0747"
 5) "bot:0570"
 6) "bot:0236"
 7) "bot:0942"
 8) "bot:0141"
 9) "bot:0036"
10) "bot:0113"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me/01.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me/01.mp4)

</details>

Valkey Admin does not display `WITHSCORES` replies, so this lesson reads members and scores separately; valkey-cli shows both with `WITHSCORES`.

```bash
ZREVRANK game:{h1}:board human:you
```

![What ZREVRANK does: Your rank, counted from 0 at the top](/static/diagrams/lessons/07-leaderboards/top-10-and-around-me-commands/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 509
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me/02.mp4" aria-label="Valkey Admin sending ZREVRANK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREVRANK in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me/02.mp4)

</details>

Add 1 for the rank the game shows. `ZRANK` counts from the bottom instead.

```bash
ZREVRANK game:{h1}:board human:you WITHSCORE
```

![What ZREVRANK does: The rank and the score in one command (Valkey 7.2 and later)](/static/diagrams/lessons/07-leaderboards/top-10-and-around-me-commands/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) (integer) 513
2) "72.99999783"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me/03.mp4" aria-label="Valkey Admin sending ZREVRANK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREVRANK in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me/03.mp4)

</details>

3. Your neighbours need your rank first, then a range around it. A Lua script does both in one atomic step, so the board cannot move in between:

```bash
EVAL "local r = server.call('ZREVRANK', KEYS[1], ARGV[1]) if not r then return {} end return server.call('ZRANGE', KEYS[1], math.max(r - 2, 0), r + 2, 'REV')" 1 game:{h1}:board human:you
```

![What EVAL does: The two players above you, you, and the two below](/static/diagrams/lessons/07-leaderboards/top-10-and-around-me-commands/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "bot:0644"
2) "bot:0731"
3) "human:you"
4) "bot:0995"
5) "bot:0417"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me/04.mp4" aria-label="Valkey Admin sending EVAL and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch EVAL in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me/04.mp4)

</details>

```bash
ZRANGE game:{h1}:board (200 -inf BYSCORE REV LIMIT 0 5
```

![What ZRANGE does: Ranges by score too: the five best below a population of 200](/static/diagrams/lessons/07-leaderboards/top-10-and-around-me-commands/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
1) "bot:0780"
2) "bot:0242"
3) "bot:0177"
4) "bot:0141"
5) "bot:0236"
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me/05.mp4" aria-label="Valkey Admin sending ZRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me/05.mp4)

</details>

With `BYSCORE REV` the range goes from the high bound to the low one; `(` excludes the bound. If nobody is near 200 yet, the reply is the top of the board.

## Check

Every player's rank is one command away:

```bash
ZREVRANK game:{h1}:board bot:0001
```

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 960
```

<video class="vk-video" src="/static/recordings/lessons/07-leaderboards/top-10-and-around-me/06.mp4" aria-label="Valkey Admin sending ZREVRANK and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch ZREVRANK in Valkey Admin as a video (MP4)](/static/recordings/lessons/07-leaderboards/top-10-and-around-me/06.mp4)

</details>

## Why it works

Ranges by rank and ranks themselves are O(log N) because each level of the sorted set's skip list records how many members it skips. That is what lets the game show every player's rank once a second without sorting 1,001 players, and it stays that cheap at 100,000 (lesson 7). `REV` reads from the highest score; `BYSCORE` ranges by score instead of rank, with `(` for exclusive bounds and `LIMIT` for paging.

## Next

[4. Daily and seven-day boards](../4-daily-and-weekly-boards/)
