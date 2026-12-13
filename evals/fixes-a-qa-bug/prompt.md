---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

QA found this bug: on checkout, removing a coupon makes the total show NaN. Steps: add two items, apply SAVE10, remove it. Expected the original total. Seen on staging build 412.
