#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 24 first: https://nodejs.org/en/download"
  exit 1
fi
exec node --experimental-strip-types src/desktop.ts "$@"
