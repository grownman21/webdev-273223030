# Five-minute demonstration

## Before the session
Configure PostgreSQL and run npm run migrate and npm run seed privately. Run npm test and npm run coverage against a separate disposable test database. Start with npm start. Keep demo passwords private.

## 0:00–1:00
Sign in as a member and show upcoming events and their capacity.

## 1:00–2:00
Register for Web Architecture Workshop. In a separate browser session show that it is full. Cancel from My registrations and show the place is available again.

## 2:00–3:00
Sign in as the organizer and create or edit an event. Open src/services/events.cjs and explain authorization and capacity checks.

## 3:00–4:00
Open src/data/store.cjs. Explain the transaction and FOR UPDATE row lock that serialize competing bookings. Show the HTTP test that expects one success and one conflict.

## 4:00–5:00
Show the shared service calls in mcp-server/project.cjs and validated suggestions in src/model/ollama.cjs. Explain the fallback and show the latest CI results. Describe deployment and live integration gaps honestly.
