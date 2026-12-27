# HoYoLAB Auto Check-in

[![Tests](https://github.com/clankclankclankclank/hoyolab-auto-checkin/actions/workflows/test.yml/badge.svg)](https://github.com/clankclankclankclank/hoyolab-auto-checkin/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Claims your HoYoLAB daily check-in rewards for you. Run it free on GitHub Actions, even with your PC off, or from a one-click launcher on your computer.

| Game | Code |
| --- | --- |
| Genshin Impact | `gi` |
| Honkai: Star Rail | `hsr` |
| Zenless Zone Zero | `zzz` |
| Honkai Impact 3rd | `hi3` |
| Tears of Themis | `tot` |

- Up to 20 accounts, each with its own games
- Opens a GitHub issue when a check-in fails and closes it when it recovers
- Optional Discord and Telegram messages
- Retries network errors and rate limits
- No runtime dependencies, and cookies are never written to the logs

> [!IMPORTANT]
> This is an unofficial fan project, not affiliated with or endorsed by HoYoverse. Automated check-ins may be against its terms of service. Use it at your own risk.

## Set up on GitHub Actions

You need a GitHub account, and [Node.js 24](https://nodejs.org/en/download) on your computer to copy your cookie.

### 1. Make your own private copy

Click **[Use this template](https://github.com/clankclankclankclank/hoyolab-auto-checkin/generate)** and choose **Private**.

Don't use a fork: forks of a public repository are public, so anyone could read your run logs. GitHub also turns off schedules in public repositories after 60 days without activity.

### 2. Copy your cookie

Your cookie is what signs the script in as you. This command puts it on your clipboard in the right format. It runs only on your computer and never displays the values.

1. Download your copy (**Code → Download ZIP**), extract it and open a terminal in that folder.
2. In Chrome or Edge, sign in at [hoyolab.com/home](https://www.hoyolab.com/home).
3. Press <kbd>F12</kbd>, open the **Network** tab and reload the page.
4. Right-click the request named `home` and choose **Copy → Copy as cURL**. On Windows, either cURL option works.
5. Run:

   ```sh
   npm run cookie
   ```

> [!CAUTION]
> Your cookie works like a password. Never share it, commit it or paste it into an issue, even if someone offers to set this up for you.

### 3. Add your settings

In your copy, open **Settings → Secrets and variables → Actions**.

| Tab | Name | Value |
| --- | --- | --- |
| Secrets | `COOKIE` | Paste from step 2 |
| Variables | `GAMES` | The codes you play, such as `gi hsr zzz` |

### 4. Test it

1. Open **Actions → HoYoLAB daily check-in → Run workflow**.
2. Untick **Dry run** and start the run.
3. Open the run. Each game should say `Reward claimed successfully` or `Already claimed today`.

A dry run only checks your settings. It never contacts HoYoLAB, so it can't tell you whether your cookie works.

That's it. Check-ins now run by themselves.

## Schedule

HoYoLAB's day resets at 16:00 UTC. The workflow runs three times a day: 16:17, 21:43 and 06:23 UTC. GitHub can start scheduled runs hours late, so the later two are backups. If a reward is already claimed, they do nothing.

To change the times, edit the `cron` lines in [`checkin.yml`](.github/workflows/checkin.yml). They are in UTC.

## Optional settings

| Name | Type | What it does |
| --- | --- | --- |
| `DISCORD_WEBHOOK` | Secret | Sends results to a Discord channel |
| `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID` | Secrets | Sends results to Telegram. Set both |
| `NOTIFY_WHEN` | Variable | When to message Discord or Telegram: `failures` (default), `always` or `never` |
| `HOYOLAB_LANG` | Variable | Language sent to HoYoLAB. Default: `en-us` |
| `HOYO_ACCOUNTS_JSON` | Secret | Several accounts, see below. Replaces `COOKIE` and `GAMES` |

<details>
<summary>Supported languages</summary>

`de-de`, `en-us`, `es-es`, `fr-fr`, `id-id`, `it-it`, `ja-jp`, `ko-kr`, `pt-pt`, `ru-ru`, `th-th`, `tr-tr`, `vi-vn`, `zh-cn`, `zh-tw`

</details>

### Several accounts

Add a `HOYO_ACCOUNTS_JSON` secret:

```json
[
  { "name": "Main", "cookie": "ltuid_v2=ID1; ltoken_v2=TOKEN1", "games": ["gi", "hsr", "zzz"] },
  { "name": "Alt", "cookie": "ltuid_v2=ID2; ltoken_v2=TOKEN2", "games": ["hsr"], "language": "ja-jp" }
]
```

Account names appear in run logs and messages.

## Run it on your computer instead

1. Install [Node.js 24](https://nodejs.org/en/download), then [download this repository](https://github.com/clankclankclankclank/hoyolab-auto-checkin/archive/refs/heads/main.zip) and extract it.
2. Start the launcher:
   - **Windows:** double-click `Run Check-ins.bat`
   - **macOS:** double-click `Run Check-ins.command`. If macOS blocks it, run `sh run-checkins.sh` in a terminal
   - **Linux:** run `sh run-checkins.sh`
3. Follow the prompts. The first run asks for your `ltuid_v2` and `ltoken_v2` cookie values, found in your browser under **Developer Tools → Application (or Storage) → Cookies**.

After that, start the launcher whenever you want to check in. Your cookie stays on your computer, encrypted with a passphrase unless you choose otherwise. If you forget the passphrase, delete `.hoyolab.vault.json` and set up again.

| Command | What it does |
| --- | --- |
| `npm run local` | Check in now |
| `npm run setup` | Replace your saved accounts |
| `npm run history` | Show the last 30 runs |
| `npm run local -- --dry-run` | Check your settings without contacting HoYoLAB |
| `npm run local -- --encrypt` | Encrypt accounts that were saved unencrypted |
| `npm run local -- --clear-history` | Delete the local history |

## Troubleshooting

| Message | Fix |
| --- | --- |
| `Set the HOYO_ACCOUNTS_JSON secret or COOKIE secret` | The `COOKIE` secret is missing. Repeat step 3 |
| `GAMES is required when COOKIE is used` | Add `GAMES` under **Variables**, not Secrets |
| `Session expired` | Repeat step 2 and update the `COOKIE` secret. On desktop, run `npm run setup` |
| `HoYoLAB verification required` | Check in by hand on HoYoLAB and complete the verification |
| `No account/character found for this game` | Remove that game from `GAMES` |
| `Rate limited by HoYoLAB` | Wait for the next run |

Still stuck? [Open an issue](https://github.com/clankclankclankclank/hoyolab-auto-checkin/issues/new/choose), without your cookie.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License

[MIT](LICENSE). Game names and trademarks belong to their owners.
