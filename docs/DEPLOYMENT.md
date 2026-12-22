# Deploy Club Events to Render

Render builds the Dockerfile from main and checks /health. Neon holds the database outside the container.

## Configure the existing service

1. Confirm the service uses the main branch and Docker runtime. Leave Root Directory blank, set Dockerfile Path to ./Dockerfile and set Docker Build Context Directory to . (the repository root).
2. In Render, open Environment → Secret Files and create a file named .env. Docker mounts it at /etc/secrets/.env.
3. Copy the following settings and their live values from your ignored local .env into that file. Keep the connection string and credentials private.

~~~dotenv
DATABASE_URL=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
~~~

Use the direct Neon URI in DATABASE_URL. Optional demo seeding requires SEED_DEMO_DATA=true and three distinct private demo passwords as shown in .env.example. Keep TEST_DATABASE_URL, DEMO_DATABASE_URL and CLUB_SESSION_TOKEN on your laptop. Render supplies PORT and RENDER_EXTERNAL_URL. APP_ORIGIN is optional for a custom public origin. Leave the service's ordinary environment variables empty if the same keys are managed in the secret file. Existing process variables take precedence.

4. In the Google OAuth client, add the Render HTTPS origin plus /auth/google/callback as an authorized redirect URI. Keep the local callback for rehearsal.
5. Save and deploy. Open the public /health endpoint and confirm HTTP 200 with status ok and db ok. Verify login and recommendations in the browser.

The local .env is ignored by Git. The Render secret file holds its deployment values. Update both copies when rotating a production credential.

## Local rehearsal

Use npm run demo:gemini on Windows and open http://127.0.0.1:3031/login. The rehearsal uses a local demo database. npm run demo:test uses a separate disposable local test database. The regular npm start command uses DATABASE_URL and selects Gemini when GEMINI_API_KEY is set.
