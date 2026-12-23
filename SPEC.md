# Club Events Management System

## Project option
Club events

## Goals
- Members can browse upcoming club events and reserve available places.
- Organizers can publish and update events for their own club.
- Members can manage their own registrations and receive event suggestions.

## Non-goals
- Payment processing and ticket sales.
- Automatic attendance tracking at the venue.
- Public editing of club events.

## Constraints
- Store users, events and registrations in PostgreSQL with foreign keys and unique registrations.
- Enforce capacity and ownership inside transactions shared by HTTP and MCP.
- Support keyboard navigation and narrow screens.

## The model feature
- Providers: local Ollama is the default. When Gemini is configured, the site labels the transfer before a member requests suggestions.
- Data flow: the preference and available event titles and IDs go to the configured model provider (loopback Ollama or Google Gemini). Account fields and registrations are excluded. Organizer titles and free text may still contain personal information.
- Model: local Ollama with llama3.2.
- Input: a member's preference and titles and IDs of available events.
- Output: up to three validated event IDs.
- When it fails: a 30-second timeout, invalid response or unavailable model triggers a deterministic fallback using available events in date order.

## Auth
- Local: email and password with salted scrypt hashes and expiring HTTP-only sessions.
- Provider: GitHub OAuth with a verified primary email, one-time state and PKCE.
- Linking: Sign in locally and explicitly link GitHub when the verified email matches the local account. New verified GitHub identities create member accounts.

## MCP tools
| Tool | What it does | Who may call it |
| --- | --- | --- |
| list_events | Lists upcoming events and the caller's registrations. | Signed-in members |
| register_event | Registers the caller when a place remains. | Signed-in members |
| cancel_registration | Cancels a registration owned by the caller. | Registration owner |
| create_event | Creates an event for the caller's club. | Club organizers |

## UI
HTML, CSS and browser JavaScript provide sign-in, upcoming events, my registrations and organizer screens.

## Architecture
- The browser sends a registration request to src/server.cjs.
- The HTTP handler calls register in src/services/events.cjs.
- The service checks capacity and ownership through src/data/store.cjs.
- PostgreSQL stores the registration using the schema in src/data/migrations/002-postgres-initial.sql.
- The project MCP server in mcp-server/project.cjs calls the same services.
- The HTTP server currently also handles request parsing and routing in one file. Splitting routes would be useful as the application grows.

### First slice
Sign in, show available events, and enforce capacity when registering.

### Screen rendering
| Screen | Rendered | Reason | While waiting |
| --- | --- | --- | --- |
| Sign in | Browser | The form is available immediately and submits through the API. | The initial status is replaced by the form. |
| Events | Browser | Registration updates the list without a full navigation. | A loading status appears before the events request completes. |
| My registrations | Browser | Cancellation updates the list in place. | A loading status appears before the events request completes. |
| Organize | Browser | Editing and creating reuse the event form. | A loading status appears before the events request completes. |

## Acceptance criteria
- [AC-1] A signed-in member can list upcoming events.
- [AC-2] A member cannot register for a missing, started, duplicate or full event.
- [AC-3] Only the owner can cancel an existing registration.
- [AC-4] An organizer can create and edit events for their own club.
- [AC-5] Invalid event fields are rejected before saving.
- [AC-6] A verified GitHub identity can link to an existing account without taking over another account.
- [AC-7] Event suggestions use validated model IDs or a deterministic fallback.
- [AC-8] A committed registration remains present after reopening the database.
- [AC-9] HTTP requests enforce member and organizer permissions.

## Traceability
| Criterion | Test |
| --- | --- |
| AC-1 to AC-5 | test/services.test.cjs |
| AC-6 and AC-7 | test/integrations.test.cjs |
| AC-8 and AC-9 | test/club.test.cjs |

## Spec vs result
The first implementation covered password sign-in and registration. The implementation now uses PostgreSQL, explicit verified-email GitHub linking, event recommendations and a project MCP server. The Render health endpoint and local browser checks passed. The classmate review and responses are recorded in REVIEW.md.
