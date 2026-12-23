# Agent log

One entry per agent session, newest at the bottom. Be honest: what went wrong is the useful part.

<!-- Copy this block for each session:

## YYYY-MM-DD · <short title>
- Goal:
- Delegated:
- Checkpoints:
- Went wrong:
- Changed by hand:

-->
## 2026-11-19 · EXCERSISE 1
- Goal: Test MCP server
- Delegated: tool calling
- Checkpoints:
- Went wrong: Created unwanted mismatch between agent and configuration which resulted in agent not being able to recognise mcp server
- Changed by hand: Corrected mentioned conifuration mismatch

## 2026-12-22 · Club Events implementation
- Goal: Continue the selected Club Events project.
- Delegated: Integrate the recovered application, shared services, tests and course documentation.
- Checkpoints: Reviewed the existing repository and recovered the prior runnable code. Added test cases for permissions, persistence, OAuth linking, model fallback and MCP calls.
- Went wrong: The local command runner could not start. Verification must use the GitHub Actions run for this branch.
- Changed by hand: No manual changes recorded. Review the specification and defence notes before presenting.

## 2026-12-22 · PostgreSQL and deployment preparation
- Goal: Align Club Events with the course's Neon and Render instructions.
- Delegated: Adapt the data layer, transaction rules, health check, OAuth PKCE, tests and CI.
- Checkpoints: Reviewed the course instructions and preserved the original SQLite migration. CI will verify the new PostgreSQL implementation.
- Went wrong: The earlier implementation assumed a persistent SQLite volume. The course specifies Neon for Render persistence.
- Changed by hand: No manual changes recorded.

## 2026-12-22 · Local drafting and review
- Goal: Complete the organizer drafting feature and review the application against the course.
- Delegated: Add validated local Ollama drafts, shared MCP and HTTP access, tests and documentation.
- Checkpoints: CI passed 19 tests and the specification and MCP checks before the security review.
- Went wrong: OAuth state storage was unbounded and multiple forms reused input IDs. Regression tests failed in CI before the fixes.
- Changed by hand: No manual changes recorded in this session. Later evidence is in `READINESS.md` and `REVIEW.md`.

## 2026-12-22 · Browser verification
- Goal: Verify responsive layouts and UI states with Chromium.
- Delegated: Add a browser check, screenshots and UI evidence.
- Checkpoints: All five CI jobs passed. The browser check exercised three widths, keyboard registration and cancellation, model fallback and organizer drafting.
- Went wrong: The initial Playwright installation did not support the latest runner image. The browser job now uses Chrome on Ubuntu 24.04.
- Changed by hand: No manual changes recorded.

## 2026-12-23 · Submission documents
- Goal: Finalize the readiness report, peer replies and defence notes.
- Delegated: Reconcile production evidence, trace the transaction and recommendation display, and verify course checks.
- Checkpoints: The full project checker passed 6/6 with disposable PostgreSQL. Live Exercise 4 passed 34/34. A targeted scan covered the fetched Git history.
- Went wrong: The Events timing and rollback duration were missing from the saved evidence.
- Review evidence: The second source review recorded the organizer save focus limitation.
