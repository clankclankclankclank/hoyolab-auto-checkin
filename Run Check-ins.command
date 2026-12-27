#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 24 first: https://nodejs.org/en/download"
  open 'https://nodejs.org/en/download'
else
  node --experimental-strip-types src/desktop.ts "$@"
fi
status=$?
echo
read -r -p 'Press Enter to close this window... ' _
exit "$status"
