---
title: 1. Prepare the lab
sidebar:
  order: 1710
---

## Outcome

You can start a Redis OSS 7.2 source with 20,000 test keys and an empty Valkey target, and run the verifier that every later lesson trusts.

**Time:** 9 minutes

## Real-life use case

Redis OSS 7.2 is the last Redis release under the BSD license; Valkey continues that code line, and every Valkey release from 7.2 to 9.2 reads Redis 7.2 data. A team moving a running deployment rehearses first, on a copy, with a check that compares every key, so the production run holds no surprises.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/prepare-the-lab" title="lab.sh starts redis-1 with test data and an empty valkey-1 on a private Docker network; the verifier compares them" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/prepare-the-lab">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    lab(["./lab.sh<br/>on the instance"])
    redis[("Redis OSS 7.2<br/>redis-1 … redis-6")]
    valkey[("Valkey 7.2 – 9.2<br/>valkey-1 … valkey-6")]
    verify["verify.py<br/>every key"]
    lab -->|"load"| redis
    lab -->|"up"| valkey
    redis -->|"source"| verify
    valkey -->|"target"| verify
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

The lab runs every server as an Alpine container on a private Docker network named `migration-lab`; nothing is published on the instance's network. The tools that read and write data (`valkey-cli`, RIOT, RedisShake, and the lab's Python scripts) run as containers on the same network.

| Topology | Redis OSS source | Valkey target |
| --- | --- | --- |
| `standalone` | `redis-1` | `valkey-1` |
| `sentinel` | primary `redis-1`, replica `redis-2`, Sentinels `redis-sentinel-1` to `-3` | `valkey-1`, `valkey-2` |
| `cluster` | 3 primaries and 3 replicas, `redis-1` to `redis-6` | `valkey-1` to `valkey-6` |

Four environment variables select the scenario:

| Variable | Values | What changes |
| --- | --- | --- |
| `TOPOLOGY` | `standalone`, `sentinel`, `cluster` | the nodes above |
| `TLS` | `off`, `on` | `port 0`, `tls-port 6379`, `tls-replication yes` (and `tls-cluster yes`); a private CA signs every node's certificate |
| `ACL` | `off`, `on` | `off`: `requirepass`; `on`: `users.acl`, the default user disabled, replicas authenticate as `replicator` |
| `VALKEY_VERSION` | `7.2`, `8.0`, `8.1`, `9.0`, `9.1`, `9.2` | the target image `valkey/valkey:<version>-alpine` |

The source is always `redis:7.2-alpine`. The tools are `riotx/riot:v4.0.4` (the tag of the original ElastiCache migration workshop) and `ghcr.io/tair-opensource/redisshake:4.9.0`. With `ACL=on`, every node loads the same users: `admin` (`+@all`, for you and the lab), `replicator` (`+psync +replconf +ping`), `migrator` (`+@all` without `shutdown`, `flushall`, `flushdb`, `debug`, for RIOT and RedisShake), `sentinel`, and `app` (`-@dangerous`).

1. Open a terminal and go to the lab:

```bash
cd ~/workshop/workshops/redis-to-valkey-migration
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

2. Read `lab.sh`. Each command calls a function from `lib/`: `up` starts the nodes (`lib/topology.sh`), `migrate` runs a method (`lib/strategies.sh`), and `load`, `verify` and `writes` run the Python tools in `tools/`. It generates every password once into `.runtime/secrets.env` (mode `0600`) and never prints them: `valkey-cli` gets them through `VALKEYCLI_AUTH`, and the migration tools from files mounted read-only.

<!-- source: workshops/redis-to-valkey-migration/lab.sh -->

<details class="vk-expand"><summary>Complete file: lab.sh (shipped, read only)</summary>

```bash showLineNumbers
#!/usr/bin/env bash
# Redis OSS 7.2 to Valkey migration lab.
#
#   ./lab.sh init                     create the shared secrets and TLS certificates
#   ./lab.sh up                       start the Redis OSS source and empty Valkey nodes
#   ./lab.sh load mixed|big|strings   load test data into the source (options pass through)
#   ./lab.sh migrate <strategy>       migrate the data (see ./lab.sh help)
#   ./lab.sh writes <ops/s> <seconds> run a sustained write load against the source
#   ./lab.sh live <strategy> <ops/s> <seconds>  migrate while that write load runs
#   ./lab.sh verify                   compare every key of source and target
#   ./lab.sh status                   show each node's engine, role and key count
#   ./lab.sh cli <node> [args...]     valkey-cli on a node as admin (TLS when enabled)
#   ./lab.sh slowlog                  commands slower than 10 ms on each node
#   ./lab.sh down                     remove every lab container, volume and network
#
# The scenario comes from the environment (all images are Alpine):
#   TOPOLOGY=standalone|sentinel|cluster  TLS=on|off  ACL=on|off
#   VALKEY_VERSION=7.2|8.0|8.1|9.0|9.1|9.2  REDIS_VERSION=7.2

set -Eeuo pipefail

