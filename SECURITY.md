# Security

## Reporting a vulnerability

Please report it privately through **Security → Report a vulnerability** on this repository, not in a public issue. Never include a real cookie or token.

## If your cookie leaks

Change your HoYoverse account password, then sign in again and update the `COOKIE` secret.

## How credentials are handled

- **GitHub Actions:** cookies are read from encrypted repository secrets. The job that reads them has read-only access to the repository.
- **Desktop:** cookies stay on your computer. The optional vault uses AES-256-GCM with a key derived from your passphrase by scrypt.
- Cookies are sent only to `hoyolab.com`. If you set up Discord or Telegram, they receive account names and check-in results, never cookies.
