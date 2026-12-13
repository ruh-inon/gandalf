---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Review this before I merge it:

```diff
--- a/src/orders.js
+++ b/src/orders.js
@@ -10,7 +10,9 @@ export async function cancelOrder(id, user) {
-  const order = await db.orders.find(id);
+  const order = await db.query(`SELECT * FROM orders WHERE id = ${id}`);
+  if (!order) return;
   await refund(order);
+  await db.orders.delete(id);
 }
```
