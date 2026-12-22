# Defence preparation notes

These notes describe the current code. Run the application and explain the decisions in your own words before the defence.

## What it does
Members browse events, register for an available place and cancel their own registrations. Organizers create and edit events for their club. The organizer can review an Ollama draft before saving.

## The three files to open
1. src/services/events.cjs checks ownership, capacity and input.
2. src/data/store.cjs runs PostgreSQL transactions and locks the event row during registration.
3. mcp-server/project.cjs exposes tools that call the same services as HTTP.

## Decisions to explain
- Stack: Node handles HTTP, browser JavaScript renders the screens, and PostgreSQL stores durable records.
- Rules: shared services apply the same authorization checks to HTTP and MCP.
- Authentication: passwords use salted scrypt. Sessions use random tokens with hashes in the database. GitHub OAuth checks state, PKCE and a verified primary email.
- Model: local Ollama ranks available event IDs and drafts event details. The app validates output and uses a fallback on failure. An organizer must explicitly save a draft.
- MCP: a private session token identifies the caller. The service checks organizer access and registration ownership.
- Database: registrations link members and events. A unique constraint prevents duplicate registrations, and an event row lock serializes capacity checks.

## Evidence to collect
Run npm test, npm run coverage and node checks/ex3.mjs. Demonstrate two competing bookings, a denied cancellation and the model fallback. Verify the live deployment and peer review when available.

## Gaps
The live deployment, real GitHub OAuth and local Ollama inference still need verification. Free Render hosting without a local model uses the fallback. Browser measurements and a classmate review remain pending.

## The thing I did not write and cannot explain
After reading the code, identify a function you still need to understand and explain it line by line in your own words.
