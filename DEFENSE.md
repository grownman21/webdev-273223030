# Defence notes

These are preparation notes. Review and explain the decisions in your own words before the defence.

## What it does
Members browse events and reserve or cancel places. Organizers manage events for their own club.

## The three files I will open
1. src/services/events.cjs contains the capacity and ownership rules.
2. src/data/store.cjs contains the SQLite transaction and session storage.
3. mcp-server/project.cjs shows how tools reuse the HTTP service rules.

## Decisions I can defend
- Stack: Node.js and SQLite keep the demonstration small and persistent.
- Rules: the service checks permissions and capacity inside a transaction.
- Authentication: password sessions use salted scrypt hashes. GitHub identities require verified email and explicit linking for existing accounts.
- Model: the local model ranks event IDs. Invalid or slow responses use a deterministic fallback.
- MCP: the tools act as the configured local user and call the shared services.
- Database: registrations link members and events with a unique pair.

## How I know it works
Run npm test and npm run coverage. Show the registration conflict, ownership tests, persistence test and model fallback tests. Check the latest CI result before presenting.

## Demo
Follow docs/CLUB_EVENTS.md. Live deployment and peer review remain outstanding until verified.
