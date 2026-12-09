---
title: "6. Strings: SET, APPEND and byte ranges"
sidebar:
  order: 260
---

## Outcome

You can tell `SET` and `APPEND` apart, edit part of a string in place, see how Valkey stores it, and store binary bytes.

**Time:** 7 minutes

## Real-life use case

Media services store thumbnails, protobuf messages and compressed payloads next to text. Strings are binary-safe up to 512 MB, and knowing how they are stored explains why a small counter costs less memory than a long text, and why appending beats rewriting.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings" title="The tagline string as byte cells: APPEND adds bytes at the end and SETRANGE overwrites four of them" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings">Open the animated diagram on its own page</a> (one step per command in this lesson)</figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart TD
    s1["SET ds:views:movie:27205 12345<br/>→ OK"]
    s2["OBJECT ENCODING ds:views:movie:27205<br/>→ 'int'"]
    s3["SET ds:tagline:603 'Welcome to the Real World'<br/>→ OK"]
    s4["OBJECT ENCODING ds:tagline:603<br/>→ 'embstr'"]
    s5["APPEND ds:tagline:603 '. Free your mind and the rest will follow.'<br/>→ (integer) 67"]
    s6["OBJECT ENCODING ds:tagline:603<br/>→ 'raw'"]
    s7["STRLEN ds:tagline:603<br/>→ (integer) 67"]
    s8["GETRANGE ds:tagline:603 0 13<br/>→ 'Welcome to the'"]
    s9["SETRANGE ds:tagline:603 15 'real'<br/>→ (integer) 67"]
    s10["GETRANGE ds:tagline:603 0 24<br/>→ 'Welcome to the real World'"]
    s11["SET ds:poster:603:magic '\x89PNG\r\n\x1a\n'<br/>→ OK"]
    s12["STRLEN ds:poster:603:magic<br/>→ (integer) 8"]
    s13["SET ds:tagline:604 'Welcome to the Desert of the Real'<br/>→ OK"]
    s14["LCS ds:tagline:603 ds:tagline:604<br/>→ 'Welcome to the eer  the el'"]
    s15["LCS ds:tagline:603 ds:tagline:604 LEN<br/>→ (integer) 26"]
    s1 --> s2
    s2 --> s3
    s3 --> s4
    s4 --> s5
    s5 --> s6
    s6 --> s7
    s7 --> s8
    s8 --> s9
    s9 --> s10
    s10 --> s11
    s11 --> s12
    s12 --> s13
    s13 --> s14
    s14 --> s15
```

</details>

## Do it

1. Open a console on the Workshop connection.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

In Valkey Admin (`/proxy/8082/` after your `.cloudfront.net` address), open the **Workshop** connection and choose **Send Command** (the `>_` icon). Paste one command at a time and choose **Send**.

<details class="vk-expand"><summary>Recording: this lesson in Valkey Admin</summary>

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings.mp4" aria-label="Valkey Admin Send Command running each command of this lesson in order" width="800" muted loop playsinline controls preload="none"></video>

[Watch it as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings.mp4). Recorded with rrweb on the workshop instance.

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

Paste one command at a time at the prompt.

</div>

</div>

2. Store a number and short text, and check how each is stored:

```bash
SET ds:views:movie:27205 12345
```

![What SET does: A whole number is stored as an integer](/static/diagrams/lessons/01-data-structures/string-encodings/step-01.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/01.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/01.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=1)

</details>

```bash
OBJECT ENCODING ds:views:movie:27205
```

![What OBJECT does: int: the number fits in the key's value pointer](/static/diagrams/lessons/01-data-structures/string-encodings/step-02.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"int"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/02.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/02.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=2)

</details>

```bash
SET ds:tagline:603 "Welcome to the Real World"
```

![What SET does: SET writes 25 bytes, replacing any old value](/static/diagrams/lessons/01-data-structures/string-encodings/step-03.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/03.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/03.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=3)

</details>

```bash
OBJECT ENCODING ds:tagline:603
```

![What OBJECT does: embstr: up to 44 bytes share one allocation with the header](/static/diagrams/lessons/01-data-structures/string-encodings/step-04.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"embstr"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/04.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/04.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=4)

</details>

3. Add bytes at the end instead of rewriting the value:

```bash
APPEND ds:tagline:603 ". Free your mind and the rest will follow."
```

![What APPEND does: APPEND adds 42 bytes at the end and returns the new length](/static/diagrams/lessons/01-data-structures/string-encodings/step-05.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 67
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/05.mp4" aria-label="Valkey Admin sending APPEND and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch APPEND in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/05.mp4)

[Watch APPEND in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=5)

</details>

```bash
OBJECT ENCODING ds:tagline:603
```

![What OBJECT does: Past 44 bytes the value gets its own buffer: raw](/static/diagrams/lessons/01-data-structures/string-encodings/step-06.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"raw"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/06.mp4" aria-label="Valkey Admin sending OBJECT and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch OBJECT in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/06.mp4)

[Watch OBJECT in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=6)

</details>

```bash
STRLEN ds:tagline:603
```

![What STRLEN does: STRLEN returns the length in bytes](/static/diagrams/lessons/01-data-structures/string-encodings/step-07.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 67
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/07.mp4" aria-label="Valkey Admin sending STRLEN and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch STRLEN in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/07.mp4)

[Watch STRLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=7)

</details>

4. Read and overwrite a byte range. Offsets start at 0 and the end offset is included:

```bash
GETRANGE ds:tagline:603 0 13
```

![What GETRANGE does: GETRANGE reads bytes 0 to 13](/static/diagrams/lessons/01-data-structures/string-encodings/step-08.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Welcome to the"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/08.mp4" aria-label="Valkey Admin sending GETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/08.mp4)

[Watch GETRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=8)

</details>

```bash
SETRANGE ds:tagline:603 15 "real"
```

![What SETRANGE does: SETRANGE overwrites 4 bytes from offset 15; the length stays 67](/static/diagrams/lessons/01-data-structures/string-encodings/step-09.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 67
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/09.mp4" aria-label="Valkey Admin sending SETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/09.mp4)

[Watch SETRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=9)

</details>

```bash
GETRANGE ds:tagline:603 0 24
```

![What GETRANGE does: Only the four bytes changed](/static/diagrams/lessons/01-data-structures/string-encodings/step-10.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Welcome to the real World"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/10.mp4" aria-label="Valkey Admin sending GETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/10.mp4)

[Watch GETRANGE in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=10)

</details>

5. Store the 8-byte signature that starts every PNG file.

<div class="vk-tabs">

<div class="vk-tab" data-id="browser" data-label="Browser">

Valkey Admin drops each backslash, so `\x89` arrives as the three characters `x89` and `STRLEN` returns 12 instead of 8. Run this step in the CLI tab.

</div>

<div class="vk-tab" data-id="cli" data-label="CLI">

`valkey-cli` turns `\x89`, `\r` and `\n` inside double quotes into single bytes:

```bash
SET ds:poster:603:magic "\x89PNG\r\n\x1a\n"
```

![What SET does: any bytes are allowed, 8 bytes, most of them not printable](/static/diagrams/lessons/01-data-structures/string-encodings/step-11.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

[Watch the binary value in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=11)

</details>

```bash
STRLEN ds:poster:603:magic
```

![What STRLEN does: the value is 8 bytes long](/static/diagrams/lessons/01-data-structures/string-encodings/step-12.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 8
```

