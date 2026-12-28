# Contributing

You need Node.js 22.16 or newer.

```sh
npm ci
npm run check
```

`npm run check` runs the type checker and the tests. The tests use fake responses and never contact HoYoLAB.

## Guidelines

- Open an issue before starting a large change.
- Keep runtime dependencies at zero. The code handles login cookies, so it should stay easy to audit.
- Never log or include cookies, tokens or webhook URLs in errors. Use fake values in tests.
- Add or update a test when behavior changes.
- Use only TypeScript syntax that Node.js can strip: no enums or parameter properties.

## Code map

| File | Purpose |
| --- | --- |
| `src/cli.ts` | Entry point for GitHub Actions |
| `src/desktop.ts` | Desktop launcher and setup |
| `src/api.ts` | HoYoLAB requests, retries and response codes |
| `src/games.ts` | Supported games and their check-in URLs |
| `src/config.ts` | Reads and validates settings |
| `src/notify.ts` | Discord and Telegram messages |
| `src/vault.ts` | Encrypted local storage |
| `src/cookie.ts` | Finds the login values in a copied request, and `npm run cookie` |

To add a game, add its code in `src/types.ts` and its check-in URL in `src/games.ts`, then update the README.
