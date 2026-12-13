---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Priya wrote this design for moving sessions out of Redis. Can you review it before Thursday's meeting?

> Store sessions in the users table as a JSON column. Read on every request. No TTL; a nightly job deletes rows older than 30 days. Rollout: switch over in one deploy.
