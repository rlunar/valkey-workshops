---
title: 9. Choose a method, and clean up
sidebar:
  order: 1790
---

## Outcome

You can choose a migration method from measured results across every topology, TLS, ACL and Valkey version, and remove the lab.

**Time:** 8 minutes

## Real-life use case

The last step of a migration plan is the choice and its checklist: the method that fits the network path and the write load, the traps to avoid, and the rehearsal that proves it before production.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/choose-a-method" title="Can Valkey replicate from Redis? Native replication. Live writes without PSYNC? RedisShake sync. Filters? RIOT. Downtime? RDB" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/16-migrate-redis-oss-to-valkey/choose-a-method">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    q(["Can Valkey PSYNC?<br/>network, rights"])
    native[("Native<br/>every topology")]
    shake["RedisShake sync<br/>live, in between"]
    riot["RIOT / RDB<br/>filters / window"]
    q -->|"yes"| native
    q -->|"no, live"| shake
    shake -->|"offline"| riot
```

</details>

## Do it

<!-- cli-only: the lab's Redis and Valkey servers run on a private Docker network with no published ports, so Valkey Admin cannot reach them; `./lab.sh cli` runs valkey-cli inside that network -->

`./matrix.sh` runs all eight method variants for 3 topologies × TLS on/off × ACL on/off × 6 Valkey versions: 576 migrations of 20,000 mixed keys, each on its own Docker network. On a 32-core host they took about 2.5 hours, eight at a time, so this lesson reads its results instead of running it. 502 of 576 runs matched every key.

| Strategy | 7.2 | 8.0 | 8.1 | 9.0 | 9.1 | 9.2 |
| --- | --- | --- | --- | --- | --- | --- |
| native | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |
| rdb | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |
| riot | 12/12 | 11/12 | 12/12 | 12/12 | 12/12 | 11/12 |
| riot-struct | 0/12 | 0/12 | 0/12 | 0/12 | 0/12 | 0/12 |
| riot-live | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |
| shake-sync | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |
| shake-scan | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |
| shake-rdb | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |

Each cell: runs that matched / runs, across topologies, TLS and ACL. The exceptions: `riot-struct` dropped the consumer group and reordered stream fields in every run (lesson 5); 2 RIOT runs into a cluster logged `java.util.concurrent.TimeoutException`, wrote nothing, and exited 0, while eight labs shared the host. `riot-live` matched because the matrix writes nothing during the copy (lesson 8). Every Valkey version from 7.2 to 9.2 replicated from Redis OSS 7.2, loaded its RDB files and joined its cluster, with and without TLS and ACLs.

| Data | Native | RDB | RIOT dump | RIOT struct | RedisShake |
| --- | --- | --- | --- | --- | --- |
| all six types, values | yes | yes | yes, up to `--mem-limit` | yes, up to `--mem-limit` | yes |
| TTLs | yes | yes (absolute) | yes | yes | yes |
| stream IDs | yes | yes | yes | yes | yes |
| stream field order | yes | yes | yes | **no** | yes |
| consumer groups, pending entries | yes | yes | yes | **no** | yes |

1. Choose from the network path and the write load:

| If you … | Use | Watch out for |
| --- | --- | --- |
| run standalone or Sentinel, and Valkey can reach Redis | native replication | the address Sentinel monitors; `replica-priority 0` on Redis replicas |
| run Cluster | Valkey replicas + `CLUSTER FAILOVER` | `CLUSTER MEET` needs IPs; `tls-cluster yes` on both sides |
| cannot replicate natively but need a live copy | RedisShake sync | its TLS does not verify certificates; `target_redis_proto_max_bulk_len` |
| need only some keys, or new names | RIOT `v4.0.4`, scan mode | the 10 MB `--mem-limit`; no `--struct` for streams; no live mode under load |
| can stop writes for the copy | RDB snapshot | writes after `BGSAVE` are lost |

Before any production migration: find the largest keys (`valkey-cli --bigkeys`, `--memkeys`); rehearse with production-sized data and write rate, as `./lab.sh live` does; verify independently of the tool, as `tools/verify.py` does; and keep Redis untouched until the verification passes, so the rollback is to keep using it.

2. Remove the lab: its containers, volumes and network. `.runtime/` keeps the generated passwords and the CA until you delete it with `rm -rf .runtime`:

```bash
./lab.sh down
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[lab] Removed every lab container, volume and the migration-lab network
```

</details>

## Check

No lab container is left:

```bash
docker ps -a --filter name=migration-lab -q | wc -l
```

<details class="vk-expand"><summary>Expected output</summary>

```text
0
```

</details>

## Why it works

The methods differ in what they read: replication reads the server's own ordered stream, which is why it keeps every write, blocks nothing and preserves everything, at the price of needing network access and `PSYNC` rights. Scanning tools read keys, which gives them filters and renames, and makes them pay per key and depend on notifications for live writes. The lab's numbers come from rehearsals like the ones you ran; rehearse yours the same way.

## Next

You have finished the migration module. Pick another module from the workshop home page.
