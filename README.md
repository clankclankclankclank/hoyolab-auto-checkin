<p align="center"><img src="docs/logo.svg" width="148" alt="HoYoLAB Auto Check-in icon: a calendar page with a gold star and a check mark"></p>
<h1 align="center">HoYoLAB Auto Check-in</h1>
<p align="center"><b>Your HoYoLAB daily rewards, claimed for you.</b><br>
Checks in to Genshin Impact, Honkai: Star Rail, Zenless Zone Zero and more every day.<br>
Free on GitHub Actions, with your PC off.</p>
<p align="center">
  <img src="docs/badges/runs-on.svg" alt="Runs on GitHub Actions">
  <img src="docs/badges/games.svg" alt="6 games">
  <img src="docs/badges/dependencies.svg" alt="No dependencies">
  <a href="LICENSE"><img src="docs/badges/license.svg" alt="MIT license"></a>
  <a href="https://github.com/clankclankclankclank/hoyolab-auto-checkin/actions/workflows/test.yml"><img src="https://github.com/clankclankclankclank/hoyolab-auto-checkin/actions/workflows/test.yml/badge.svg" alt="Test status"></a>
</p>
<p align="center">
  <a href="#set-up-on-github-actions"><b>Set up</b></a>
  &nbsp;·&nbsp; <a href="#get-results-in-discord">Discord</a>
  &nbsp;·&nbsp; <a href="#several-accounts">Several accounts</a>
  &nbsp;·&nbsp; <a href="#run-it-on-your-computer-instead">Run on your PC</a>
  &nbsp;·&nbsp; <a href="#troubleshooting">Troubleshooting</a>
</p>

```text
✅ Main — Genshin Impact: Reward claimed: Hero's Wit ×3 (day 28).
✅ Main — Honkai: Star Rail: Reward claimed: Traveler's Guide ×3 (day 28).
✅ Main — Zenless Zone Zero: Reward claimed: Ether Plating Agents ×2 (day 28).
☑️ Alt — Petit Planet: Already claimed today.
```

- **Nothing to install.** Set it up in your browser, in four steps.
- **Tells you what you got.** Each new claim shows the reward and the day, in the run and in optional Discord or Telegram messages.
- **Tells you when it breaks.** A failed check-in opens a GitHub issue, which closes itself when check-ins work again.
- **Handles up to 20 accounts,** each with its own games and language.
- **Easy to audit.** Plain TypeScript with no runtime dependencies. Your cookie goes only to HoYoLAB and is never written to the logs.

| Game | Code |
| --- | --- |
| Genshin Impact | `gi` |
| Honkai: Star Rail | `hsr` |
| Zenless Zone Zero | `zzz` |
| Honkai Impact 3rd | `hi3` |
| Tears of Themis | `tot` |
| Petit Planet | `petit` |

> [!IMPORTANT]
> This is an unofficial fan project, not affiliated with or endorsed by HoYoverse. Automated check-ins may be against its terms of service. Use it at your own risk.

## Set up on GitHub Actions

You need a GitHub account and a computer with Chrome, Edge or Firefox.

### 1. Make your own private copy

Click **[Use this template](https://github.com/clankclankclankclank/hoyolab-auto-checkin/generate)** and choose **Private**.

Don't use a fork: forks of a public repository are public, so anyone could read your run logs. GitHub also turns off schedules in public repositories after 60 days without activity.

### 2. Copy your cookie

Your cookie is what signs the script in as you.

1. Sign in at [hoyolab.com/home](https://www.hoyolab.com/home).
2. Press <kbd>F12</kbd>, open the **Network** tab and reload the page.
3. Right-click the request named `home` and choose **Copy → Copy as cURL** (in Firefox, **Copy Value → Copy as cURL**). On Windows, either cURL option works.

> [!CAUTION]
> What you just copied works like a password. Never share it, commit it or paste it into an issue, even if someone offers to set this up for you.

### 3. Add your settings

In your copy, open **Settings → Secrets and variables → Actions**.

| Tab | Name | Value |
| --- | --- | --- |
| Secrets | `COOKIE` | Paste what you copied, all of it |
| Variables | `GAMES` | The codes you play, such as `gi hsr zzz` |

The script uses only `ltuid_v2` and `ltoken_v2` from the pasted text. To store just those two, see [Store a shorter cookie](#store-a-shorter-cookie).

### 4. Test it

1. Open **Actions → HoYoLAB daily check-in → Run workflow**.
2. Untick **Dry run** and start the run.
3. Open the run. Each game should say `Reward claimed` or `Already claimed today`.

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
| `HOYOLAB_LANG` | Variable | Language for HoYoLAB and reward names. Default: `en-us` |
| `HOYO_ACCOUNTS_JSON` | Secret | Accounts with names, see below. Replaces `COOKIE` and `GAMES` |

<details>
<summary>Supported languages</summary>

`de-de`, `en-us`, `es-es`, `fr-fr`, `id-id`, `it-it`, `ja-jp`, `ko-kr`, `pt-pt`, `ru-ru`, `th-th`, `tr-tr`, `vi-vn`, `zh-cn`, `zh-tw`

</details>

### Get results in Discord

1. In your Discord server, open **Server Settings → Integrations → Webhooks**, create a webhook, pick its channel and copy its URL.
2. In your copy of this repository, add the URL as a secret named `DISCORD_WEBHOOK`.
3. To get a message after every run, add a variable named `NOTIFY_WHEN` with the value `always`. Without it, you only hear about failures.

Anyone with the URL can post in that channel, so keep it a secret. Dry runs don't send messages.

### Several accounts

The quick way: paste one cURL after another into `COOKIE`, each starting on a new line. Put each account's games on its own line in `GAMES`, in the same order.

To name your accounts or give them different languages, add a `HOYO_ACCOUNTS_JSON` secret instead:

```json
[
  { "name": "Main", "cookie": "ltuid_v2=ID1; ltoken_v2=TOKEN1", "games": ["gi", "hsr", "zzz"] },
  { "name": "Alt", "cookie": "ltuid_v2=ID2; ltoken_v2=TOKEN2", "games": ["petit"], "language": "ja-jp" }
]
```

Account names appear in run logs and messages.

### Store a shorter cookie

A copied cURL also holds your other HoYoLAB cookies. This command cuts the text on your clipboard down to the two values the script needs, in the format `HOYO_ACCOUNTS_JSON` uses. It runs only on your computer and never displays the values.

1. Install [Node.js 24](https://nodejs.org/en/download), download your copy (**Code → Download ZIP**) and extract it.
2. Copy the request as cURL, as in step 2 of the setup.
3. In a terminal in that folder, run `npm run cookie`, then paste the result.

### Updating

A copy made from a template doesn't update itself. To get a [newer version](CHANGELOG.md), make a fresh copy, add your secrets and variables again, and delete the old one.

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
| `No ltuid_v2 and ltoken_v2 in the copied text` | You were signed out, or copied a different request. Sign in and repeat step 2 |
| `Session expired` | Repeat step 2 and update the `COOKIE` secret. On desktop, run `npm run setup` |
| `HoYoLAB verification required` | HoYoLAB wants a captcha, so nothing was claimed. Check in by hand on HoYoLAB and complete it |
| `No account/character found for this game` | Remove that game from `GAMES` |
| `Rate limited by HoYoLAB` | Wait for the next run |
| `This check-in event has ended` | HoYoLAB moved the check-in to a new page. See [Updating](#updating) |

Still stuck? [Open an issue](https://github.com/clankclankclankclank/hoyolab-auto-checkin/issues/new/choose), without your cookie.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License

[MIT](LICENSE). Game names and trademarks belong to their owners.