LAB_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib/common.sh
. "$LAB_ROOT/lib/common.sh"
# shellcheck source=lib/config.sh
. "$LAB_ROOT/lib/config.sh"
# shellcheck source=lib/topology.sh
. "$LAB_ROOT/lib/topology.sh"
# shellcheck source=lib/strategies.sh
. "$LAB_ROOT/lib/strategies.sh"

usage() {
  sed -n '2,18p' "$0" | sed 's/^# \{0,1\}//'
  cat <<'EOF'

Strategies (./lab.sh migrate <strategy>):
  native        Replication from Redis to Valkey, then cut over:
                standalone REPLICAOF; sentinel replicas + SENTINEL FAILOVER;
                cluster nodes join as replicas + CLUSTER FAILOVER.
  rdb           Offline: BGSAVE on Redis, copy dump.rdb, start Valkey from it
                (standalone and sentinel).
  riot          RIOT replicate. MODE=scan|live (default scan), STRUCT=on|off
                (default off = DUMP/RESTORE), MEM_LIMIT (default RIOT's 10MB).
  redisshake    RedisShake. READER=sync|scan|rdb (default sync).
EOF
}

main() {
  local command=${1:-help}
  [ $# -gt 0 ] && shift
  case "$command" in
    help|-h|--help) usage; return 0 ;;
  esac
  validate_scenario
  ensure_secrets
  case "$command" in
    init) ensure_certs ;;
    up)
      [ "$TLS" = on ] && ensure_certs
      mkdir -p "$RUNTIME_DIR/certs"
      ensure_network
      up_source
      up_target
      ;;
    load) python_tool generate.py "$(source_entry)" "$@" ;;
    writes) python_tool writes.py "$(source_entry)" "$@" ;;
    verify) python_tool verify.py "$(source_entry)" "$(target_entry)" "$@" ;;
    migrate) migrate "$@" ;;
    live)
      # live <strategy> <ops/s> <seconds>: migrate while a write load runs.
      [ $# -ge 3 ] || die "usage: ./lab.sh live <strategy> <ops/s> <seconds>"
      local strategy=$1 rate=$2 seconds=$3 writer
      mkdir -p "$TOOLS_DIR"
      export WRITES_FLAG="$TOOLS_DIR/writes.running"
      touch "$WRITES_FLAG"
      ( python_tool writes.py "$(source_entry)" "$rate" "$seconds"; rm -f "$WRITES_FLAG" ) &
      writer=$!
      sleep 3
      migrate "$strategy"
      wait "$writer"
      ;;
    status) status ;;
    cli)
      [ $# -ge 1 ] || die "usage: ./lab.sh cli <node> [valkey-cli arguments]"
      cli "$@"
      ;;
    slowlog) slowlog ;;
    down) down ;;
    *) usage >&2; die "unknown command: $command" ;;
  esac
}

main "$@"
```

</details>

3. Choose the first scenario. Every new terminal needs this `export` and the `cd` again:

```bash
export TOPOLOGY=standalone TLS=off ACL=off VALKEY_VERSION=9.2
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

4. Start the source and the empty target. The first run also pulls the images it needs:

```bash
./lab.sh up
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Source ready: Redis OSS 7.2 standalone (TLS=off, ACL=off)
[lab] Target nodes ready: Valkey 9.2 (empty, not yet wired)
```

</details>

5. Load the test data: 20,000 keys over strings, hashes, lists, sets, sorted sets and streams, 30% with a TTL, plus one stream with a consumer group and an unacknowledged entry:

```bash
./lab.sh load mixed --keys 20000
```

<details class="vk-expand"><summary>Expected output</summary>

```text
loaded 20,001 keys (mixed) in 0.3s
```

</details>

```bash
./lab.sh status
```

<details class="vk-expand"><summary>Expected output</summary>

```text
NODE                 ENGINE     ROLE     DETAIL
redis-1              redis      master   keys=20001 (7.2.17)
valkey-1             valkey     master   keys=0 (9.2.1)
```

</details>

## Check

Run the verifier. It scans every source key and checks the target for the same type, a TTL within 5 seconds, the same SHA-256 of the full value, and the same stream consumer groups. The target is still empty:

```bash
./lab.sh verify
```

<details class="vk-expand"><summary>Expected output</summary>

```text
checked 20,001 keys in 1.5s: source 20,001, target 0
types: hash 3,334, list 3,333, set 3,333, stream 3,334, string 3,334, zset 3,333
problems: missing 20,001
  missing: mixed:string:17430 string
…
```

</details>

## Why it works

The verifier is independent of every migration tool: it reads both sides itself, in chunks of 10,000 elements, so it compares keys with millions of elements completely. The later lessons trust it, not the tools' own reports, which lesson 5 shows can be wrong. Changing `TOPOLOGY`, `TLS`, `ACL` or `VALKEY_VERSION` needs `./lab.sh down` first, then `./lab.sh up` again.

## Next

[2. Native replication: standalone](../2-native-replication-standalone/)
