---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

QA needs test cases for the new password reset flow: the user enters an email, gets a link valid for 30 minutes, sets a new password (12+ characters), and every other session is signed out.
