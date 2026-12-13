---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Our order service needs to publish events to three consumers. Compare Postgres LISTEN/NOTIFY, Kafka and SQS for this and recommend one. We're a team of six on AWS, about 200 orders a minute at peak.
