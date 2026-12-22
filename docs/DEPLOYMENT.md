# Deploy Club Events to Render

The Render Blueprint creates a free Docker web service in Frankfurt from the club-events-course-project branch. PostgreSQL is hosted by Neon. Render requires a signed-in account and a private database connection string.

## 1. Create the database

1. Sign in at [Neon](https://console.neon.tech) and create a PostgreSQL project in a nearby European region.
2. Open Connect and copy the direct PostgreSQL connection string with TLS. Keep it private.
3. Save three distinct passwords of 12 to 256 characters for the demo accounts in your password manager.

## 2. Launch on Render

1. Open [Deploy to Render](https://render.com/deploy?repo=https://github.com/grownman21/webdev-273223030/tree/club-events-course-project) and sign in with GitHub.
2. Review the Blueprint. Confirm the branch is club-events-course-project, the plan is Free, and the health check is /health.
3. Enter the Neon connection string in DATABASE_URL and the three private passwords in DEMO_ORGANIZER_PASSWORD, DEMO_MEMBER_PASSWORD and DEMO_OTHER_PASSWORD.
4. Apply the Blueprint. Wait for the service to become Live and open its HTTPS URL.
5. Check /health. A healthy response contains status ok and db ok.

The first startup creates demo accounts only if the database has no users. Sign in with organizer@example.test, marc@example.test or member@example.test and the corresponding password entered in Render. Passwords are never printed at startup. Changing the environment values later does not change existing account passwords.

After successful seeding, set SEED_DEMO_DATA to false. You can then remove the three password variables from the service environment if you have saved the passwords privately. Keep DATABASE_URL configured.

## 3. Enable GitHub sign-in

1. In GitHub Settings → Developer settings → OAuth Apps, register an OAuth app.
2. Use the Render HTTPS URL as the homepage and append /auth/github/callback for the authorization callback URL.
3. In the Render service's Environment settings, set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET privately. Save and redeploy.
4. Test sign-in. Existing password accounts must sign in locally and explicitly link a matching verified GitHub email.

Render supplies RENDER_EXTERNAL_URL for the OAuth origin. Set APP_ORIGIN only if you use a custom domain and update the OAuth callback to match it.

## 4. Present and verify

1. Open the public HTTPS address and /health.
2. Sign in as a member, register for Web Architecture Workshop and show the one-place limit using the other member account.
3. Cancel the registration and sign in as the organizer to create or edit an event.
4. Redeploy and confirm the event remains in Neon. Record the verified URL in course.json and update READINESS.md with your observations.

The local Ollama integration requires a local process. The free Render service uses the validated fallback when Ollama is unavailable. For a live model demonstration, run the app with local Ollama in your development environment.

## Local deployment and tests

Copy .env.example to a private .env and set DATABASE_URL. Run npm install, npm run migrate, then npm start. The optional npm run seed command generates local demo credentials when the database is empty. Keep its output private.

For tests, set TEST_DATABASE_URL to a separate disposable PostgreSQL database and run npm test and npm run coverage. The browser check also requires Playwright Chromium or CHROME_CHANNEL=chrome with Chrome installed.
