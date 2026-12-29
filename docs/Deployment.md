# Running Budget Buddy

The [public demo](https://budgetbuddy-india.vercel.app/#demo) runs in the browser with fictional entries. The [full application](https://budgetbuddy-india.vercel.app/) requires Java and PostgreSQL. For local setup follow the [Docker or manual instructions](../README.md#run-locally).

## Static demo

From frontend, run `npm ci` and `npm run build:hosting` with BUDGETBUDDY_API_ORIGIN unset. Deploy the contents of dist as a static project on Vercel. Include the generated vercel.json at the root. Reloading resets the example data. Check both narrow and wide layouts, edit a sample expense, reload, and confirm the original amount returns.

## Full application

1. Provision an empty PostgreSQL 17 database in the same region as the API. Use a dedicated role with permissions on its database and schema. Keep backups and test restoration before upgrading an existing database.
2. Use the root Dockerfile or the Render blueprint. Choose a free instance for demonstrations. Set DB_URL to the JDBC form `jdbc:postgresql://HOST/DATABASE?sslmode=require` using the direct database endpoint. Enter DB_USERNAME and DB_PASSWORD separately as private service settings. Never use a VITE_ variable for a secret. Retain COOKIE_SECURE=true for HTTPS.
3. Start one API instance. Spring Boot listens on PORT. Flyway applies migrations before JPA validates the schema. Verify the home page and startup logs. The Docker image also serves the UI on the same origin.
4. To serve the full interface via Vercel, set BUDGETBUDDY_API_ORIGIN to the HTTPS Render origin without a trailing slash when running `npm run build:hosting`. Publish dist with its generated API rewrites and headers. Do not connect a generic Vite build directly to an external API.
5. Before switching traffic, check CSRF issuance, the secure HttpOnly session cookie, registration, sign-in, a fictional transaction after reload, isolation across accounts and sign-out through the public hostname. Check that API responses are never cached. Test waking the service from idle. Return to the static build if these checks fail.

## Operations

Use GitHub Actions to run the verification workflow on main and pull requests. The test credentials belong only to an ephemeral PostgreSQL container. Never assign the live database to BB_TEST_URL. Publish the exact reviewed revision after the checks succeed. Retain the previous Vercel deployment for rollback. A UI rollback does not reverse database migrations.

Free services can sleep or hit usage limits. Sessions are held in one server process. Email verification, persistent abuse controls and a tested restore procedure are prerequisites for real financial records.
