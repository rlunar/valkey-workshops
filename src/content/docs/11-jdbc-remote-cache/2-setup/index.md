---
title: 2. Set up Java and the wrapper
sidebar:
  order: 1220
---

## Outcome

You can check the Java and Maven versions, see which JDBC Wrapper and Valkey GLIDE versions the sample uses, and compile it.

**Time:** 7 minutes

## Real-life use case

Before changing a service's data access, a team confirms the runtime and the exact driver and plugin versions it will ship. The sample is a Maven project; the demo app in lesson 4 is a Gradle project with the same dependencies.

## Diagram

<figure class="vk-diagram"><iframe src="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/setup" title="The Maven project depends on aws-advanced-jdbc-wrapper 4.7.0, which brings Valkey GLIDE as the cache client" loading="lazy"></iframe><figcaption><a href="/static/diagrams/kit/index.html?scene=lessons/11-jdbc-remote-cache/setup">Open the animated diagram on its own page</a></figcaption></figure>

<details class="vk-expand"><summary>Mermaid version</summary>

```mermaid
flowchart LR
    pom["pom.xml<br/>jdbc-query-cache"]
    wrapper["JDBC Wrapper 4.7.0<br/>remoteQueryCache"]
    glide[("valkey-glide<br/>cache client")]
    classes["target/classes<br/>mvn compile"]
    pom -->|"depends"| wrapper
    pom -->|"depends"| glide
    pom -->|"compile"| classes
```

</details>

## Do it

1. Check the tools. The instance has Java 25 (Amazon Corretto) as the default, and Maven:

```bash
java -version
```

<details class="vk-expand"><summary>Expected output</summary>

```text
openjdk version "25.0.5.1" 2026-11-17 LTS
OpenJDK Runtime Environment Corretto-25.0.5.1.2 (build 25.0.5.1+2-LTS)
OpenJDK 64-Bit Server VM Corretto-25.0.5.1.2 (build 25.0.5.1+2-LTS, mixed mode, sharing)
```

</details>

```bash
mvn -version
```

<details class="vk-expand"><summary>Expected output</summary>

```text
Apache Maven 3.8.7
Maven home: /usr/share/maven
Java version: 25.0.5.1, vendor: Amazon.com Inc., runtime: /usr/lib/jvm/java-25-amazon-corretto
```

</details>

2. Go to the sample project:

```bash
cd /home/ubuntu/workshop/cache_me_if_you_can/samples/jdbc-query-cache/
```

<details class="vk-expand"><summary>Expected output</summary>

```text
(no output)
```

</details>

3. See which versions Maven resolves for the wrapper and the Valkey client:

```bash
mvn dependency:tree -Dincludes=software.amazon.jdbc:aws-advanced-jdbc-wrapper,io.valkey:valkey-glide | grep -E 'jdbc-query-cache|aws-advanced|valkey-glide'
```

<details class="vk-expand"><summary>Expected output</summary>

```text
[INFO] --------------------< com.example:jdbc-query-cache >--------------------
[INFO] --- maven-dependency-plugin:2.8:tree (default-cli) @ jdbc-query-cache ---
[INFO] com.example:jdbc-query-cache:jar:1.0-SNAPSHOT
[INFO] +- software.amazon.jdbc:aws-advanced-jdbc-wrapper:jar:4.7.0:compile
[INFO] \- io.valkey:valkey-glide:jar:2.3.0:compile
WARNING: A terminally deprecated method in sun.misc.Unsafe has been called
WARNING: sun.misc.Unsafe::objectFieldOffset has been called by com.google.common.util.concurrent.AbstractFuture$UnsafeAtomicHelper (file:/usr/share/maven/lib/guava.jar)
WARNING: Please consider reporting this to the maintainers of class com.google.common.util.concurrent.AbstractFuture$UnsafeAtomicHelper
WARNING: sun.misc.Unsafe::objectFieldOffset will be removed in a future release
```

</details>

Maven 3.8.7 on Java 25 also prints warnings about `sun.misc.Unsafe` from its own libraries; they are harmless.

The workshop bootstrap pins both JDBC examples to the wrapper's version **4.7.0** and configures its native password properties, `cacheUsername` and `cachePassword` ([documented for 4.7.0](https://github.com/aws/aws-advanced-jdbc-wrapper/blob/4.7.0/docs/using-the-jdbc-driver/using-plugins/UsingTheRemoteQueryCachePlugin.md)). On a checkout created before that, download the [JDBC configurator](/static/cfn/bootstrap/configure-jdbc-auth.py) to `~/workshop/configure-jdbc-auth.py` and run `uv run --project ~/workshop/workshops/baseline-cache --locked python ~/workshop/configure-jdbc-auth.py ~/workshop/cache_me_if_you_can`; it prints no credentials.

4. Compile it:

```bash
mvn -q compile
```

<details class="vk-expand"><summary>Expected output</summary>

```text
WARNING: A terminally deprecated method in sun.misc.Unsafe has been called
WARNING: sun.misc.Unsafe::objectFieldOffset has been called by com.google.common.util.concurrent.AbstractFuture$UnsafeAtomicHelper (file:/usr/share/maven/lib/guava.jar)
WARNING: Please consider reporting this to the maintainers of class com.google.common.util.concurrent.AbstractFuture$UnsafeAtomicHelper
WARNING: sun.misc.Unsafe::objectFieldOffset will be removed in a future release
```

</details>

`-q` hides Maven's progress, so only the same `sun.misc.Unsafe` warnings print. No `ERROR` line means it compiled.

## Check

The compiled class is in place:

```bash
ls target/classes/com/example
```

<details class="vk-expand"><summary>Expected output</summary>

```text
BasicQueryCache.class
```

</details>

## Why it works

The wrapper is a regular JDBC driver that delegates to the real one (here MySQL Connector/J talking to MariaDB), so the application keeps using `DriverManager`, `Connection` and `ResultSet`. The remote query cache plugin uses Valkey GLIDE underneath, which is why `valkey-glide` appears in the tree. The passwords never appear on a command line: the next lessons pass them from private `.env` files with `run_jdbc.py`.

## Next

[3. A basic example](../3-basic-example/)
