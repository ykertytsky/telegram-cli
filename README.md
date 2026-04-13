# telegram-cli

Small TypeScript CLI for reading Telegram news through an RSS-to-JSON endpoint.

## MVP scope

- `telegram read`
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

Then in any directory: `telegram read --days 3`. Config, cache, and `.env` stay in this repo’s root (the linked package), not in each shell cwd.

To remove the global link: `pnpm unlink --global`.

## Notes

- CLI reads from `${TELEGRAM_RSS_BASE_URL}/telegram/channel/:channel?format=json`.
- Saved state lives in `.telegram-cli/config.json` and `.telegram-cli/cache.json`.
- Cache is TTL-based and meant for speed, not offline-first behavior.
