# telegram-cli

Small TypeScript CLI for reading Telegram news through an RSS-to-JSON endpoint.

## MVP scope

- `telegram read`
- `telegram read --interactive`
- `telegram channels add <usernames...>`
- `telegram channels list`
- `telegram channels remove <usernames...>`
- project-local JSON config
- project-local cache for faster repeat reads

## Setup

1. Install dependencies:

```bash
pnpm install
```

2. Create `.env` from `.env.example` and set `TELEGRAM_RSS_BASE_URL`.

3. Add channels:

```bash
pnpm exec tsx src/index.ts channels add ssternenko lachentyt
```

4. Read posts:

```bash
pnpm exec tsx src/index.ts read --days 3
```

Interactive pagination:

```bash
pnpm exec tsx src/index.ts read --days 3 --interactive
```

Use `Up`/`Down` or `j`/`k` to move one post at a time, `g` for the first post, `G` for the last post, and `q` to quit. The interactive view keeps a 5-post window on screen, tries to keep the active post centered, and gives the active post the full description while surrounding posts stay as compact previews.

5. Or build once and use the compiled CLI:

```bash
pnpm build
node dist/index.js read --days 3
```

## Global `telegram` on your PATH

After `pnpm build`, from the repo root:

```bash
pnpm link --global
```

Then in any directory: `telegram read --days 3` or `telegram read --interactive`. Config, cache, and `.env` stay in this repo’s root (the linked package), not in each shell cwd.

To remove the global link: `pnpm unlink --global`.

## Notes

- Example **RSSHub** stack with **`ACCESS_KEY`**: `deploy/rsshub/docker-compose.yml` (see `deploy/rsshub/.env.example`). When enabled, set **`TELEGRAM_RSS_ACCESS_KEY`** in this repo’s `.env` to the same value.
- CLI reads from `${TELEGRAM_RSS_BASE_URL}/telegram/channel/:channel?format=json` (adds `&key=...` when `TELEGRAM_RSS_ACCESS_KEY` is set).
- Saved state lives in `.telegram-cli/config.json` and `.telegram-cli/cache.json`.
- Cache is TTL-based and meant for speed, not offline-first behavior.
