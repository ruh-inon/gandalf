# One severity scale

Every Gandalf review and QA note uses these three levels, so a finding means the same thing whichever skill or reviewer raised it. Skills that grade on a finer scale keep it, and map it here.

| Level | Means | Merge | Security review | QA bug | superpowers reviewers |
|---|---|---|---|---|---|
| **Blocking** | A wrong result, a security hole, data loss, a broken contract, or a failing check | Not until it's fixed | Critical, High | S1, S2 | Critical |
| **Should fix** | A real cost, but safe to ship for now | After the fix, or with a to-do that has an owner | Medium | S3 | Important |
| **Nit** | Style, naming or taste | The author's call | Low | S4 | Minor |

- Grade the impact if the finding is real, then keep only findings with evidence (file:line or better). A guess is not a low-severity finding; drop it.
- When two reviewers grade the same finding differently, the higher level stands until someone shows why it's lower.
- A Blocking finding the user chooses to ship anyway is recorded as a decision with the reason (`gandalf:memory`'s `new decision`).
