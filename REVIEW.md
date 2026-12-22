# Review working notes

This is a source review of this project. A classmate's repository and their review of this project have not been supplied. The partner review and replies remain pending.

## Findings

| ID | Finding | Verdict | Evidence | Action |
| --- | --- | --- | --- | --- |
| R1 | OAuth starts could grow the pending state map without a bound. | Confirmed | src/auth/github.cjs stored a fresh entry on every start. test/oauth-capacity.test.cjs reproduced the missing limit. | Limit pending entries, expire old ones and return 503 when full. |
| R2 | Multiple open event forms reused input IDs, so labels could focus the wrong field. | Confirmed | src/public/client.js used the field name as its ID. test/client-labels.test.cjs reproduced the collision. | Generate unique IDs and retain field names for form submission. |
| R3 | An ordinary member might create events through MCP. | False positive | mcp-server/project.cjs calls save, which checks club_id in src/services/events.cjs. test/integrations.test.cjs denies member creation. | Keep the shared authorization check. |
| R4 | A model could recommend an arbitrary event ID. | False positive | src/model/ollama.cjs checks IDs against available events. test/integrations.test.cjs exercises an unknown ID. | Keep validation and fallback. |

## Precision

The source review above confirmed two of four investigated hypotheses. No independent agent passes or partner findings are available for comparison.

## What no agent found

A comparison with an independent review remains pending. Browser measurements and a live deployment still need verification.

## Replies

The R1 and R2 regression tests were committed before the fixes and failed in CI. The current fixes should pass the same tests. A reply to a classmate's review remains pending.
