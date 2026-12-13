---
tags: [routing]
max_turns: 8
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Review this Spring Boot service:

```java
@Service
public class OrderService {
  @Autowired OrderRepository repo;
  @Transactional
  public void cancel(Long id) {
    Order o = repo.findById(id).get();
    o.setStatus("CANCELLED");
    paymentClient.refund(o.getPaymentId());
  }
}
```
