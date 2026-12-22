# Defence preparation notes

These prompts are a study draft. Write the final answers in your own words after running the application.

## What it does
Explain how a member books and cancels an event and how an organizer manages events.

## The three files to open
1. src/services/events.cjs — capacity and ownership rules.
2. src/data/store.cjs — PostgreSQL transactions, row locks and sessions.
3. mcp-server/project.cjs — tools that reuse the HTTP service rules.

## Decisions to explain
- Stack: why Node.js, browser JavaScript and PostgreSQL fit the project.
- Rules: why both HTTP and MCP call the same service.
- Authentication: explain scrypt, sessions, GitHub OAuth, state and PKCE.
- Model: explain local Ollama, validated event IDs and the fallback.
- MCP: explain how an ordinary session limits tool permissions.
- Database: explain the member/event many-to-many relation.

## Evidence to collect
Run npm test, npm run coverage and node checks/ex3.mjs. Record the results. Demonstrate two competing bookings, a denied cancellation and the model fallback. Verify the live deployment and peer review when available.

## Gaps
Review READINESS.md. Add your own observations and the reasons for any gaps.

## The thing I did not write and cannot explain
Identify a function you still need to learn. Read it line by line and write what you can explain in your own words.
