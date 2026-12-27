#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Builds the COOKIE line from a copied HoYoLAB request ("Copy as cURL", any platform) or cookie header. */
export function formatCookie(copied: string): string {
  const text = copied.replaceAll('^', ''); // "Copy as cURL (cmd)" on Windows escapes with ^
  const value = (name: string) => text.match(new RegExp(`(?<![\\w-])${name}=([\\w.~%+/=-]+)`))?.[1];
  const uid = value('ltuid_v2');
  const token = value('ltoken_v2');
  if (!uid || !token) {
    const missing = [!uid && 'ltuid_v2', !token && 'ltoken_v2'].filter(Boolean).join(' and ');
    throw new Error(`No ${missing} in the clipboard. Sign in to HoYoLAB, copy the "home" request as cURL, then run this again.`);
  }
  return `ltuid_v2=${uid}; ltoken_v2=${token}`;
}

type Command = [string, ...string[]];
const CLIPBOARD: Record<string, { read: Command[]; write: Command[] }> = {
  darwin: { read: [['pbpaste']], write: [['pbcopy']] },
  win32: { read: [['powershell', '-NoProfile', '-Command', 'Get-Clipboard -Raw']], write: [['clip']] },
  linux: {
    read: [['wl-paste', '-n'], ['xclip', '-selection', 'clipboard', '-o']],
    write: [['wl-copy'], ['xclip', '-selection', 'clipboard']],
  },
};

function clipboard(action: 'read' | 'write', input = ''): string {
  for (const [command, ...args] of (CLIPBOARD[process.platform] ?? CLIPBOARD.linux!)[action]) {
    // wl-copy and xclip stay in the background and would hold an output pipe open.
    const stdio = action === 'read' ? 'pipe' as const : ['pipe', 'ignore', 'ignore'] as const;
    const run = spawnSync(command, args, { input, encoding: 'utf8', stdio: stdio as 'pipe' });
    if (run.status === 0) return run.stdout ?? '';
  }
  throw new Error('Could not use the clipboard. On Linux, install wl-clipboard or xclip.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    clipboard('write', formatCookie(clipboard('read')));
    console.log('Copied. Paste it as the COOKIE secret on GitHub.');
    console.log('It works like a password: never share it, and copy something else when you are done.');
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Could not read the cookie.');
    process.exitCode = 1;
  }
}
