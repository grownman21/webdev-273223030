# Five-minute demonstration

## Before the session
Run npm test and npm run coverage. On a fresh database run npm run seed and keep the generated passwords private. Start with npm start and open http://localhost:3000. Use separate browser sessions for the two members.

## 0:00–1:00
Sign in as a member and show upcoming events. Explain that each event belongs to a club and has a capacity.

## 1:00–2:00
Register for Web Architecture Workshop. In the second member session show the full event. Cancel from My registrations and show that the place becomes available.

## 2:00–3:00
Sign in as the organizer. Create or edit an event in Organize. Open src/services/events.cjs and explain the ownership and capacity checks.

## 3:00–4:00
Open src/data/store.cjs and explain BEGIN IMMEDIATE and the unique member/event pair. Show the HTTP test that expects one successful registration and one conflict.

## 4:00–5:00
Show the shared service calls in mcp-server/project.cjs and the validated model suggestions in src/model/ollama.cjs. Explain the fallback if the local model is unavailable. Use the CI run as evidence and describe any unverified integrations honestly.
