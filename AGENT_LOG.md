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
