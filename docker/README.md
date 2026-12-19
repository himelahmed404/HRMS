# HRMS with Docker Compose

The Compose stack runs the Next.js frontend and Express API, connecting to the `MONGO_URI` configured in your root `.env` (for example, MongoDB Atlas, a hosted MongoDB instance, or your own MongoDB server). An optional `mongo` service is also available via the `local-db` profile if you want Docker Compose to run MongoDB for you. It works with Docker Desktop on Windows in Linux-container mode and with Docker Engine on Linux.

## Configure

From the repository root, create the root environment file if you do not already have one:

```powershell
Copy-Item .env.example .env
```

```sh
cp .env.example .env
```

Fill every required entry in the root `.env`. The same file controls `MONGO_URI`, the API port, public API URL, Better Auth URL, and CORS origin allowlist. Set a unique `BETTER_AUTH_SECRET` and `BOOTSTRAP_TOKEN`, each at least 32 characters. `NEXT_PUBLIC_API_URL` is compiled into the browser bundle, so rebuild the frontend after changing it. The API build and startup reject missing or invalid server settings; the frontend build rejects a missing or invalid API URL.

### MongoDB connection (`MONGO_URI`)

By default, Compose does **not** start a MongoDB container—the `server` service uses `MONGO_URI` from your root `.env`:

- **MongoDB Atlas or hosted MongoDB:** Set `MONGO_URI` to your `mongodb+srv://...` or `mongodb://...` connection string.
- **MongoDB running on your host machine:** Inside Docker, `127.0.0.1` / `localhost` refers to the container itself. On Docker Desktop (Windows/macOS), use `mongodb://host.docker.internal:27017/hrms` (and ensure MongoDB is listening on all interfaces or reachable from Docker).
- **Optional bundled MongoDB container (`local-db` profile):** If you want Docker Compose to run MongoDB for you, set `MONGO_URI=mongodb://mongo:27017/hrms` in `.env` and pass `--profile local-db` to `docker compose`. Its data persists in the `mongo_data` volume, and its port is not published to the host.

## Build and start

Run these commands from the repository root:

```sh
docker compose --env-file .env -f docker/compose.yaml build
docker compose --env-file .env -f docker/compose.yaml up -d
```

Or change into the `docker` directory and run:

```sh
docker compose --env-file ../.env build
docker compose --env-file ../.env up -d
```

If you are using the optional bundled MongoDB container (`MONGO_URI=mongodb://mongo:27017/hrms`), include `--profile local-db`:

```sh
docker compose --profile local-db --env-file .env -f docker/compose.yaml up -d --build
```

The frontend is available at `http://localhost:<CLIENT_PORT>`; the API health endpoint is `http://localhost:<PORT>/api/health`. Compose waits for the API health check before starting the frontend.

## Manage the stack

```sh
docker compose --env-file .env -f docker/compose.yaml ps
docker compose --env-file .env -f docker/compose.yaml logs -f
docker compose --env-file .env -f docker/compose.yaml down
```

Use the corresponding `../.env` path when running from inside `docker`.

To remove the MongoDB data as well as stop the stack, explicitly remove the volume:

```sh
docker compose --env-file .env -f docker/compose.yaml down --volumes
```

Do not commit `.env` or publish it in an image. The Docker build context excludes environment files and dependency/build output.
