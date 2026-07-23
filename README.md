# Deep Drift

A single-file HTML5 canvas game. You are a lantern fish rising through a dark
reef — flap to stay in the gaps, and the reef speeds up every level. No build
step, no dependencies: the whole game lives in [`public/index.html`](public/index.html).

## Play locally

Just open the file, or serve the folder:

```bash
# any static server works
python -m http.server 8080 --directory public
# then visit http://localhost:8080
```

## Run with Docker

```bash
docker build -t deep-drift .
docker run --rm -p 8080:8080 deep-drift
# http://localhost:8080   ·   health: http://localhost:8080/healthz
```

The image is `nginx:alpine` serving the static files on port **8080**, with a
`/healthz` endpoint (returns `ok`) for container health checks.

## Deploy on Coolify

1. **New Resource → based on this Git repository.**
2. Build pack: **Dockerfile** (the repo root `Dockerfile` is auto-detected).
3. Set the app's **Ports Exposes** to `8080`.
4. Assign a domain — Coolify's Traefik proxy handles TLS.
5. Deploy. The healthcheck baked into the Dockerfile hits `/healthz`.

Prefer the **Docker Compose** build pack instead? Point it at
[`docker-compose.yml`](docker-compose.yml) — it exposes 8080 and wires the
domain through the `SERVICE_FQDN_DEEPDRIFT_8080` magic variable.

## Controls

`Space` / click / tap to rise. That's the whole game.
