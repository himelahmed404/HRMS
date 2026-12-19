# Deploy HRMS to Render

The root `render.yaml` defines two Render web services:

- `hrms-api`: Express API
- `hrms-ui`: Next.js application

The Blueprint uses Render's free web-service plan and MongoDB Atlas (or another
hosted MongoDB provider). Render does not provide a MongoDB service in this
Blueprint.

## Deploy

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint**, connect the repository, and deploy the
   Blueprint from the repository root.
3. When prompted, provide `MONGO_URI` for your hosted MongoDB database. Render
   generates `BETTER_AUTH_SECRET` and `BOOTSTRAP_TOKEN`; do not replace them
   with checked-in values.
4. Wait for both services to finish deploying. The API health check includes
   MongoDB connectivity, so the API will not become healthy until the database
   is reachable.

## Create the first administrator

Public sign-up is disabled. After the API is healthy, use the generated
`BOOTSTRAP_TOKEN` from the `hrms-api` service's Environment page to create the
one-time first administrator:

```sh
curl --fail-with-body -X POST "https://hrms-api.onrender.com/api/setup-admin" \
  -H "Content-Type: application/json" \
  -H "X-Bootstrap-Token: <BOOTSTRAP_TOKEN>" \
  -d '{"email":"you@example.com","password":"<strong-password>"}'
```

Replace the placeholders locally and use a password that meets the API's
password policy. The endpoint can only be used once.

The Blueprint sets the public URLs to `https://hrms-api.onrender.com` and
`https://hrms-ui.onrender.com`. If Render assigns different URLs, update:

- On `hrms-api`, set `BETTER_AUTH_URL` to the API's HTTPS origin and
  `ALLOW_ORIGIN` to the UI's HTTPS origin.
- On `hrms-ui`, set `NEXT_PUBLIC_API_URL` to the API's HTTPS origin, without an
  `/api` path, then rebuild and deploy the UI. This value is embedded in the
  browser bundle at build time.

## MongoDB network access

Allow the API service's Render outbound IP addresses in your MongoDB provider's
network access settings. Do not allow all IP addresses for a production
database. Keep the connection string in Render's environment settings; never
put it in `render.yaml` or commit a `.env` file.

## Free-plan notes

Render's free web services can spin down when idle and may take a short time to
wake on the next request. The database is external, so its storage and backup
policy are managed by your MongoDB provider.
