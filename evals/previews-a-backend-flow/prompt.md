---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Before we code refunds, I want the team to agree on the flow: support starts a refund, we call the payment provider, the provider's webhook confirms it, the ledger updates and the customer gets an email. Walk through every path, including the webhook never arriving or arriving twice.
