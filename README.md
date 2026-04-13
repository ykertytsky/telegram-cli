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

## Notes

- CLI reads from `${TELEGRAM_RSS_BASE_URL}/telegram/channel/:channel?format=json`.
- Saved state lives in `.telegram-cli/config.json` and `.telegram-cli/cache.json`.
- Cache is TTL-based and meant for speed, not offline-first behavior.
