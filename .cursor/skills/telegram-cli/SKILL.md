---
name: telegram-cli
description: >-
  End-user guide for the telegram terminal CLI: install, env, channels, read
  posts, cache, and piping. Use when the user asks how to use telegram-cli,
  Telegram RSS read from the terminal, or global `telegram` command setup.
---

# Using telegram-cli

## What you get

A small **`telegram`** command that:

- Saves Telegram channel usernames you care about.
- Fetches posts through a **JSON RSS proxy** you run or host (`TELEGRAM_RSS_BASE_URL`).
- Prints posts in the terminal; progress goes to **stderr**, post text to **stdout** (safe to pipe).

State files (config + cache) and `.env` live next to the **installed package root** (the repo folder you built and linked, not your shell’s current directory).

## One-time setup

1. Clone or copy this repo and install deps:

   ```bash
   cd /path/to/telegram-cli
   pnpm install
   ```

2. Copy `.env.example` to `.env` and set:

   - **`TELEGRAM_RSS_BASE_URL`** — base URL of the service that serves  
     `/telegram/channel/<username>?format=json`  
     (optional alias: **`BASE_URL`**).
   - **`TELEGRAM_RSS_ACCESS_KEY`** — only if your RSSHub (or proxy) requires `?key=...`; must match **`ACCESS_KEY`** on the server.

3. Build the CLI (the published `bin` points at compiled JS):

   ```bash
   pnpm build
   ```

## Run from the repo (no global install)

```bash
pnpm exec tsx src/index.ts channels add ssternenko lachentyt
pnpm exec tsx src/index.ts channels list
pnpm exec tsx src/index.ts read --days 3
pnpm exec tsx src/index.ts read --days 3 --refresh
pnpm exec tsx src/index.ts channels remove ssternenko
```

Or after `pnpm build`:

```bash
node dist/index.js read --days 3
```

## Use the `telegram` command from anywhere (global)

This is the usual “CLI on your PATH” setup — comparable to linking any Node CLI, **not** the same mechanism as Cursor **agent skills** (see below).

From the repo root, after `pnpm install` and `pnpm build`:

**pnpm**

```bash
pnpm link --global
```

**npm**

```bash
npm link
```

Then open a **new** terminal and run:

```bash
telegram channels add mychannel
telegram read --days 7
```

The binary runs your linked project’s `dist/index.js`. Keep `.env` and `.telegram-cli/` in that project directory; editing channels or cache always updates files there.

**Unlink**

```bash
pnpm unlink --global
# or: npm unlink -g telegram-cli
```

(Exact unlink syntax can vary slightly by package manager version.)

## Commands reference

| Command | Purpose |
|---------|---------|
| `telegram channels add <names...>` | Save channels. Accepts `@name`, `t.me/name`, full URLs; normalized to usernames. |
| `telegram channels list` | Print saved channels and config file path. |
| `telegram channels remove <names...>` | Remove saved channels. |
| `telegram read` | Fetch (or use cache), merge, dedupe by link, sort by date, print posts. |
| `telegram read --days N` | Only posts from the last *N* days. |
| `telegram read --refresh` | Ignore non-expired cache; refetch each channel. |

## Environment variables

| Variable | Default | Meaning |
|----------|---------|---------|
| `TELEGRAM_RSS_BASE_URL` / `BASE_URL` | (required for `read`) | Origin of the RSS JSON API (no trailing slash required). |
| `TELEGRAM_RSS_ACCESS_KEY` | (none) | RSSHub **`key`** query param; aliases **`RSSHub_ACCESS_KEY`**, **`RSSHUB_ACCESS_KEY`**. |
| `TELEGRAM_CACHE_TTL_MINUTES` | `10` | Minutes before cached channel data is considered stale. |

## RSSHub Docker example (ACCESS_KEY)

This repo includes **`deploy/rsshub/docker-compose.yml`**: same stack as a typical self-hosted RSSHub (redis, browserless) plus **`ACCESS_KEY`** and a **`/healthz`** healthcheck.

1. `cd deploy/rsshub`
2. Copy **`.env.example`** → **`.env`**, set a long random **`ACCESS_KEY`**
3. `docker compose up -d`
4. Point **`TELEGRAM_RSS_BASE_URL`** at `http://<host>:1200` and set **`TELEGRAM_RSS_ACCESS_KEY`** in telegram-cli’s `.env` to the **same** secret.

## Where data is stored

In the package root (your linked clone):

- **`.telegram-cli/config.json`** — saved channel list.
- **`.telegram-cli/cache.json`** — cached posts and fetch timestamps.

## Piping

Status lines use **stderr**; post bodies use **stdout**, for example:

```bash
telegram read --days 1 | less
```

## Cursor agent skills vs this CLI

- **Agent skills** (e.g. under `.cursor/skills/`) are markdown instructions for Cursor; they are **not** installed on your PATH and you do not run them as `skills …` in the shell. Cursor picks them up from the skill description when relevant.
- **`telegram`** is a normal Node CLI: global use means **`pnpm link --global`** / **`npm link`** (or publishing to a registry and `npm i -g`), as above.
