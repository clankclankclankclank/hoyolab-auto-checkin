# Changelog

## 1.1.0

- **Fixed:** when HoYoLAB asks for a captcha, the check-in is now reported as needing attention. Before, it could say "Reward claimed" although nothing was claimed
- Added Petit Planet (`petit`)
- The `COOKIE` secret accepts a request pasted as cURL, so setup on GitHub no longer needs Node.js
- New claims show the reward and the day
- A clear message when HoYoLAB ends a check-in event

## 1.0.0

First public release.

- Check-ins for Genshin Impact, Honkai: Star Rail, Zenless Zone Zero, Honkai Impact 3rd and Tears of Themis
- GitHub Actions workflow with two backup runs and automatic failure issues
- Desktop launchers with an encrypted vault and local history
- `npm run cookie` to copy your cookie in the right format
- Discord and Telegram messages
