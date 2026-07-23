# Crappybird

An HTML5 canvas game with a worldwide leaderboard. You're a seagull gliding over
a beach — flap to fly through the gaps between the posts, and it speeds up every
level. The game itself is a single file ([`public/index.html`](public/index.html));
a small Express server serves it and stores high scores in SQLite.

> The repository, Docker service and Coolify config keep the internal name
> `deep-drift` (renaming them would break the deployment); only the game's
> on-screen title is **Crappybird**.

## Run locally

```bash
npm install
npm start
# http://localhost:3000   ·   health: http://localhost:3000/healthz
```

Scores land in `./data/deepdrift.db` by default (override with `DB_PATH`).

## API

| Method | Path                  | Body / query               | Returns                                  |
|--------|-----------------------|----------------------------|------------------------------------------|
| `GET`  | `/healthz`            | —                          | `ok`                                     |
| `GET`  | `/api/scores`         | `?limit=1..100` (def. 20)  | `{ scores: [{id,name,score,level}] }`    |
| `POST` | `/api/scores`         | `{ name, score, level, device }` | `{ id, rank, name, score, level }` |

Server-side guards: scores must be integers in `0..100000`, names are trimmed to
16 chars and stripped of markup, and writes are rate-limited per IP.

**One entry per device.** The browser generates a stable `device` id (kept in
`localStorage`) and sends it with each score. The server keeps only that device's
**best** run — resubmitting updates the existing row instead of adding a new one,
so a single player can't flood the board. It's per-device, not per-person: a new
browser, a second phone, or cleared site data counts as a new device. True
per-person would need accounts.

> **Note on cheating:** scores are submitted by the browser, so a determined user
> can forge them — that's unavoidable for a client-only game. The limits above stop
> casual nonsense, not a scripted client.

## Run with Docker

```bash
docker build -t deep-drift .
docker run --rm -p 3000:3000 -v deepdrift-data:/data deep-drift
# http://localhost:3000
```

The image (`node:20-bookworm-slim`) serves on port **3000** and keeps its SQLite
database in `/data`. Mount a volume there or scores vanish when the container is
recreated.

## Deploy on Coolify

1. **New Resource → based on this Git repository.**
2. Build pack: **Dockerfile** (auto-detected). Port **3000** matches Coolify's
   default, so there's nothing to change under Network.
3. **Storages → add a persistent volume** mapped to **`/data`**. This is the part
   people forget — without it, every redeploy wipes the leaderboard.
4. Assign a domain (Traefik handles TLS) and deploy.

Prefer the **Docker Compose** build pack? Point it at
[`docker-compose.yml`](docker-compose.yml) — it declares the `deepdrift-data`
volume and the `SERVICE_FQDN_DEEPDRIFT_3000` domain variable for you.

## Controls

`Space` / click / tap to flap. Press the **💩 button** (or `P` / `↓`) to drop a
splat — land it on a sunbather on the beach for **+3 bonus points**. Your total
(posts cleared + splats) is what goes on the leaderboard. On game over, enter a
name to post your score.