[Watch STRLEN in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=12)

</details>

</div>

</div>

6. Compare two taglines with `LCS` (longest common subsequence), for example to find near-duplicate titles:

```bash
SET ds:tagline:604 "Welcome to the Desert of the Real"
```

![What SET does: A second tagline](/static/diagrams/lessons/01-data-structures/string-encodings/step-13.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
OK
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/11.mp4" aria-label="Valkey Admin sending SET and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch SET in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/11.mp4)

[Watch SET in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=13)

</details>

```bash
LCS ds:tagline:603 ds:tagline:604
```

![What LCS does: LCS returns the longest sequence of bytes both strings contain in order, not necessarily next to each other](/static/diagrams/lessons/01-data-structures/string-encodings/step-14.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
"Welcome to the eer  the el"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/12.mp4" aria-label="Valkey Admin sending LCS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LCS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/12.mp4)

[Watch LCS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=14)

</details>

```bash
LCS ds:tagline:603 ds:tagline:604 LEN
```

![What LCS does: LEN returns only its length](/static/diagrams/lessons/01-data-structures/string-encodings/step-15.svg)

<details class="vk-expand"><summary>Expected response</summary>

```text
(integer) 26
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/13.mp4" aria-label="Valkey Admin sending LCS and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch LCS in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/13.mp4)

[Watch LCS in the diagram](/static/diagrams/kit/index.html?scene=lessons/01-data-structures/string-encodings&step=15)

</details>

## Check

The four overwritten bytes:

```bash
GETRANGE ds:tagline:603 15 18
```

<details class="vk-expand"><summary>Expected response</summary>

```text
"real"
```

<video class="vk-video" src="/static/recordings/lessons/01-data-structures/string-encodings/14.mp4" aria-label="Valkey Admin sending GETRANGE and showing the response" width="800" muted loop playsinline controls preload="none"></video>

[Watch GETRANGE in Valkey Admin as a video (MP4)](/static/recordings/lessons/01-data-structures/string-encodings/14.mp4)

</details>

## Why it works

`LCS` compares the bytes on the server, so only the result travels. `SET` always replaces the whole value; `APPEND` and `SETRANGE` change only the bytes they name, so a growing log line or a fixed-width record does not need a read and a full rewrite. A whole number is stored inside the value pointer (`int`); up to 44 bytes, the header and the text share one allocation (`embstr`); longer or modified text gets its own buffer (`raw`). Values are bytes, so an image goes in with one `SET` from any client library; keep values to kilobytes, because a large value blocks the server while it is copied.

## Next

[7. Hashes: objects](../7-hashes/)
