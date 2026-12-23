# Exercise 5 peer review

I reviewed Club Calendar with Codex, received feedback on Club Events from AGH2084, and recorded my decisions and the resulting fixes below. I kept my earlier Club Events source review for context.

## Findings

| ID | Finding | Verdict | Evidence | Action |
| --- | --- | --- | --- | --- |
| R1 | OAuth starts could grow the pending state map without a bound. | Confirmed | src/auth/github.cjs stored a fresh entry on every start. test/oauth-capacity.test.cjs reproduced the missing limit. | Limit pending entries, expire old ones and return 503 when full. |
| R2 | Multiple open event forms reused input IDs, so labels could focus the wrong field. | Confirmed | src/public/client.js used the field name as its ID. test/client-labels.test.cjs reproduced the collision. | Generate unique IDs and retain field names for form submission. |
| R3 | An ordinary member might create events through MCP. | False positive | mcp-server/project.cjs calls save, which checks club_id in src/services/events.cjs. test/integrations.test.cjs denies member creation. | Keep the shared authorization check. |
| R4 | A model could recommend an arbitrary event ID. | False positive | src/model/ollama.cjs checks IDs against available events. test/integrations.test.cjs exercises an unknown ID. | Keep validation and fallback. |

## Precision

The source review above confirmed two of four investigated hypotheses. This pass was AI-assisted. The partner findings appear below.

## What no agent found

The browser checks caught behavior that a source pass alone couldn’t show, including where focus landed after a booking. The follow-up review below includes another keyboard issue that the earlier checks did not cover.

## Replies

The R1 and R2 regression tests were committed before the fixes and failed in CI. The fixes are in [175b613](https://github.com/grownman21/webdev-273223030/commit/175b613554f63ae09aed0ecfad9974b03618d2b1). The later [green CI run](https://github.com/grownman21/webdev-273223030/actions/runs/51235596257) includes those regression tests. My reply to the partner review is below.


## Peer review of Club Calendar

Reviewed AGH2084/webdev-273223001 at [a5391e8](https://github.com/AGH2084/webdev-273223001/tree/a5391e83be8a448dfab1e68ebc726d4395558dd6). Codex performed the source inspection and ran the existing tests in a separate checkout.

| ID | Severity | Verdict | Evidence and recommendation |
| --- | --- | --- | --- |
| P1 | Medium | Confirmed | The existing AC-13 demo password rotation test failed. The fixture returned four events while the assertion expected three. Investigate the fixture and assert that the pre-rotation event IDs and count survive rotation. |
| P2 | Medium | Confirmed | [editor.js](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/src/web/editor.js#L58-L73) can clear an existing date when the model omits it. The same completion handler replaces manual values edited while the request is pending. Apply only suggested fields and preserve edits made while waiting, or offer an explicit preview. |
| P3 | Low | Confirmed | [READINESS.md](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/READINESS.md#L28-L38) leaves rollback and cold-start evidence open. Record a timed redeploy or rollback and verify data persistence before claiming operational readiness. |
| P4 | High if true | False positive | A concern that registration cancellation ignores ownership was dismissed. [registrations.js](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/src/services/registrations.js#L18-L27) resolves the token and checks ownership. [The MCP adapter](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/mcp-server/project-tools.js#L11-L19) forwards the same token to that service. |
| P5 | Medium if true | False positive | A concern that organizer poster files leave the browser without consent was dismissed. [The editor](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/src/web/editor.js#L41-L63) checks the selected image and consent, and [the service](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/src/services/poster.js#L16-L31) enforces both organizer role and consent. The upload still goes to Google after consent. |

### Precision and follow-up

The source pass confirmed two of four hypotheses, for 50% precision. The separate test follow-up confirmed one of one checks investigated. Both passes were AI-assisted in one session, so this is not an independent-agent comparison. The failing AC-13 test surfaced during execution and was missed by source inspection. No student manual review is claimed.

The Windows run reported 60 passed, 1 failed, and 2 skipped. The Exercise 5 structural checker reported 16/16. The published readiness report documents browser and provider observations by the project owner. This review did not independently verify the live app or use the peer's database or Google account.

## Reply to AGH2084’s review of Club Events

| Peer ID | Decision and evidence |
| --- | --- |
| R1 | Accepted. The local patch selects public event fields explicitly. The regression adds a synthetic database column to the isolated test schema and checks the public response shape. |
| R2 | Accepted. The local patch discloses Gemini input data before submission and updates the spec. |
| R3 | Agree with false positive. Shared cancellation checks the registration owner. |
| R4 | Agree with false positive. The MCP path calls the same organizer-guarded service. |
| R5 | Accept the scope clarification. The manual editor is intentional. Drafting stays available through HTTP and MCP, as the spec now states. |
| R6 | Accepted. Booking and cancellation restore focus to the updated card or page heading. The browser check asserts focus after booking. |
| R7 | Accepted. Neon config dependencies are used for tooling and should remain outside the production dependency set. |
| R8 | Agree with false positive. The validator rejects recommendation IDs outside the available event set. |

The complete [incoming peer review](docs/REVIEW-INCOMING.md) is archived with this project. I accepted the public response, disclosure, focus and dependency findings. I agreed with the two authorization false positives and the recommendation validation false positive after tracing the shared services. The [response-field test](https://github.com/grownman21/webdev-273223030/commit/ba6340dd4244a3bda16c683c1f4d061889e4db23) came before the [peer-review fixes](https://github.com/grownman21/webdev-273223030/commit/c1c2468a4fee1355f5f838103d4c261425779ca6). It failed locally before the fix. After the fixes, 26 tests passed, Chromium passed the keyboard and event form checks, and the Exercise 5 structural check passed 16/16.

The incoming review used two AI-assisted passes in one session.

## Follow-up source review

| ID | Verdict | Evidence and decision |
| --- | --- | --- |
| F1 | Confirmed, low | Creating or editing an event calls `render()`, which removes the submitted form, and then announces success without assigning focus. Booking and cancellation explicitly restore focus. The browser check asserts focus after booking, but does not check it after an organizer save. Follow-up: focus the updated event or organizer heading after saving. |
| F2 | False positive | Two members can’t both reserve the last place through the normal booking path. The data layer locks the event before it counts registrations in the transaction. The AC-9 HTTP test expects one success and one conflict for two competing requests. |
| F3 | False positive | The UI distinguishes successful model output from the date-ordered fallback. The recommendation form displays “Suggestions” on normal output and a separate model-unavailable message for `source === 'default'`. AC-7 exercises the service fallback. |

One of the three hypotheses was confirmed by source inspection. The organizer focus finding was outside the earlier booking focus check. It remains a follow-up. This pass supplements the incoming peer review and does not add another reviewer’s sign-off.

### Spec scope update

Organizer draft autofill was removed from the assignment spec at my request. Manual event creation is the supported browser flow. The pre-existing HTTP and MCP draft interfaces remain available as compatibility features.
